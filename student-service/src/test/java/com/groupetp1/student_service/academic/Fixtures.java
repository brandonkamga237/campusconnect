package com.groupetp1.student_service.academic;

import java.util.UUID;

import com.groupetp1.student_service.common.RecordStatus;

/** Entités en mémoire pour les tests unitaires : pas de base, juste les champs dont les règles ont besoin. */
final class Fixtures {

	private Fixtures() {
	}

	static Faculty faculty(String code, RecordStatus status) {
		Faculty faculty = new Faculty();
		faculty.setId(UUID.randomUUID());
		faculty.setCode(code);
		faculty.setName("Faculté " + code);
		faculty.setStatus(status);
		return faculty;
	}

	static Department department(Faculty faculty, String code, RecordStatus status) {
		Department department = new Department();
		department.setId(UUID.randomUUID());
		department.setFaculty(faculty);
		department.setCode(code);
		department.setName("Département " + code);
		department.setStatus(status);
		return department;
	}

	static Field field(Department department, String code) {
		Field field = new Field();
		field.setId(UUID.randomUUID());
		field.setDepartment(department);
		field.setCode(code);
		field.setName("Filière " + code);
		return field;
	}

	static AcademicCycle cycle(String code, RecordStatus status) {
		AcademicCycle cycle = new AcademicCycle();
		cycle.setId(UUID.randomUUID());
		cycle.setCode(code);
		cycle.setName("Cycle " + code);
		cycle.setStatus(status);
		return cycle;
	}

	static StudyLevel level(AcademicCycle cycle, String code, int position) {
		StudyLevel level = new StudyLevel();
		level.setId(UUID.randomUUID());
		level.setAcademicCycle(cycle);
		level.setCode(code);
		level.setName("Niveau " + code);
		level.setPosition(position);
		return level;
	}
}
