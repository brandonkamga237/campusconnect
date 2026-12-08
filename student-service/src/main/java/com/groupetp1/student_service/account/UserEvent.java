package com.groupetp1.student_service.account;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Message publié par auth-service. Contrat : contracts/user-event.contract.json. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record UserEvent(UUID eventId, String type, int version, Instant occurredAt, Data data) {

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record Data(UUID userId, String email, Set<String> roles, String status, boolean emailVerified) {
	}

	public boolean isStudent() {
		return data.roles() != null && data.roles().contains("STUDENT");
	}
}
