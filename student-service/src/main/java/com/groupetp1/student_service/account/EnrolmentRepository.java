package com.groupetp1.student_service.account;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface EnrolmentRepository extends JpaRepository<Enrolment, UUID> {
}
