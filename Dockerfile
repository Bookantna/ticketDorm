# syntax=docker/dockerfile:1

# ---- Build: compiles the API and the React app into one runnable jar ----------
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src

# Resolve dependencies first so code changes don't re-download the world.
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN sed -i "s/\r$//" mvnw && chmod +x mvnw && ./mvnw -q -B dependency:go-offline -Dskip.frontend=true

COPY web web
COPY src src
RUN ./mvnw -q -B -DskipTests package && cp target/ticketdorm.jar /ticketdorm.jar

# ---- Run: small JRE image, non-root user ---------------------------------------
FROM eclipse-temurin:21-jre
RUN groupadd --system app && useradd --system --gid app --home /app app
WORKDIR /app
COPY --from=build /ticketdorm.jar app.jar
USER app

ENV SPRING_PROFILES_ACTIVE=prod \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
