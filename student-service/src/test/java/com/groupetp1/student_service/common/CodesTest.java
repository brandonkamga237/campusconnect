package com.groupetp1.student_service.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CodesTest {

	@Test
	void normalizeTrimsAndUppercases() {
		assertThat(Codes.normalize("  gl-2  ")).isEqualTo("GL-2");
	}

	@Test
	void normalizeIsLocaleIndependent() {
		// "i" ne devient jamais "İ" (turc) : les codes restent comparables d'un poste à l'autre.
		assertThat(Codes.normalize("info")).isEqualTo("INFO");
	}
}
