package com.groupetp1.student_service.account;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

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

	public record StudentResponse(UUID userId, String email, String status, boolean emailVerified,
			Instant registeredAt) {
		static StudentResponse of(Student s) {
			return new StudentResponse(s.getUserId(), s.getEmail(), s.getStatus(), s.isEmailVerified(),
					s.getRegisteredAt());
		}
	}

	private final StudentRepository students;

	public StudentController(StudentRepository students) {
		this.students = students;
	}

	@Operation(summary = "Étudiants inscrits (ADMIN)",
			description = "Alimenté de façon asynchrone par les événements user.* d'auth-service via RabbitMQ.")
	@GetMapping
	@Transactional(readOnly = true)
	public Page<StudentResponse> list(@RequestParam(required = false) String status,
			@RequestParam(required = false) String q,
			@PageableDefault(size = 20, sort = "registeredAt", direction = Sort.Direction.DESC) Pageable pageable) {
		Specification<Student> spec = (root, query, cb) -> {
			List<Predicate> predicates = new ArrayList<>();
			if (status != null && !status.isBlank()) {
				predicates.add(cb.equal(root.get("status"), status.toUpperCase(Locale.ROOT)));
			}
			if (q != null && !q.isBlank()) {
				String like = "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%")
						.replace("_", "\\_") + "%";
				predicates.add(cb.like(cb.lower(root.get("email")), like, '\\'));
			}
			return cb.and(predicates.toArray(Predicate[]::new));
		};
		return students.findAll(spec, pageable).map(StudentResponse::of);
	}
}
