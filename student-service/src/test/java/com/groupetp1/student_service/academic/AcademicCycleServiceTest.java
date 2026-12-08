package com.groupetp1.student_service.academic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import com.groupetp1.student_service.academic.AcademicDtos.AcademicCycleRequest;
import com.groupetp1.student_service.academic.AcademicDtos.StudyLevelRequest;
import com.groupetp1.student_service.academic.AcademicDtos.StudyLevelResponse;
import com.groupetp1.student_service.common.ApiException;
import com.groupetp1.student_service.common.RecordStatus;

@ExtendWith(MockitoExtension.class)
class AcademicCycleServiceTest {

	@Mock
	AcademicCycleRepository cycles;
	@Mock
	StudyLevelRepository levels;
	@Mock
	FieldCycleRepository fieldCycles;

	AcademicCycleService service;
	AcademicCycle licence;

	@BeforeEach
	void setUp() {
		service = new AcademicCycleService(cycles, levels, fieldCycles);
		licence = Fixtures.cycle("LICENCE", RecordStatus.ACTIVE);
	}

	@Test
	void listWithoutStatusReturnsEveryCycleByCode() {
		when(cycles.findAllByOrderByCode()).thenReturn(List.of(licence));

		assertThat(service.list(null)).extracting(c -> c.code()).containsExactly("LICENCE");
		verify(cycles, never()).findByStatusOrderByCode(any());
	}

	@Test
	void listWithAStatusFiltersOnIt() {
		when(cycles.findByStatusOrderByCode(RecordStatus.INACTIVE)).thenReturn(List.of());

		assertThat(service.list(RecordStatus.INACTIVE)).isEmpty();
	}

	@Test
	void createRefusesACodeAlreadyTaken() {
		when(cycles.existsByCode("MASTER")).thenReturn(true);

		assertThatThrownBy(() -> service.create(new AcademicCycleRequest("master", "Master", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("CODE_TAKEN"));
	}

	@Test
	void deleteIsRefusedWhileTheCycleHasLevels() {
		when(cycles.findById(licence.getId())).thenReturn(Optional.of(licence));
		when(levels.existsByAcademicCycleId(licence.getId())).thenReturn(true);

		assertThatThrownBy(() -> service.delete(licence.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("RESOURCE_IN_USE"));
		verify(cycles, never()).delete(any(AcademicCycle.class));
	}

	@Test
	void deleteIsRefusedWhileAFieldStillOffersTheCycle() {
		when(cycles.findById(licence.getId())).thenReturn(Optional.of(licence));
		when(levels.existsByAcademicCycleId(licence.getId())).thenReturn(false);
		when(fieldCycles.existsByAcademicCycleId(licence.getId())).thenReturn(true);

		assertThatThrownBy(() -> service.delete(licence.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("RESOURCE_IN_USE"));
	}

	@Test
	void createLevelRefusesAPositionAlreadyUsedInTheCycle() {
		when(levels.existsByCode("L4")).thenReturn(false);
		when(cycles.findById(licence.getId())).thenReturn(Optional.of(licence));
		when(levels.existsByAcademicCycleIdAndPosition(licence.getId(), 2)).thenReturn(true);

		assertThatThrownBy(() -> service.createLevel(new StudyLevelRequest(licence.getId(), "l4", "Licence 4", 2)))
				.isInstanceOfSatisfying(ApiException.class, e -> {
					assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
					assertThat(e.getCode()).isEqualTo("POSITION_TAKEN");
				});
		verify(levels, never()).saveAndFlush(any());
	}

	@Test
	void createLevelStoresTheNormalizedCode() {
		when(cycles.findById(licence.getId())).thenReturn(Optional.of(licence));
		when(levels.saveAndFlush(any(StudyLevel.class))).thenAnswer(call -> call.getArgument(0));

		StudyLevelResponse created = service.createLevel(new StudyLevelRequest(licence.getId(), " l4 ", " Licence 4 ", 4));

		assertThat(created.code()).isEqualTo("L4");
		assertThat(created.name()).isEqualTo("Licence 4");
		assertThat(created.academicCycle().code()).isEqualTo("LICENCE");
	}

	@Test
	void updateLevelKeepingItsPositionDoesNotCheckThePosition() {
		StudyLevel l1 = Fixtures.level(licence, "L1", 1);
		when(levels.findById(l1.getId())).thenReturn(Optional.of(l1));
		when(levels.saveAndFlush(l1)).thenReturn(l1);

		StudyLevelResponse updated = service.updateLevel(l1.getId(), new StudyLevelRequest(licence.getId(), "L1", "Première année", 1));

		assertThat(updated.name()).isEqualTo("Première année");
		verify(levels, never()).existsByAcademicCycleIdAndPosition(any(), any());
	}

	@Test
	void updateLevelToAnotherCycleChecksThePositionInTheTargetCycle() {
		AcademicCycle master = Fixtures.cycle("MASTER", RecordStatus.ACTIVE);
		StudyLevel l1 = Fixtures.level(licence, "L1", 1);
		when(levels.findById(l1.getId())).thenReturn(Optional.of(l1));
		when(cycles.findById(master.getId())).thenReturn(Optional.of(master));
		when(levels.existsByAcademicCycleIdAndPosition(master.getId(), 1)).thenReturn(true);

		assertThatThrownBy(() -> service.updateLevel(l1.getId(), new StudyLevelRequest(master.getId(), "L1", "Niveau", 1)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("POSITION_TAKEN"));
	}

	@Test
	void listLevelsOfAnUnknownCycleIsNotFound() {
		when(cycles.findById(licence.getId())).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.listLevels(licence.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("ACADEMIC_CYCLE_NOT_FOUND"));
	}
}
