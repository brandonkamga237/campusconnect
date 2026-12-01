package com.groupetp1.student_service.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Date;
import java.util.List;

import org.junit.jupiter.api.Test;

/** Ce que student-service attend d'un jeton, exprimé à partir du contrat partagé avec auth-service. */
class AccessTokenContractTest extends TokenContractSupport {

	@Test
	void theContractListsTheRolesStudentServiceKnows() throws Exception {
		assertThat(contractRoles()).containsExactlyInAnyOrderElementsOf(expectedWriteStatus().keySet());
	}

	@Test
	void everyRoleOfTheContractCanReadTheCatalog() throws Exception {
		for (String role : contractRoles()) {
			read(validToken(role)).andExpect(status().isOk());
		}
	}

	@Test
	void onlyTheAdminRoleOfTheContractCanWrite() throws Exception {
		for (String role : contractRoles()) {
			write(validToken(role)).andExpect(status().is(expectedWriteStatus().get(role)));
		}
	}

	@Test
	void aTokenFromAnotherIssuerIsRefused() throws Exception {
		String foreign = token("someone-else", List.of("ADMIN"), new Date(System.currentTimeMillis() + 600_000), secret);

		read(foreign).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("TOKEN_INVALID"));
	}

	@Test
	void anExpiredTokenIsRefused() throws Exception {
		String expired = token(contract("$.issuer"), List.of("ADMIN"), new Date(System.currentTimeMillis() - 120_000), secret);

		read(expired).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("TOKEN_INVALID"));
	}

	@Test
	void aTokenSignedWithAnotherSecretIsRefused() throws Exception {
		String forged = token(contract("$.issuer"), List.of("ADMIN"), new Date(System.currentTimeMillis() + 600_000),
				"another-secret-of-at-least-32-bytes-long!");

		write(forged).andExpect(status().isUnauthorized());
	}

	@Test
	void aRoleOutsideTheContractGrantsNothing() throws Exception {
		write(validToken("ROOT")).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void aTokenWithoutRolesCanNotWrite() throws Exception {
		String bare = token(contract("$.issuer"), null, new Date(System.currentTimeMillis() + 600_000), secret);

		write(bare).andExpect(status().isForbidden());
	}

	@Test
	void noTokenAtAllIsRefusedWithTokenMissing() throws Exception {
		read(null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("TOKEN_MISSING"));
	}
}
