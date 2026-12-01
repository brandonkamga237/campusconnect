package com.groupetp1.student_service;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Ce que Prometheus et Docker lisent : accessible sans jeton, avec la base réelle derrière la santé. */
@Import(TestcontainersConfiguration.class)
// Les tests Spring Boot coupent l'export des métriques par défaut ; ici c'est justement ce qu'on vérifie.
@SpringBootTest(properties = { "management.defaults.metrics.export.enabled=true",
		"management.prometheus.metrics.export.enabled=true" })
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ObservabilityIT {

	@Autowired
	MockMvc mvc;

	@Test
	void healthIsUpWithTheDatabaseAndNeedsNoToken() throws Exception {
		mvc.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
	}

	@Test
	void prometheusExposesJvmAndHttpMetricsTaggedWithTheApplication() throws Exception {
		mvc.perform(get("/actuator/health"));

		mvc.perform(get("/actuator/prometheus")).andExpect(status().isOk())
				.andExpect(content().string(containsString("jvm_memory_used_bytes")))
				.andExpect(content().string(containsString("http_server_requests_seconds_count")))
				.andExpect(content().string(containsString("application=\"student-service\"")));
	}
}
