package com.groupetp1.student_service.contract;

import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;

/**
 * Vérification croisée : les jetons réellement émis par auth-service (Python) sont acceptés par student-service
 * (Java) avec les bons droits. Ignorée tant que CONTRACT_TOKENS_DIR n'existe pas ; scripts/contract-check.sh
 * et le pipeline l'alimentent en lançant d'abord les tests de contrat d'auth-service.
 */
class AuthServiceTokenContractTest extends TokenContractSupport {

	private static Path tokens() {
		String dir = System.getenv("CONTRACT_TOKENS_DIR");
		assumeTrue(dir != null && Files.isDirectory(Path.of(dir)), "CONTRACT_TOKENS_DIR absent : auth-service n'a rien exporté");
		return Path.of(dir);
	}

	private static String tokenOf(String role) throws Exception {
		return Files.readString(tokens().resolve(role.toLowerCase() + ".jwt")).trim();
	}

	@Test
	void tokensIssuedByAuthServiceAreAcceptedForReading() throws Exception {
		for (String role : contractRoles()) {
			read(tokenOf(role)).andExpect(status().isOk());
		}
	}

	@Test
	void tokensIssuedByAuthServiceCarryTheRightsOfTheirRole() throws Exception {
		for (String role : contractRoles()) {
			write(tokenOf(role)).andExpect(status().is(expectedWriteStatus().get(role)));
		}
	}
}
