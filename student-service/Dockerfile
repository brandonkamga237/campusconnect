# --- build : le cache Maven survit entre les builds (BuildKit), les tests tournent ailleurs (CI) ---
FROM eclipse-temurin:17-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN --mount=type=cache,id=campus-m2,target=/root/.m2,sharing=locked \
    for i in 1 2 3 4; do ./mvnw -q -B dependency:go-offline && break; [ $i = 4 ] && exit 1; sleep 10; done
COPY src src
RUN --mount=type=cache,id=campus-m2,target=/root/.m2,sharing=locked ./mvnw -q -B package -DskipTests \
    && java -Djarmode=tools -jar target/*.jar extract --layers --destination /layers

# --- run : image JRE, couches séparées (dépendances stables), utilisateur sans droits ---
FROM eclipse-temurin:17-jre
WORKDIR /app
RUN useradd --system --uid 10001 app
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
USER app
EXPOSE 8083
HEALTHCHECK --interval=10s --timeout=3s --start-period=300s --retries=12 \
  CMD curl -fs http://localhost:8083/actuator/health || exit 1
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "student-service-0.0.1-SNAPSHOT.jar"]
