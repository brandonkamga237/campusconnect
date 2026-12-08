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

import com.groupetp1.student_service.academic.AcademicDtos.FieldCycleResponse;
import com.groupetp1.student_service.academic.AcademicDtos.FieldRequest;
import com.groupetp1.student_service.academic.AcademicDtos.FieldResponse;
import com.groupetp1.student_service.common.ApiException;
import com.groupetp1.student_service.common.RecordStatus;

@ExtendWith(MockitoExtension.class)
class FieldServiceTest {

	@Mock
	FieldRepository fields;
	@Mock
	FieldCycleRepository fieldCycles;
	@Mock
	DepartmentService departmentService;
	@Mock
	AcademicCycleService cycleService;

	FieldService service;
	Department department;
	Field field;

	@BeforeEach
	void setUp() {
		service = new FieldService(fields, fieldCycles, departmentService, cycleService);
		department = Fixtures.department(Fixtures.faculty("FST", RecordStatus.ACTIVE), "INFO", RecordStatus.ACTIVE);
		field = Fixtures.field(department, "GL");
	}

	@Test
	void createRefusesAnInactiveDepartment() {
		department.setStatus(RecordStatus.INACTIVE);
		when(departmentService.find(department.getId())).thenReturn(department);

		assertThatThrownBy(() -> service.create(new FieldRequest(department.getId(), "gl", "Génie logiciel", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("PARENT_INACTIVE"));
		verify(fields, never()).saveAndFlush(any());
	}

	@Test
	void createNormalizesTheCodeAndExposesTheFaculty() {
		when(departmentService.find(department.getId())).thenReturn(department);
		when(fields.saveAndFlush(any(Field.class))).thenAnswer(call -> call.getArgument(0));

		FieldResponse created = service.create(new FieldRequest(department.getId(), " gl ", "Génie logiciel", null));

		assertThat(created.code()).isEqualTo("GL");
		assertThat(created.faculty().code()).isEqualTo("FST");
	}

	@Test
	void createRefusesACodeAlreadyTaken() {
		when(fields.existsByCode("GL")).thenReturn(true);

		assertThatThrownBy(() -> service.create(new FieldRequest(department.getId(), "GL", "Génie logiciel", null)))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("CODE_TAKEN"));
	}

	@Test
	void addCycleRefusesAnInactiveCycle() {
		AcademicCycle master = Fixtures.cycle("MASTER", RecordStatus.INACTIVE);
		when(fields.findById(field.getId())).thenReturn(Optional.of(field));
		when(cycleService.find(master.getId())).thenReturn(master);

		assertThatThrownBy(() -> service.addCycle(field.getId(), master.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("PARENT_INACTIVE"));
	}

	@Test
	void addCycleRefusesADuplicate() {
		AcademicCycle licence = Fixtures.cycle("LICENCE", RecordStatus.ACTIVE);
		when(fields.findById(field.getId())).thenReturn(Optional.of(field));
		when(cycleService.find(licence.getId())).thenReturn(licence);
		when(fieldCycles.existsByFieldIdAndAcademicCycleId(field.getId(), licence.getId())).thenReturn(true);

		assertThatThrownBy(() -> service.addCycle(field.getId(), licence.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("FIELD_CYCLE_EXISTS"));
		verify(fieldCycles, never()).saveAndFlush(any());
	}

	@Test
	void addCycleLinksAnActiveCycleToTheField() {
		AcademicCycle licence = Fixtures.cycle("LICENCE", RecordStatus.ACTIVE);
		when(fields.findById(field.getId())).thenReturn(Optional.of(field));
		when(cycleService.find(licence.getId())).thenReturn(licence);
		when(fieldCycles.saveAndFlush(any(FieldCycle.class))).thenAnswer(call -> call.getArgument(0));

		FieldCycleResponse added = service.addCycle(field.getId(), licence.getId());

		assertThat(added.academicCycle().code()).isEqualTo("LICENCE");
		assertThat(added.fieldId()).isEqualTo(field.getId());
		assertThat(added.status()).isEqualTo(RecordStatus.ACTIVE);
	}

	@Test
	void listCyclesOfAnUnknownFieldIsNotFound() {
		when(fields.findById(field.getId())).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.listCycles(field.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("FIELD_NOT_FOUND"));
	}

	@Test
	void removeCycleOfAnUnattachedCycleIsNotFound() {
		AcademicCycle licence = Fixtures.cycle("LICENCE", RecordStatus.ACTIVE);
		when(fields.findById(field.getId())).thenReturn(Optional.of(field));
		when(fieldCycles.findByFieldIdAndAcademicCycleId(field.getId(), licence.getId())).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.removeCycle(field.getId(), licence.getId()))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("FIELD_CYCLE_NOT_FOUND"));
	}

	@Test
	void changeCycleStatusUpdatesTheLink() {
		AcademicCycle licence = Fixtures.cycle("LICENCE", RecordStatus.ACTIVE);
		FieldCycle link = new FieldCycle();
		link.setField(field);
		link.setAcademicCycle(licence);
		when(fields.findById(field.getId())).thenReturn(Optional.of(field));
		when(fieldCycles.findByFieldIdAndAcademicCycleId(field.getId(), licence.getId())).thenReturn(Optional.of(link));
		when(fieldCycles.saveAndFlush(link)).thenReturn(link);

		FieldCycleResponse response = service.changeCycleStatus(field.getId(), licence.getId(), RecordStatus.INACTIVE);

		assertThat(response.status()).isEqualTo(RecordStatus.INACTIVE);
	}

	@Test
	void listCyclesMapsEveryLinkOfTheField() {
		AcademicCycle licence = Fixtures.cycle("LICENCE", RecordStatus.ACTIVE);
		FieldCycle link = new FieldCycle();
		link.setField(field);
		link.setAcademicCycle(licence);
		when(fields.findById(field.getId())).thenReturn(Optional.of(field));
		when(fieldCycles.findByFieldIdOrderByAcademicCycleCode(field.getId())).thenReturn(List.of(link));

		assertThat(service.listCycles(field.getId())).extracting(c -> c.academicCycle().code()).containsExactly("LICENCE");
	}
}
