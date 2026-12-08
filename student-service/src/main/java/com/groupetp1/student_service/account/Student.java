package com.groupetp1.student_service.account;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Compte personnel, tel que le dernier événement d'auth-service l'a décrit. Étudiant seulement s'il a une {@link Enrolment}. */
@Entity
@Table(name = "students")
public class Student {

	@Id
	@Column(name = "user_id")
	private UUID userId;
	private String email;
	private String status;
	@Column(name = "email_verified")
	private boolean emailVerified;
	@Column(name = "registered_at")
	private Instant registeredAt;
	@Column(name = "last_event_at")
	private Instant lastEventAt;
	@Column(name = "updated_at")
	private Instant updatedAt;

	protected Student() {
	}

	Student(UUID userId, Instant registeredAt) {
		this.userId = userId;
		this.registeredAt = registeredAt;
	}

	void apply(UserEvent event) {
		this.email = event.data().email();
		this.status = event.data().status();
		this.emailVerified = event.data().emailVerified();
		this.lastEventAt = event.occurredAt();
		this.updatedAt = Instant.now();
	}

	public UUID getUserId() {
		return userId;
	}

	public String getEmail() {
		return email;
	}

	public String getStatus() {
		return status;
	}

	public boolean isEmailVerified() {
		return emailVerified;
	}

	public Instant getRegisteredAt() {
		return registeredAt;
	}

	public Instant getLastEventAt() {
		return lastEventAt;
	}
}
