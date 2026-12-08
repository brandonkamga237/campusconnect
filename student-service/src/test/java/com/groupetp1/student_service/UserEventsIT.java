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
	MockMvc mvc;

	UUID user;

	@BeforeEach
	void cleanUp() {
		students.deleteAll();
		user = UUID.randomUUID();
	}

	String event(String type, String occurredAt, String status, boolean verified, String roles) {
		return """
				{"eventId":"%s","type":"%s","version":1,"occurredAt":"%s","data":{"userId":"%s",
				"email":"alice@campusconnect.dev","roles":%s,"status":"%s","emailVerified":%s}}"""
				.formatted(UUID.randomUUID(), type, occurredAt, user, roles, status, verified);
	}

	void publish(String routingKey, String json) {
		MessageProperties props = new MessageProperties();
		props.setContentType("application/json");
		Message message = MessageBuilder.withBody(json.getBytes()).andProperties(props).build();
		rabbit.send(RabbitConfig.EVENTS_EXCHANGE, routingKey, message);
	}

	@Test
	void aPublishedRegistrationAppearsInTheStudentList() throws Exception {
		publish("user.registered", event("user.registered", "2026-12-01T10:00:00Z", "ACTIVE", false, "[\"STUDENT\"]"));

		await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> assertThat(students.findById(user)).isPresent());

		publish("user.email-verified",
				event("user.email-verified", "2026-12-01T10:05:00Z", "ACTIVE", true, "[\"STUDENT\"]"));
		await().atMost(Duration.ofSeconds(15))
				.untilAsserted(() -> assertThat(students.findById(user).orElseThrow().isEmailVerified()).isTrue());

		mvc.perform(get("/api/students").param("q", "ALICE")
				.with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content[0].userId").value(user.toString()))
				.andExpect(jsonPath("$.content[0].emailVerified").value(true))
				.andExpect(jsonPath("$.content[0].status").value("ACTIVE"));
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
