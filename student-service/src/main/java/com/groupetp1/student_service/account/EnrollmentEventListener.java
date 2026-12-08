package com.groupetp1.student_service.account;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tient à jour qui est étudiant. Un événement déjà appliqué ou plus ancien est ignoré, et seule l'annulation de
 * l'inscription en cours retire le statut (retirer un dossier de réinscription ne change rien).
 */
@Component
public class EnrollmentEventListener {

	private final EnrolmentRepository enrolments;

	public EnrollmentEventListener(EnrolmentRepository enrolments) {
		this.enrolments = enrolments;
	}

	@Transactional
	@RabbitListener(queues = RabbitConfig.ENROLLMENT_QUEUE)
	public void onEnrollmentEvent(EnrollmentEvent event) {
		var existing = enrolments.findById(event.data().studentId());
		if (existing.isPresent() && !event.occurredAt().isAfter(existing.get().getLastEventAt())) {
			return;
		}
		if ("enrollment.confirmed".equals(event.type())) {
			Enrolment enrolment = existing.orElseGet(() -> new Enrolment(event.data().studentId()));
			enrolment.confirm(event);
			enrolments.save(enrolment);
		}
		else {
			existing.filter(e -> e.getEnrollmentId().equals(event.data().enrollmentId())).ifPresent(e -> {
				e.cancel(event.occurredAt());
				enrolments.save(e);
			});
		}
	}
}
