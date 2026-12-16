# Versions

## Runtime & Build

| Component          | Version   | Source / Reference                                                          |
|--------------------|-----------|-----------------------------------------------------------------------------|
| Java               | 25 (LTS)  | [Oracle JDK 25 GA](https://www.oracle.com/java/technologies/javase/25-release.html), released 2025-09-16. Host has OpenJDK 25 (IBM Semeru 25.0.4.15). |
| Spring Boot        | 4.2.0     | [Spring Boot 4.2.0 Release](https://github.com/spring-projects/spring-boot/releases/tag/v4.2.0), published 2026-11-19. Latest GA as of 2026-12-16. |
| Maven              | 3.9.x     | [Maven Wrapper](https://maven.apache.org/wrapper.html) bundled with the project. Host has Apache Maven 3.10.0.                          |
| Node.js            | 22.21.0   | [Node.js v22.21.0](https://nodejs.org/en/download/releases), used via frontend-maven-plugin.                                       |
| npm                | 10.9.2    | Bundled with Node.js v22.21.0.                                                                             |

## Compatibility

- Spring Boot 4.2.0 requires **Java 17+** and is compatible with **Java 17 through Java 27**. Java 25 is fully supported.
  Source: [Spring Boot 4.2 System Requirements](https://docs.spring.io/spring-boot/system-requirements.html)
- Angular 22 and PrimeNG versions verified at T-001b.

## Decision Record

- **D-2** (resolved in T-001): Java 25 (LTS) selected as the build and runtime JDK. Spring Boot 4.2.0 confirmed to support it.
- Maven 3.6.3+ required (Maven wrapper uses 3.9.x).
