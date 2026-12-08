package com.groupetp1.student_service.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StudentProjectionTest {

	static final UUID USER = UUID.fromString("00000000-0000-0000-0000-0000000000c3");
	static final Instant T0 = Instant.parse("2026-12-01T10:00:00Z");

	@Mock
	StudentRepository students;
	@InjectMocks
	StudentProjection projection;

	static UserEvent event(String type, Instant at, String status, boolean verified, String... roles) {
		return new UserEvent(UUID.randomUUID(), type, 1, at,
				new UserEvent.Data(USER, "student@campusconnect.dev", Set.of(roles), status, verified));
	}

	static Student existing(Instant lastEventAt) {
		Student s = new Student(USER, T0);
		s.apply(event("user.registered", lastEventAt, "ACTIVE", false, "STUDENT"));
		return s;
	}

	@Test
	void aRegisteredStudentIsStored() {
		when(students.findById(USER)).thenReturn(Optional.empty());

		boolean changed = projection.apply(event("user.registered", T0, "ACTIVE", false, "STUDENT"));

		ArgumentCaptor<Student> saved = ArgumentCaptor.forClass(Student.class);
		verify(students).save(saved.capture());
		assertThat(changed).isTrue();
		assertThat(saved.getValue().getUserId()).isEqualTo(USER);
		assertThat(saved.getValue().getStatus()).isEqualTo("ACTIVE");
		assertThat(saved.getValue().isEmailVerified()).isFalse();
		assertThat(saved.getValue().getRegisteredAt()).isEqualTo(T0);
	}

	@Test
	void aLaterEventUpdatesTheStudent() {
		Student student = existing(T0);
		when(students.findById(USER)).thenReturn(Optional.of(student));

		projection.apply(event("user.email-verified", T0.plusSeconds(60), "ACTIVE", true, "STUDENT"));

		assertThat(student.isEmailVerified()).isTrue();
		assertThat(student.getRegisteredAt()).isEqualTo(T0);
		verify(students).save(student);
	}

	@Test
	void aReplayedOrOlderEventIsIgnored() {
		Student student = existing(T0.plusSeconds(60));
		when(students.findById(USER)).thenReturn(Optional.of(student));

		boolean replayed = projection.apply(event("user.updated", T0.plusSeconds(60), "DISABLED", true, "STUDENT"));
		boolean older = projection.apply(event("user.updated", T0, "DISABLED", true, "STUDENT"));

		assertThat(replayed).isFalse();
		assertThat(older).isFalse();
		assertThat(student.getStatus()).isEqualTo("ACTIVE");
		verify(students, never()).save(any());
	}

	@Test
	void anAccountThatLosesTheStudentRoleIsRemoved() {
		Student student = existing(T0);
		when(students.findById(USER)).thenReturn(Optional.of(student));

		boolean changed = projection.apply(event("user.updated", T0.plusSeconds(60), "ACTIVE", true, "LECTURER"));

		assertThat(changed).isTrue();
		verify(students).delete(student);
		verify(students, never()).save(any());
	}

	@Test
	void aNonStudentAccountIsNeverStored() {
		when(students.findById(USER)).thenReturn(Optional.empty());

		boolean changed = projection.apply(event("user.registered", T0, "ACTIVE", true, "ADMIN"));

		assertThat(changed).isFalse();
		verify(students, never()).save(any());
		verify(students, never()).delete(any(Student.class));
	}
}
