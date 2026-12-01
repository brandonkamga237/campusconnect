package com.groupetp1.student_service.academic;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.groupetp1.student_service.academic.AcademicDtos.DepartmentRequest;
import com.groupetp1.student_service.academic.AcademicDtos.FacultyRequest;
import com.groupetp1.student_service.academic.AcademicDtos.StudyLevelRequest;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

class AcademicDtosValidationTest {

	private static ValidatorFactory factory;
	private static Validator validator;

	@BeforeAll
	static void start() {
		factory = Validation.buildDefaultValidatorFactory();
		validator = factory.getValidator();
	}

	@AfterAll
	static void stop() {
		factory.close();
	}

	private static Set<String> invalidFields(Object request) {
		Set<ConstraintViolation<Object>> violations = validator.validate(request);
		return violations.stream().map(v -> v.getPropertyPath().toString())
				.collect(java.util.stream.Collectors.toSet());
	}

	@Test
	void aWellFormedFacultyRequestIsValid() {
		assertThat(invalidFields(new FacultyRequest("FST", "Sciences", null))).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "  ", "a b", "é", "code!", "ABCDEFGHIJKLMNOPQRSTU" })
	void aBadCodeIsRejected(String code) {
		assertThat(invalidFields(new FacultyRequest(code, "Sciences", null))).contains("code");
	}

	@Test
	void aBlankNameIsRejected() {
		assertThat(invalidFields(new FacultyRequest("FST", " ", null))).containsExactly("name");
	}

	@Test
	void aTooLongDescriptionIsRejected() {
		assertThat(invalidFields(new FacultyRequest("FST", "Sciences", "x".repeat(1001)))).containsExactly("description");
	}

	@Test
	void aDepartmentNeedsAFaculty() {
		assertThat(invalidFields(new DepartmentRequest(null, "INFO", "Informatique", null))).containsExactly("facultyId");
	}

	@ParameterizedTest
	@ValueSource(ints = { 0, 21, -1 })
	void aLevelPositionOutsideOneToTwentyIsRejected(int position) {
		assertThat(invalidFields(new StudyLevelRequest(UUID.randomUUID(), "L1", "Licence 1", position)))
				.containsExactly("position");
	}
}
