package com.groupetp1.student_service.academic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import com.groupetp1.student_service.academic.AcademicDtos.FacultyRequest;
import com.groupetp1.student_service.academic.AcademicDtos.FacultyResponse;
import com.groupetp1.student_service.common.ApiException;
import com.groupetp1.student_service.common.RecordStatus;

@ExtendWith(MockitoExtension.class)
class FacultyServiceTest {

	@Mock
	FacultyRepository faculties;
	@Mock
	DepartmentRepository departments;
	@InjectMocks
	FacultyService service;

	@Test
	void createStoresTheCodeUppercasedAndTrimmed() {
		when(faculties.existsByCode("FST")).thenReturn(false);
		when(faculties.saveAndFlush(any(Faculty.class))).thenAnswer(call -> call.getArgument(0));

		FacultyResponse created = service.create(new FacultyRequest(" fst ", "  Sciences  ", "  "));

		assertThat(created.code()).isEqualTo("FST");
		assertThat(created.name()).isEqualTo("Sciences");
		assertThat(created.description()).isNull();
		assertThat(created.status()).isEqualTo(RecordStatus.ACTIVE);
	}

	@Test
	void createRejectsACodeAlreadyTakenWhateverItsCase() {
		when(faculties.existsByCode("FST")).thenReturn(true);

		assertThatThrownBy(() -> service.create(new FacultyRequest("fst", "Sciences", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> {
					assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
					assertThat(e.getCode()).isEqualTo("CODE_TAKEN");
				});
		verify(faculties, never()).saveAndFlush(any());
	}

	@Test
	void updateKeepingTheSameCodeDoesNotCheckUniqueness() {
		Faculty existing = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(faculties.findById(existing.getId())).thenReturn(Optional.of(existing));
		when(faculties.saveAndFlush(existing)).thenReturn(existing);

		FacultyResponse updated = service.update(existing.getId(), new FacultyRequest("fst", "Nouveau nom", null));

		assertThat(updated.name()).isEqualTo("Nouveau nom");
		verify(faculties, never()).existsByCode(any());
	}

	@Test
	void updateToAnotherFacultysCodeIsRefused() {
		Faculty existing = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(faculties.findById(existing.getId())).thenReturn(Optional.of(existing));
		when(faculties.existsByCode("FLSH")).thenReturn(true);

		assertThatThrownBy(() -> service.update(existing.getId(), new FacultyRequest("FLSH", "Lettres", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("CODE_TAKEN"));
	}

	@Test
	void getUnknownFacultyIsNotFound() {
		UUID id = UUID.randomUUID();
		when(faculties.findById(id)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.get(id)).isInstanceOfSatisfying(ApiException.class, e -> {
			assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
			assertThat(e.getCode()).isEqualTo("FACULTY_NOT_FOUND");
		});
	}

	@Test
	void changeStatusPersistsTheNewStatus() {
		Faculty existing = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(faculties.findById(existing.getId())).thenReturn(Optional.of(existing));
		when(faculties.saveAndFlush(existing)).thenReturn(existing);

		FacultyResponse response = service.changeStatus(existing.getId(), RecordStatus.INACTIVE);

		assertThat(response.status()).isEqualTo(RecordStatus.INACTIVE);
	}

	@Test
	void deleteIsRefusedWhileTheFacultyHasDepartments() {
		Faculty existing = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(faculties.findById(existing.getId())).thenReturn(Optional.of(existing));
		when(departments.existsByFacultyId(existing.getId())).thenReturn(true);

		assertThatThrownBy(() -> service.delete(existing.getId())).isInstanceOfSatisfying(ApiException.class, e -> {
			assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
			assertThat(e.getCode()).isEqualTo("RESOURCE_IN_USE");
		});
		verify(faculties, never()).delete(any(Faculty.class));
	}

	@Test
	void deleteRemovesAnEmptyFaculty() {
		Faculty existing = Fixtures.faculty("FST", RecordStatus.ACTIVE);
		when(faculties.findById(existing.getId())).thenReturn(Optional.of(existing));
		when(departments.existsByFacultyId(existing.getId())).thenReturn(false);

		service.delete(existing.getId());

		verify(faculties).delete(existing);
	}
}
