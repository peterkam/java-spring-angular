# Versions

## Runtime & Build

| Component          | Version   | Source / Reference                                                          |
|--------------------|-----------|-----------------------------------------------------------------------------|
| Java               | 25 (LTS)  | [Oracle JDK 25 GA](https://www.oracle.com/java/technologies/javase/25-release.html), released 2025-09-16. Host has OpenJDK 25 (IBM Semeru 25.0.4.15). |
| Spring Boot        | 4.2.0     | [Spring Boot 4.2.0 Release](https://github.com/spring-projects/spring-boot/releases/tag/v4.2.0), published 2026-11-19. Latest GA as of 2026-12-16. Verified at Maven Central: `https://repo1.maven.org/maven2/org/springframework/boot/spring-boot/4.2.0/`. |
| Maven              | 3.9.x     | [Maven Wrapper](https://maven.apache.org/wrapper.html) bundled with the project. Host has Apache Maven 3.10.0.                          |
||| Node.js            | 24.21.0   | Host version (`node --version`). Angular 22 supports `^22.22.3 || ^24.15.0` per [angular.dev/reference/versions](https://angular.dev/reference/versions). Used via frontend-maven-plugin. |
||| npm                | 11.19.0   | Host version (`npm --version`), bundled with Node.js v24.21.0.                                                                             |

## Compatibility

- Spring Boot 4.2.0 requires **Java 17+** and is compatible with **Java 17 through Java 27**. Java 25 is fully supported.
  Source: [Spring Boot 4.2 System Requirements](https://docs.spring.io/spring-boot/system-requirements.html)
- Angular 22 and PrimeNG versions verified at T-001b.

## Decision Record

- **D-2** (resolved in T-001): Java 25 (LTS) selected as the build and runtime JDK. Spring Boot 4.2.0 confirmed to support it.
- Maven 3.6.3+ required (Maven wrapper uses 3.9.x).

## Angular / PrimeNG (T-001b)

| Package | Version | Evidence |
|---|---|---|
| Node.js | 24.21.0 | `node --version` |
| npm | 11.19.0 | `npm --version` |
| @angular/core | 22.3.3 | `npm view @angular/core version` |
| @angular/cli | 22.3.1 | `npm view @angular/cli version` |
| @angular/cdk | 22.3.3 | `npm view @angular/cdk version` |
| primeng | 22.1.6 | `npm view primeng version` |
| @primeuix/themes | 3.1.1 | `npm view @primeuix/themes version` |
| @primeicons/angular | 8.1.0 | `npm view @primeicons/angular version` |

PrimeNG 22.1.6 peer deps (verified compatible with Angular 22):

```json
{
  "rxjs": "^6.0.0 || ^7.8.1",
  "@angular/cdk": "^22.1.0",
  "@angular/core": "^22.1.0",
  "@angular/forms": "^22.1.0",
  "@angular/common": "^22.1.0",
  "@angular/router": "^22.1.0",
  "@angular/platform-browser": "^22.1.0"
}
```

Build output: `frontend/dist/java-spring-angular/browser/`

Verification: `npm ci && ng build` — exit 0; `ng test --watch=false` — 2/2 passed.
