# DEP-002: Springdoc OpenAPI 3.3.0 Migration Validation

## Date
2026-12-17

## Scope
Upgrade `springdoc-openapi-starter-webmvc-ui` from 2.8.9 to 3.3.0 on Spring Boot 4.2.0.

## Ancestry
PR2 rebased onto merged main `aa553ff` (PR1: Antrun 3.2.0).
- PR1 HEAD: `aa553ff29e40772c3b0d41486bad07cb59aa20c8`
- PR2 HEAD: `7fdc1271a71ff0b1786a6ff526c0d2bcbe2ffac4`
- Ancestry verified: PR2 includes origin/main

## Changes
- `pom.xml`: Antrun 3.1.0→3.2.0 (PR1) + Springdoc 2.8.9→3.3.0 (PR2) — 2 lines total
- No unrelated changes

## Build & Tests
- `./mvnw -B verify`: BUILD SUCCESS, 38 Java + 35 Angular tests, 0 failures
- CI run: https://github.com/peterkam/java-spring-angular/actions/runs/50143285094

## QA Harness
- `./qa-harness/qa-harness.sh`: PASS
  - States: loading→rows→empty→error→retry
  - Accessibility: AX table/row roles correct
  - CSP: compliant for Angular app

## API Endpoint Verification (HEAD 7fdc127)
| Endpoint | Status | Notes |
|----------|--------|-------|
| `/actuator/health` | 200 | UP |
| `/v3/api-docs` | 200 | JSON OpenAPI spec |
| `/api/v1/greetings` | 200 | 5 items |
| `/api/v1/greetings/99` | 404 | ProblemDetail JSON |
| `/api/v1/greetings/abc` | 400 | ProblemDetail JSON |
| `/api/v1/greetings?language=en` | 200 | 1 item |
| `/api/v1/greetings?language=zz` | 200 | [] |

## Swagger UI (Preexisting Configuration, NOT Migration Regression)

### Configuration
`src/main/resources/application.properties:12`:
```
springdoc.swagger-ui.enabled=false
```
This is **intentionally disabled** on both baseline (2.8.9) and candidate (3.3.0).

### Behavior
| Path | Result | Notes |
|------|--------|-------|
| `/swagger-ui/index.html` | 200 (Angular SPA) | Angular 404 fallback, NOT Swagger UI |
| `/webjars/swagger-ui/index.html` | 200 (Petstore) | Loads Petstore demo, emits CSP violations (`connect-src` to petstore, `img-src` to validator) |
| `/v3/api-docs` | 200 (JSON) | Renders local operations when manually entered in Explore |
| `/v3/api-docs/swagger-config` | 404 | Expected when UI disabled |

### Verdict
Swagger UI disabled is a **preexisting configuration choice**, NOT a migration regression. The `/v3/api-docs` JSON endpoint remains functional and renders local operations.

## Schema Comparison: Baseline (2.8.9) vs Candidate (3.3.0)

### Parity Check
```bash
diff -u <(jq -S 'del(.servers)' baseline.json) <(jq -S 'del(.servers)' candidate.json)
```
**Result: IDENTICAL** (excluding servers URL). Zero new schema regressions from migration.

### Preexisting Gaps (NOT Migration Regressions)
These gaps exist in BOTH baseline and candidate:

1. **Greeting schema missing `required` fields**
   - Contract (`docs/api/openapi.yaml` lines 108–112): `required: [id, message, language, createdAt]`
   - Generated spec: no `required` array
   - Fields present but not marked required

2. **Missing error responses**
   - No 500 response documented
   - No 400/404 error responses documented
   - No ProblemDetail schema referenced

3. **Content-type uses `*/*`**
   - Generated spec: `content: { '*/*': { schema: {...} } }`
   - Contract uses `application/json`

4. **Additional SPA operations**
   - Generated spec includes `/`, `/{path}`, `/{first}/{rest}` (Angular SPA fallback paths)
   - Not in frozen contract

### Verdict
All schema gaps are **preexisting documentation gaps** that predate this PR. The Springdoc 2.8.9→3.3.0 migration introduces **zero new regressions**.

## Security & Configuration
- No CSP changes made
- No Swagger UI enabled
- No frozen contract modified
- No version downgrades

## Accepted Limitations
The following preexisting limitations are accepted as-is for this PR:
1. Swagger UI disabled via `application.properties:12`
2. Generated OpenAPI spec lacks `required` fields, error responses, and ProblemDetail schema
3. SPA forwarding operations (`/`, `/{path}`, `/{first}/{rest}`) in generated spec
4. Content-type uses `*/*` instead of `application/json`

These are scope/risk dispositions for the dependency-only migration, NOT working Swagger/full contract compliance.

## Files Modified
- `pom.xml` — version bumps only

## References
- Springdoc v3.3.0 release notes: https://github.com/springdoc/springdoc-openapi/releases/tag/v3.3.0
- PR #1 (Antrun): aa553ff29e40772c3b0d41486bad07cb59aa20c8
- PR #2 (Springdoc): 7fdc1271a71ff0b1786a6ff526c0d2bcbe2ffac4
