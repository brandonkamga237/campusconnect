package com.groupetp1.student_service.contract;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import com.groupetp1.student_service.account.RabbitConfig;
import com.groupetp1.student_service.account.UserEvent;

/**
 * Côté consommateur : student-service sait lire chaque exemple de contracts/user-event.contract.json, et sa
 * topologie RabbitMQ correspond au transport décrit. auth-service valide ses vrais événements contre le même fichier.
 */
class UserEventContractTest {

	static final Path CONTRACT = Path.of("..", "contracts", "user-event.contract.json");
	static final JsonMapper JSON = JsonMapper.builder().build();

	JsonNode contract() throws Exception {
		return JSON.readTree(Files.readString(CONTRACT));
	}

	@Test
	void everyExampleDeserializesIntoAUserEvent() throws Exception {
		JsonNode examples = contract().get("examples");
		assertThat(examples.size()).isGreaterThanOrEqualTo(4);

		for (JsonNode example : examples) {
			UserEvent event = JSON.treeToValue(example, UserEvent.class);

			assertThat(event.eventId()).isNotNull();
			assertThat(event.type()).isEqualTo(example.get("type").asString());
			assertThat(event.occurredAt()).isNotNull();
			assertThat(event.data().userId()).isNotNull();
			assertThat(event.data().email()).isEqualTo(example.get("data").get("email").asString());
			assertThat(event.data().roles()).isNotEmpty();
		}
	}

	@Test
	void theRoleChangeExampleMakesTheAccountLeaveTheStudentList() throws Exception {
		UserEvent event = JSON.treeToValue(contract().get("examples").get("promotedToLecturer"), UserEvent.class);

		assertThat(event.isStudent()).isFalse();
	}

	@Test
	void theConsumerIsBoundToTheContractExchange() throws Exception {
		JsonNode transport = contract().get("transport");

		assertThat(RabbitConfig.EVENTS_EXCHANGE).isEqualTo(transport.get("exchange").asString());
		assertThat(transport.get("exchangeType").asString()).isEqualTo("topic");
		// la liaison user.* doit couvrir toutes les routing keys du contrat
		List<String> keys = transport.get("routingKeys").valueStream().map(JsonNode::asString).toList();
		assertThat(keys).allMatch(k -> k.matches("user\\.[^.]+"));
	}
}
