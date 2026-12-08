package com.groupetp1.student_service.account;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Applique les événements d'auth-service à la table des étudiants. La livraison est « au moins une fois » et
 * l'ordre n'est pas garanti : chaque événement porte l'état complet du compte, et un événement qui n'est pas
 * plus récent que le dernier appliqué est ignoré. Rejouer un message est donc sans effet.
 */
@Service
public class StudentProjection {

	private static final Logger log = LoggerFactory.getLogger(StudentProjection.class);

	private final StudentRepository students;

	public StudentProjection(StudentRepository students) {
		this.students = students;
	}

	/** @return true si l'événement a modifié la table. */
	@Transactional
	public boolean apply(UserEvent event) {
		var existing = students.findById(event.data().userId());
		if (existing.isPresent() && !event.occurredAt().isAfter(existing.get().getLastEventAt())) {
			log.debug("Événement {} ignoré (doublon ou plus ancien que le dernier appliqué)", event.eventId());
			return false;
		}
		if (!event.isStudent()) { // un compte qui perd le rôle STUDENT n'est plus un étudiant
			existing.ifPresent(students::delete);
			return existing.isPresent();
		}
		Student student = existing.orElseGet(() -> new Student(event.data().userId(), event.occurredAt()));
		student.apply(event);
		students.save(student);
		log.info("Étudiant {} mis à jour par {}", student.getUserId(), event.type());
		return true;
	}
}
