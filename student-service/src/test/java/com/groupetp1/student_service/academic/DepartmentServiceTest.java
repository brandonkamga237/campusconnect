package com.groupetp1.student_service.academic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import com.groupetp1.student_service.academic.AcademicDtos.DepartmentRequest;
import com.groupetp1.student_service.academic.AcademicDtos.DepartmentResponse;
import com.groupetp1.student_service.common.ApiException;
import com.groupetp1.student_service.common.RecordStatus;

@ExtendWith(MockitoExtension.class)
class DepartmentServiceTest {

	@Mock
	DepartmentRepository departments;
	@Mock
	FieldRepository fields;
	@Mock
	FacultyService facultyService;

	DepartmentService service() {
		return new DepartmentService(departments, fields, facultyService);
	}

	@Test
	void createAttachesTheDepartmentToAnActiveFaculty() {
		Faculty faculty = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(facultyService.find(faculty.getId())).thenReturn(faculty);
		when(departments.saveAndFlush(any(Department.class))).thenAnswer(call -> call.getArgument(0));

		DepartmentResponse created = service().create(new DepartmentRequest(faculty.getId(), "info", "Informatique", null));

		assertThat(created.code()).isEqualTo("INFO");
		assertThat(created.faculty().code()).isEqualTo("FST");
	}

	@Test
	void createRefusesAnInactiveFaculty() {
		Faculty faculty = Fixtures.faculty("FST", RecordStatus.INACTIVE);
		when(facultyService.find(faculty.getId())).thenReturn(faculty);

		assertThatThrownBy(() -> service().create(new DepartmentRequest(faculty.getId(), "INFO", "Informatique", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> {
					assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
					assertThat(e.getCode()).isEqualTo("PARENT_INACTIVE");
				});
		verify(departments, never()).saveAndFlush(any());
	}

	@Test
	void createRefusesACodeAlreadyTaken() {
		Faculty faculty = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(departments.existsByCode("INFO")).thenReturn(true);

		assertThatThrownBy(() -> service().create(new DepartmentRequest(faculty.getId(), "info", "Informatique", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("CODE_TAKEN"));
	}

	@Test
	void updateMovingToAnInactiveFacultyIsRefused() {
		Faculty current = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		Faculty target = Fixtures.faculty("FLSH", RecordStatus.INACTIVE);
		Department department = Fixtures.department(current, "INFO", RecordStatus.ACTIVE);
		when(departments.findById(department.getId())).thenReturn(Optional.of(department));
		when(facultyService.find(target.getId())).thenReturn(target);

		assertThatThrownBy(() -> service().update(department.getId(),
				new DepartmentRequest(target.getId(), "INFO", "Informatique", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("PARENT_INACTIVE"));
	}

	@Test
	void updateInTheSameFacultyDoesNotLookTheFacultyUp() {
		Faculty faculty = Fixtures.faculty("FST", RecordStatus.INACTIVE);
		Department department = Fixtures.department(faculty, "INFO", RecordStatus.ACTIVE);
		when(departments.findById(department.getId())).thenReturn(Optional.of(department));
		when(departments.saveAndFlush(department)).thenReturn(department);

		DepartmentResponse updated = service().update(department.getId(),
				new DepartmentRequest(faculty.getId(), "INFO", "Nouveau nom", null));

		assertThat(updated.name()).isEqualTo("Nouveau nom");
		verify(facultyService, never()).find(any());
	}

	@Test
	void deleteIsRefusedWhileTheDepartmentHasFields() {
		Department department = Fixtures.department(Fixtures.faculty("FST", RecordStatus.ACTIVE), "INFO",
				RecordStatus.ACTIVE);
		when(departments.findById(department.getId())).thenReturn(Optional.of(department));
		when(fields.existsByDepartmentId(department.getId())).thenReturn(true);

		assertThatThrownBy(() -> service().delete(department.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("RESOURCE_IN_USE"));
		verify(departments, never()).delete(any(Department.class));
	}

	@Test
	void getUnknownDepartmentIsNotFound() {
		Faculty faculty = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(departments.findById(faculty.getId())).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service().get(faculty.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("DEPARTMENT_NOT_FOUND"));
	}
}
