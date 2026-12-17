# DEP-002: Springdoc OpenAPI 3.3.0 Migration Validation

## Date
2026-12-17

## Scope
Upgrade `springdoc-openapi-starter-webmvc-ui` from 2.8.9 to 3.3.0 on Spring Boot 4.2.0.

## Supersession Notice
**This document supersedes all earlier Swagger/schema claims in this task.**
- ❌ Earlier claim: "Swagger UI works/no CSP violations" → **RETRACTED**: Swagger UI disabled by config; raw webjar loads Petstore with CSP violations; `/v3/api-docs` Explore emits `img-src` blockedURI=`data`
- ❌ Earlier claim: "Generated spec is valid subset of frozen contract" → **RETRACTED**: Generated spec has preexisting gaps (see below) identical between baseline and candidate
- ❌ Earlier claim: "No breaking changes" → **CORRECTED**: Zero NEW regressions from migration; preexisting gaps documented

## Ancestry
PR2 rebased onto merged main `aa553ff` (PR1: Antrun 3.2.0).
- PR1 HEAD: `aa553ff29e40772c3b0d41486bad07cb59aa20c8`
- PR2 HEAD (Springdoc only): `7fdc1271a71ff0b1786a6ff526c0d2bcbe2ffac4`
- Runtime-validated SHA (prior to docs note): `1216798a510e6fa590882f29ea00b9674aaa2e9a`
- Ancestry verified: PR2 includes origin/main

## Diff Inventory vs aa553ff (PR2 only)
PR2 changes vs merged main `aa553ff`:
1. `pom.xml`: one-line Springdoc version bump 2.8.9→3.3.0
2. `docs/deployment-validation-springdoc-migration.md`: this validation note

**Note:** Antrun 3.1.0→3.2.0 is inherited from PR1 merged main `aa553ff`; it is NOT a PR2 change.

## Build & Tests
- `./mvnw -B verify`: BUILD SUCCESS, 38 Java + 35 Angular tests, 0 failures
- CI run: https://github.com/peterkam/java-spring-angular/actions/runs/50146289629/job/154631691663

## QA Harness
- `./qa-harness/qa-harness.sh`: PASS
  - States: loading→rows→empty→error→retry
  - Accessibility: AX table/row roles correct
  - CSP: compliant for Angular app

## API Endpoint Verification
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

### Behavior on Both Baseline and Candidate

#### Standard UI Path
- `/swagger-ui/index.html` → **200 (Angular SPA)**: Angular 404 fallback page, NOT Swagger UI

#### Raw Webjar Path (Petstore Demo)
- `/webjars/swagger-ui/index.html` → **200 (Petstore demo)**:
  - Loads Swagger Petstore demo (not local operations)
  - **CSP violations**:
    - `connect-src` blocked: Petstore API endpoint (`https://petstore3.swagger.io`) is not allowed by `'self'` policy
    - `img-src` blocked: validator image from Petstore domain not allowed by `'self'` policy
  - Fails to load local operations

#### Local Operations via Explore (Reproducible Steps)
1. Start packaged JAR (e.g., `java -jar target/java-spring-angular-0.1.1.jar`)
2. Navigate browser to `http://localhost:8080/webjars/swagger-ui/index.html`
3. In the Swagger UI page, locate the **text input** field at the top (labeled "Try out" or "Server URL")
4. **Type `/v3/api-docs`** into the text input field and press Enter (or click the "Explore" button)
5. **Result**: All five generated operations render (GreetingController endpoints + SPA forwarding paths `/{path}`, `/{first}/{rest}`, `/`)
6. **CSP violation persists**: `img-src` blockedURI=`data` — data:image CSP events emitted on both baseline and candidate

#### Configuration Disabled Path
- `/v3/api-docs/swagger-config` → **404**: Expected when UI disabled

### Verdict
Swagger UI disabled is a **preexisting configuration choice**, NOT a migration regression. The `/v3/api-docs` JSON endpoint remains functional and renders local operations when manually entered in Explore via the reproducible steps above.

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
5. Raw webjar loads Petstore with CSP violations (`connect-src`, `img-src`)
6. `/v3/api-docs` Explore emits `img-src` blockedURI=`data`

These are scope/risk dispositions for the dependency-only migration, NOT working Swagger/full contract compliance.

## Files Modified (PR2 vs aa553ff)
- `pom.xml` — one-line Springdoc version bump 2.8.9→3.3.0
- `docs/deployment-validation-springdoc-migration.md` — this validation note

## References
- Springdoc v3.3.0 release notes: https://github.com/springdoc/springdoc-openapi/releases/tag/v3.3.0
- PR #1 (Antrun): aa553ff29e40772c3b0d41486bad07cb59aa20c8
- PR #2 (Springdoc): 7fdc1271a71ff0b1786a6ff526c0d2bcbe2ffac4
- Historical runtime validation SHA (prior to docs note): 1216798a510e6fa590882f29ea00b9674aaa2e9a — CI https://github.com/peterkam/java-spring-angular/actions/runs/50146289629/job/154631691663
- Current docs HEAD: 1fd603301d2d977987dbc41ceed40599bf972b11 — CI https://github.com/peterkam/java-spring-angular/actions/runs/50147524255/job/154636072403
