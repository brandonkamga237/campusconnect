package com.groupetp1.student_service.account;

import java.time.Instant;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Message publié par enrollment-service. Contrat : contracts/events.contract.json. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record EnrollmentEvent(UUID eventId, String type, int version, Instant occurredAt, Data data) {

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record Data(UUID enrollmentId, UUID studentId, String studentName, String fieldName, String levelCode,
			String academicYear, String matricule) {
	}
}
