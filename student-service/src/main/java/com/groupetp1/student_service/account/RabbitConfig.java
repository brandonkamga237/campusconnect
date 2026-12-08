package com.groupetp1.student_service.account;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Topologie RabbitMQ côté consommateur : une file durable pour les comptes (user.*) et une pour les inscriptions.
 * Un message qui échoue après les tentatives (spring.rabbitmq.listener.simple.retry) ou qui est illisible
 * part dans la file « .dlq » au lieu de bloquer les suivants ou d'être perdu.
 */
@Configuration
public class RabbitConfig {

	public static final String EVENTS_EXCHANGE = "campusconnect.events";
	public static final String QUEUE = "student-service.user-events";
	public static final String DEAD_LETTER_EXCHANGE = "campusconnect.events.dlx";
	public static final String DEAD_LETTER_QUEUE = QUEUE + ".dlq";
	public static final String ENROLLMENT_QUEUE = "student-service.enrollment-events";
	public static final String ENROLLMENT_DEAD_LETTER_QUEUE = ENROLLMENT_QUEUE + ".dlq";

	@Bean
	TopicExchange eventsExchange() {
		return new TopicExchange(EVENTS_EXCHANGE, true, false);
	}

	@Bean
	DirectExchange deadLetterExchange() {
		return new DirectExchange(DEAD_LETTER_EXCHANGE, true, false);
	}

	@Bean
	Queue userEventsQueue() {
		return QueueBuilder.durable(QUEUE)
				.deadLetterExchange(DEAD_LETTER_EXCHANGE)
				.deadLetterRoutingKey(DEAD_LETTER_QUEUE)
				.build();
	}

	@Bean
	Queue userEventsDeadLetterQueue() {
		return QueueBuilder.durable(DEAD_LETTER_QUEUE).build();
	}

	@Bean
	Binding userEventsBinding(Queue userEventsQueue, TopicExchange eventsExchange) {
		return BindingBuilder.bind(userEventsQueue).to(eventsExchange).with("user.*");
	}

	@Bean
	Binding deadLetterBinding(Queue userEventsDeadLetterQueue, DirectExchange deadLetterExchange) {
		return BindingBuilder.bind(userEventsDeadLetterQueue).to(deadLetterExchange).with(DEAD_LETTER_QUEUE);
	}

	@Bean
	Queue enrollmentEventsQueue() {
		return QueueBuilder.durable(ENROLLMENT_QUEUE)
				.deadLetterExchange(DEAD_LETTER_EXCHANGE)
				.deadLetterRoutingKey(ENROLLMENT_DEAD_LETTER_QUEUE)
				.build();
	}

	@Bean
	Queue enrollmentEventsDeadLetterQueue() {
		return QueueBuilder.durable(ENROLLMENT_DEAD_LETTER_QUEUE).build();
	}

	@Bean
	Binding enrollmentConfirmedBinding(Queue enrollmentEventsQueue, TopicExchange eventsExchange) {
		return BindingBuilder.bind(enrollmentEventsQueue).to(eventsExchange).with("enrollment.confirmed");
	}

	@Bean
	Binding enrollmentCancelledBinding(Queue enrollmentEventsQueue, TopicExchange eventsExchange) {
		return BindingBuilder.bind(enrollmentEventsQueue).to(eventsExchange).with("enrollment.cancelled");
	}

	@Bean
	Binding enrollmentDeadLetterBinding(Queue enrollmentEventsDeadLetterQueue, DirectExchange deadLetterExchange) {
		return BindingBuilder.bind(enrollmentEventsDeadLetterQueue).to(deadLetterExchange)
				.with(ENROLLMENT_DEAD_LETTER_QUEUE);
	}

	@Bean
	MessageConverter jsonMessageConverter() {
		return new JacksonJsonMessageConverter();
	}
}
