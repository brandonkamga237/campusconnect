package com.groupetp1.student_service.account;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class UserEventListener {

	private final StudentProjection projection;

	public UserEventListener(StudentProjection projection) {
		this.projection = projection;
	}

	@RabbitListener(queues = RabbitConfig.QUEUE)
	public void onUserEvent(UserEvent event) {
		projection.apply(event);
	}
}
