package com.groupetp1.student_service.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.groupetp1.student_service.academic.AcademicDtos.FacultyResponse;
import com.groupetp1.student_service.academic.FacultyController;
import com.groupetp1.student_service.academic.FacultyService;
import com.groupetp1.student_service.common.RecordStatus;
import com.groupetp1.student_service.config.SecurityConfig;
import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;

/**
 * Socle des tests de contrat côté consommateur : la vraie chaîne de sécurité de student-service
 * (SecurityConfig, JwtDecoder, conversion des rôles) devant un contrôleur dont le service est simulé.
 * Le contrat vient de contracts/access-token.contract.json, partagé avec auth-service.
 */
@WebMvcTest(FacultyController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("test")
abstract class TokenContractSupport {

	static final Path CONTRACT = Path.of("..", "contracts", "access-token.contract.json");

	@Autowired
	MockMvc mvc;

	@MockitoBean
	FacultyService faculties;

	@Value("${jwt.secret}")
	String secret;

	@BeforeEach
	void stubService() {
		FacultyResponse faculty = new FacultyResponse(UUID.randomUUID(), "FST", "Sciences", null, RecordStatus.ACTIVE,
				Instant.now(), Instant.now());
		when(faculties.list(any(), any(), any())).thenReturn(new PageImpl<>(List.of(faculty)));
		when(faculties.create(any())).thenReturn(faculty);
	}

	static String contract(String jsonPath) throws Exception {
		Object value = JsonPath.read(Files.readString(CONTRACT), jsonPath);
		return String.valueOf(value);
	}

	static List<String> contractRoles() throws Exception {
		return JsonPath.read(Files.readString(CONTRACT), "$.roles");
	}

	/** Un jeton conforme au contrat, signé avec le secret partagé. */
	String token(String issuer, List<String> roles, Date expiresAt, String signingSecret) throws Exception {
		JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder()
				.issuer(issuer)
				.subject(UUID.randomUUID().toString())
				.claim("email", "someone@campusconnect.dev")
				.issueTime(new Date())
				.expirationTime(expiresAt)
				.jwtID(UUID.randomUUID().toString());
		if (roles != null) {
			claims.claim("roles", roles);
		}
		SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims.build());
		jwt.sign(new MACSigner(signingSecret.getBytes(StandardCharsets.UTF_8)));
		return jwt.serialize();
	}

	String validToken(String... roles) throws Exception {
		return token(contract("$.issuer"), List.of(roles), new Date(System.currentTimeMillis() + 600_000), secret);
	}

	ResultActions read(String bearer) throws Exception {
		var request = get("/api/faculties");
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return mvc.perform(request);
	}

	ResultActions write(String bearer) throws Exception {
		var request = post("/api/faculties").contentType(MediaType.APPLICATION_JSON)
				.content("{\"code\":\"FST\",\"name\":\"Sciences\"}");
		if (bearer != null) {
			request.header("Authorization", "Bearer " + bearer);
		}
		return mvc.perform(request);
	}

	static Map<String, Integer> expectedWriteStatus() {
		return Map.of("ADMIN", 201, "LECTURER", 403, "STUDENT", 403);
	}
}
