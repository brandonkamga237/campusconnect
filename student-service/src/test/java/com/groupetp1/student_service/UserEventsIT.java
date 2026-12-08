package com.groupetp1.student_service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.groupetp1.student_service.account.EnrolmentRepository;
import com.groupetp1.student_service.account.RabbitConfig;
import com.groupetp1.student_service.account.StudentRepository;

/**
 * De bout en bout, avec un vrai RabbitMQ et un vrai PostgreSQL : un message publié comme le fait auth-service
 * arrive dans la table des étudiants, et les messages inutilisables vont en dead-letter.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserEventsIT {

	@Autowired
	RabbitTemplate rabbit;
	@Autowired
	StudentRepository students;
	@Autowired
	EnrolmentRepository enrolments;
	@Autowired
	MockMvc mvc;

	UUID user;

	@BeforeEach
	void cleanUp() {
		students.deleteAll();
		enrolments.deleteAll();
		user = UUID.randomUUID();
	}

	String event(String type, String occurredAt, String status, boolean verified, String roles) {
		return """
				{"eventId":"%s","type":"%s","version":1,"occurredAt":"%s","data":{"userId":"%s",
				"email":"alice@campusconnect.dev","roles":%s,"status":"%s","emailVerified":%s}}"""
				.formatted(UUID.randomUUID(), type, occurredAt, user, roles, status, verified);
	}

	String enrollment(String type, String occurredAt, UUID enrollmentId) {
		return """
				{"eventId":"%s","type":"%s","version":1,"occurredAt":"%s","data":{"enrollmentId":"%s",
				"studentId":"%s","studentName":"Alice Ngo","fieldName":"Génie logiciel","levelCode":"L3",
				"academicYear":"2026-2027","matricule":"2026-0001"}}"""
				.formatted(UUID.randomUUID(), type, occurredAt, enrollmentId, user);
	}

	ResultActions list(String q) throws Exception {
		return mvc.perform(get("/api/students").param("q", q)
				.with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
				.andExpect(status().isOk());
	}

	void publish(String routingKey, String json) {
		MessageProperties props = new MessageProperties();
		props.setContentType("application/json");
		Message message = MessageBuilder.withBody(json.getBytes()).andProperties(props).build();
		rabbit.send(RabbitConfig.EVENTS_EXCHANGE, routingKey, message);
	}

	@Test
	void anAccountBecomesAStudentOnlyOnceEnrolled() throws Exception {
		publish("user.registered", event("user.registered", "2026-12-01T10:00:00Z", "ACTIVE", false, "[\"STUDENT\"]"));

		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(students.findById(user)).isPresent());

		publish("user.email-verified",
				event("user.email-verified", "2026-12-01T10:05:00Z", "ACTIVE", true, "[\"STUDENT\"]"));
		await().atMost(Duration.ofSeconds(15))
				.untilAsserted(() -> assertThat(students.findById(user).orElseThrow().isEmailVerified()).isTrue());

		// un compte n'est pas un étudiant
		list("ALICE").andExpect(jsonPath("$.content").isEmpty());

		UUID enrollmentId = UUID.randomUUID();
		publish("enrollment.confirmed", enrollment("enrollment.confirmed", "2026-12-01T11:00:00Z", enrollmentId));
		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(enrolments.findById(user)).isPresent());
		list("2026-0001").andExpect(jsonPath("$.content[0].userId").value(user.toString()))
				.andExpect(jsonPath("$.content[0].matricule").value("2026-0001"))
				.andExpect(jsonPath("$.content[0].levelCode").value("L3"))
				.andExpect(jsonPath("$.content[0].emailVerified").value(true));

		// retirer un autre dossier (réinscription abandonnée) ne change rien ; annuler l'inscription, si
		publish("enrollment.cancelled", enrollment("enrollment.cancelled", "2026-12-01T12:00:00Z", UUID.randomUUID()));
		publish("enrollment.cancelled", enrollment("enrollment.cancelled", "2026-12-01T13:00:00Z", enrollmentId));
		await().atMost(Duration.ofSeconds(15))
				.untilAsserted(() -> assertThat(enrolments.findById(user).orElseThrow().isActive()).isFalse());
		list("ALICE").andExpect(jsonPath("$.content").isEmpty());
	}

	@Test
	void aStaleEventDoesNotOverwriteANewerState() {
		publish("user.updated", event("user.updated", "2026-12-01T11:00:00Z", "DISABLED", true, "[\"STUDENT\"]"));
		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(students.findById(user)).isPresent());

		publish("user.registered", event("user.registered", "2026-12-01T10:00:00Z", "ACTIVE", false, "[\"STUDENT\"]"));
		publish("user.updated", event("user.updated", "2026-12-01T12:00:00Z", "ACTIVE", true, "[\"STUDENT\"]"));

		// le dernier événement (12:00) est appliqué ; s'il l'est, l'ancien (10:00) a déjà été traité avant lui
		await().atMost(Duration.ofSeconds(15)).untilAsserted(
				() -> assertThat(students.findById(user).orElseThrow().getStatus()).isEqualTo("ACTIVE"));
		assertThat(students.findById(user).orElseThrow().isEmailVerified()).isTrue();
	}

	@Test
	void anAccountThatBecomesALecturerLeavesTheList() {
		publish("user.registered", event("user.registered", "2026-12-01T10:00:00Z", "ACTIVE", true, "[\"STUDENT\"]"));
		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(students.findById(user)).isPresent());

		publish("user.updated", event("user.updated", "2026-12-01T11:00:00Z", "ACTIVE", true, "[\"LECTURER\"]"));

		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(students.findById(user)).isEmpty());
	}

	@Test
	void anUnreadableMessageGoesToTheDeadLetterQueueInsteadOfBlockingTheOthers() {
		publish("user.registered", "this is not json");

		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> {
			Message dead = rabbit.receive(RabbitConfig.DEAD_LETTER_QUEUE);
			assertThat(dead).isNotNull();
			assertThat(new String(dead.getBody())).isEqualTo("this is not json");
		});

		publish("user.registered", event("user.registered", "2026-12-01T10:00:00Z", "ACTIVE", true, "[\"STUDENT\"]"));
		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(students.findById(user)).isPresent());
	}

	@Test
	void onlyAdminsListStudents() throws Exception {
		mvc.perform(get("/api/students")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/students").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_STUDENT"))))
				.andExpect(status().isForbidden());
	}
}
