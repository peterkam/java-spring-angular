# Java Spring Angular

A monolithic Spring Boot backend with an embedded Angular 22 frontend, packaged as a single executable JAR.

Licensed under the [MIT License](LICENSE).

[![CI](https://github.com/peterkam/java-spring-angular/actions/workflows/ci.yml/badge.svg)](https://github.com/peterkam/java-spring-angular/actions/workflows/ci.yml)
[![Release](https://github.com/peterkam/java-spring-angular/actions/workflows/release.yml/badge.svg)](https://github.com/peterkam/java-spring-angular/actions/workflows/release.yml)

## Prerequisites

| Component  | Version | Notes                              |
|------------|---------|------------------------------------|
| Java       | 25      | OpenJDK or Oracle JDK              |
| Maven      | 3.9.x   | Wrapper (`./mvnw`) bundled         |
| Node.js    | 24.21.0 | Installed automatically by Maven   |
| npm        | 11.19.0 | Bundled with Node.js               |

## Build

```bash
# Full build: download Node → npm ci → ng build → copy static → compile → test → package
./mvnw -B verify
```

The **frontend-maven-plugin** installs Node 24.21.0 and npm 11.19.0, then runs `npm ci` and `ng build --configuration production`. The Angular output is copied into `target/classes/static` so the single JAR contains both backend and frontend.

## Run

```bash
# From the built JAR
java -jar target/java-spring-angular-0.1.1.jar

# Or through Maven
./mvnw spring-boot:run
```

The application starts on **port 8080**.

## Release artifact and checksum (next release)

**Planned, not published:** the next tag is `v0.1.1`. Its source `pom.xml` declares Maven version `0.1.1` (not a SNAPSHOT); `./mvnw -B verify` produces `target/java-spring-angular-0.1.1.jar`. The tag-triggered [release workflow](.github/workflows/release.yml) builds that JAR from the tagged commit, uploads it as `java-spring-angular-0.1.1.jar`, and uploads `checksum.sha256` with the JAR **basename** rather than `target/` in its manifest entry. Check that the tag's POM version and resulting asset name agree before authorizing a release. The already published `v0.1.0` assets are immutable and retain their original manifest behavior.

Once `v0.1.1` has actually been published, download **both** assets into a fresh directory and verify there (requires GitHub CLI and `shasum`):

```sh
mkdir -p release-v0.1.1
cd release-v0.1.1
# Run only after v0.1.1 exists; use a fresh, empty directory.
gh release download v0.1.1 --repo peterkam/java-spring-angular \
  --pattern 'java-spring-angular-0.1.1.jar' --pattern 'checksum.sha256'
shasum -a 256 -c checksum.sha256
# Expected: java-spring-angular-0.1.1.jar: OK
```

No `target/` directory or path rewrite is needed. A checksum validates downloaded bytes against the release's manifest, not the identity of the publisher; confirm the release tag and GitHub source before trusting it.

## Endpoints

| Path                          | Description                        | Response           |
|-------------------------------|------------------------------------|--------------------|
| `/`                           | Angular SPA (index.html)           | 200 text/html      |
| `/demo`                       | Angular deep link                  | 200 text/html      |
| `/api/v1/greetings`           | List all greetings                 | 200 application/json |
| `/api/v1/greetings?language=en` | Filter by language             | 200 application/json |
| `/api/v1/greetings/{id}`      | Greeting by ID                     | 200 application/json |
| `/api/v1/greetings/abc`       | Invalid ID (not a number)          | 400 application/problem+json |
| `/api/v1/greetings/99`        | Non-existent ID                    | 404 application/problem+json |
| `/actuator/health`            | Health check                       | 200 application/json |
| `/actuator/readiness`         | Readiness probe                    | 200 application/json |
| `/v3/api-docs`                | OpenAPI spec (JSON)                | 200 application/json |

### SPA Fallback

All GET requests that are not under `/api/`, `/actuator/`, or `/v3/`, and have no file extension, are served `index.html` (200 text/html). This supports Angular client-side routing for deep links and nested routes:

- `/nonexistent` → index.html (200)
- `/a/b` → index.html (200)
- `/missing.js` → 404 (static resource handler handles extension-bearing paths)
- `/v3/**` → 404 or Springdoc (OpenAPI endpoints), never SPA

## Security Headers

The app sets security headers on every response:
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'`
  (inline script for Beasties CSS hydration; inline style for PrimeNG runtime styles)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`

Unsupported HTTP methods (POST, PUT, DELETE, etc.) on API endpoints return
`405 Method Not Allowed` with an `Allow` header per RFC 9110.

## Dev Mode

For development, run the Angular dev server alongside the Spring Boot backend:

```bash
# Terminal 1: Start Spring Boot backend
./mvnw spring-boot:run

# Terminal 2: From the frontend directory
cd frontend
npm start
```

The Angular dev server runs on port 4200. Configure a proxy to forward API requests to the Spring Boot backend. Create `frontend/proxy.conf.json`:

```json
{
  "/api": {
    "target": "http://localhost:8080",
    "secure": false
  },
  "/actuator": {
    "target": "http://localhost:8080",
    "secure": false
  }
}
```

Then start with the proxy:

```bash
npm start -- --proxy-config proxy.conf.json
```

## Test

```bash
# All tests (backend unit + integration + frontend unit)
./mvnw -B verify

# Backend tests only
./mvnw -B test

# Frontend tests only (from the frontend directory)
cd frontend && npm test -- --watch=false
```

### Test Summary

| Test Suite                         | Count |
|------------------------------------|-------|
| `SpaForwardingTest`                | 15    |
| `GreetingControllerTest`           | 8     |
| `GreetingServiceTest`              | 13    |
| `JavaSpringAngularApplicationTests`| 1     |
| **Total (backend)**                | **38** |
| **Frontend unit tests**            | **35** |

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  Angular 22 Frontend             │
│  (frontend/src/app — zoneless, OnPush, PrimeNG) │
└────────────────────┬────────────────────────────┘
                     │ ng build → dist/browser/*
                     │ Maven copies to target/classes/static
                     ▼
┌─────────────────────────────────────────────────┐
│          Spring Boot 4.2.0 (Tomcat)              │
│                                                  │
│  /api/v1/greetings   → GreetingController        │
│  /actuator/*         → Spring Boot Actuator      │
│  /* (extensionless)  → SpaController (index.html)│
│  /* (with ext)       → StaticResourceHandler     │
│                                                  │
│  SPA fallback: extensionless non-API paths       │
│  → serve index.html for client-side routing      │
└─────────────────────────────────────────────────┘
```

## Troubleshooting

- **Bundle budget warning**: Angular reports a warning (1.24 MB raw, budget 900 kB). This is a **warning only** — the build succeeds. Justification in `docs/frontend-a11y.md`.
- **Node/npm version mismatch**: The frontend-maven-plugin installs the exact versions from `docs/versions.md` (Node 24.21.0, npm 11.19.0). Do not override these.
