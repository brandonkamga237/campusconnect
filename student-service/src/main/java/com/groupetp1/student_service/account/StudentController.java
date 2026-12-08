package com.groupetp1.student_service.account;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.web.PageableDefault;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.persistence.criteria.Predicate;

@Tag(name = "Étudiants")
@RestController
@RequestMapping("/api/students")
public class StudentController {

	public record StudentResponse(UUID userId, String matricule, String fullName, String email, String fieldName,
			String levelCode, String academicYear, String status, boolean emailVerified, Instant registeredAt) {
		static StudentResponse of(Student s, Enrolment e) {
			return new StudentResponse(s.getUserId(), e.getMatricule(), e.getFullName(), s.getEmail(), e.getFieldName(),
					e.getLevelCode(), e.getAcademicYear(), s.getStatus(), s.isEmailVerified(), s.getRegisteredAt());
		}
	}

	private final StudentRepository students;
	private final EnrolmentRepository enrolments;

	public StudentController(StudentRepository students, EnrolmentRepository enrolments) {
		this.students = students;
		this.enrolments = enrolments;
	}

	@Operation(summary = "Étudiants inscrits (ADMIN)",
			description = "Seuls les comptes qui ont une inscription confirmée. Recherche par email, nom ou matricule.")
	@GetMapping
	@Transactional(readOnly = true)
	public Page<StudentResponse> list(@RequestParam(required = false) String status,
			@RequestParam(required = false) String q,
			@PageableDefault(size = 20, sort = "registeredAt", direction = Sort.Direction.DESC) Pageable pageable) {
		Specification<Student> spec = (root, query, cb) -> {
			var enrolled = query.subquery(UUID.class);
			var enrolment = enrolled.from(Enrolment.class);
			List<Predicate> active = new ArrayList<>(List.of(cb.isTrue(enrolment.get("active")),
					cb.equal(enrolment.get("userId"), root.get("userId"))));
			if (q != null && !q.isBlank()) {
				String like = "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%")
						.replace("_", "\\_") + "%";
				active.add(cb.or(cb.like(cb.lower(root.get("email")), like, '\\'),
						cb.like(cb.lower(enrolment.get("fullName")), like, '\\'),
						cb.like(cb.lower(enrolment.get("matricule")), like, '\\')));
			}
			enrolled.select(enrolment.get("userId")).where(active.toArray(Predicate[]::new));
			List<Predicate> predicates = new ArrayList<>(List.of(cb.exists(enrolled)));
			if (status != null && !status.isBlank()) {
				predicates.add(cb.equal(root.get("status"), status.toUpperCase(Locale.ROOT)));
			}
			return cb.and(predicates.toArray(Predicate[]::new));
		};
		Page<Student> page = students.findAll(spec, pageable);
		var byUser = enrolments.findAllById(page.map(Student::getUserId).getContent()).stream()
				.collect(Collectors.toMap(Enrolment::getUserId, Function.identity()));
		return page.map(s -> StudentResponse.of(s, byUser.get(s.getUserId())));
	}
}
