# --- build ---
FROM eclipse-temurin:17-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN --mount=type=cache,id=campus-m2,target=/root/.m2,sharing=locked \
    for i in 1 2 3 4; do ./mvnw -q -B dependency:go-offline && break; [ $i = 4 ] && exit 1; sleep 10; done
COPY src src
RUN --mount=type=cache,id=campus-m2,target=/root/.m2,sharing=locked ./mvnw -q -B package -DskipTests && cp target/*.jar app.jar

# --- run ---
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /src/app.jar app.jar
EXPOSE 8761
ENTRYPOINT ["java", "-jar", "app.jar"]
