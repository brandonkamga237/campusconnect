package com.groupetp1.student_service.account;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** La dernière inscription confirmée d'une personne : c'est elle qui en fait un étudiant. */
@Entity
@Table(name = "enrolments")
public class Enrolment {

	@Id
	@Column(name = "user_id")
	private UUID userId;
	@Column(name = "enrollment_id")
	private UUID enrollmentId;
	private String matricule;
	@Column(name = "full_name")
	private String fullName;
	@Column(name = "field_name")
	private String fieldName;
	@Column(name = "level_code")
	private String levelCode;
	@Column(name = "academic_year")
	private String academicYear;
	private boolean active;
	@Column(name = "last_event_at")
	private Instant lastEventAt;

	protected Enrolment() {
	}

	Enrolment(UUID userId) {
		this.userId = userId;
	}

	void confirm(EnrollmentEvent event) {
		var data = event.data();
		this.enrollmentId = data.enrollmentId();
		this.matricule = data.matricule();
		this.fullName = data.studentName();
		this.fieldName = data.fieldName();
		this.levelCode = data.levelCode();
		this.academicYear = data.academicYear();
		this.active = true;
		this.lastEventAt = event.occurredAt();
	}

	void cancel(Instant at) {
		this.active = false;
		this.lastEventAt = at;
	}

	public UUID getUserId() {
		return userId;
	}

	public UUID getEnrollmentId() {
		return enrollmentId;
	}

	public String getMatricule() {
		return matricule;
	}

	public String getFullName() {
		return fullName;
	}

	public String getFieldName() {
		return fieldName;
	}

	public String getLevelCode() {
		return levelCode;
	}

	public String getAcademicYear() {
		return academicYear;
	}

	public boolean isActive() {
		return active;
	}

	public Instant getLastEventAt() {
		return lastEventAt;
	}
}
