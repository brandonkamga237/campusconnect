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
 * Topologie RabbitMQ côté consommateur. Une file durable liée aux routing keys user.* de l'exchange d'auth-service.
 * Un message qui échoue après les tentatives (spring.rabbitmq.listener.simple.retry) ou qui est illisible
 * part dans la file « .dlq » au lieu de bloquer les suivants ou d'être perdu.
 */
@Configuration
public class RabbitConfig {

	public static final String EVENTS_EXCHANGE = "campusconnect.events";
	public static final String QUEUE = "student-service.user-events";
	public static final String DEAD_LETTER_EXCHANGE = "campusconnect.events.dlx";
	public static final String DEAD_LETTER_QUEUE = QUEUE + ".dlq";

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
	MessageConverter jsonMessageConverter() {
		return new JacksonJsonMessageConverter();
	}
}
