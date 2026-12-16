# T-007 Independent Code Review

- **Reviewed repository:** `/Users/peterkam/agent-coding/apps/java-spring-angular`
- **Reviewed revision:** `8cf66b9` plus current clean worktree state
- **Review scope:** SDD §§5, 7, 9, 12, 17; backend, SPA fallback, frontend/PrimeNG, a11y, build integration, tests, and public-repository hygiene
- **Release-readiness verdict:** **NOT READY**. One Blocker and three High findings are unresolved. Remediation cards `t_e36dbc9b` and `t_b10fa98b` have been filed and linked as parents of this review card; T-007 must re-review the fixes before completion.

## Findings

### Blocker — packaged JAR serves the placeholder, not Angular

- **Location:** `pom.xml:123-142`; `src/main/resources/static/index.html:1-11`; Maven default `process-resources` phase (configuration order)
- **Failure mode:** `./mvnw -B verify` creates a JAR with Angular JS/CSS, but Maven subsequently overwrites the copied Angular `index.html` with the committed 324-byte placeholder. Every `/`, `/demo`, and fallback request therefore renders “SPA placeholder – the Angular build replaces this file” instead of the Angular application. R-3, R-4, R-5, and the single-JAR acceptance criterion do not work in the executable artifact.
- **Executed evidence:** Built-jar browser navigation to `/demo` displayed only the placeholder and had zero stylesheets/scripts; `curl` returned the placeholder with `Content-Length: 324`. `frontend/dist/java-spring-angular/browser/index.html` contained `<app-root>` and the hashed module script, while `target/classes/static/index.html` and the JAR entry did not.
- **Recommended fix:** Remove the placeholder from `src/main/resources/static`, or move the Angular copy to run after resource copying / configure frontend output as the static resource source. Add an integration assertion against the packaged JAR that the served index contains `<app-root>`, references an Angular bundle, and never contains the placeholder text. Also run a real browser against the built JAR.
- **Owner card:** `t_e36dbc9b`

### High — `verify` does not run frontend tests

- **Location:** `pom.xml:85-120`; `README.md:17-21,92-103`
- **Failure mode:** The frontend Maven executions run only `npm ci` and `ng build`. A broken Angular unit test still allows `./mvnw -B verify` to succeed, contrary to R-6 (“runs all tests”) and the README claim that verify runs frontend unit tests. The independent reviewer had to execute `npm test` separately.
- **Recommended fix:** Add `npm test -- --watch=false` as a frontend-maven-plugin execution in a phase included by `verify`; ensure a failing test exits Maven non-zero. Update the README test summary to report both backend and frontend counts accurately.
- **Owner card:** `t_e36dbc9b`

### High — CSP is incompatible with production Angular/PrimeNG output

- **Location:** `src/main/java/com/example/javaspringangular/config/SecurityConfig.java:24-35`; generated `frontend/dist/java-spring-angular/browser/index.html:9-12`
- **Failure mode:** The response CSP is only `default-src 'self'`. The production index contains an inline script used to switch the hashed stylesheet from `media="print"`, and PrimeNG's runtime Aura theme injects style content. The policy blocks those inline style/script operations, so the real SPA will at best be unstyled and may malfunction even after the Blocker above is fixed. The current built-jar browser test cannot expose this yet because it serves the placeholder.
- **Recommended fix:** Prefer eliminating the generated inline script and using a nonce/hash-compatible policy. Permit only the narrowly required style mechanism, not an unrestricted inline script policy. Add a browser-level test that fails on CSP console violations and verifies the PrimeNG UI is styled/rendered. Retain the required `X-Content-Type-Options` and `Referrer-Policy` headers.
- **Owner card:** `t_e36dbc9b`

### High — asynchronous language filter options never populate

- **Location:** `frontend/src/app/pages/demo-page/demo-page.ts:26-36,43-55`; `frontend/src/app/pages/demo-page/demo-page.html:6-17`
- **Failure mode:** `filterOptions` is a `computed()` whose only source is the plain `languages` array. It has no signal dependency, so its initial render can be cached permanently as only “All languages.” The existing test misses this because its mock observable emits synchronously in `ngOnInit`, before the first options render.
- **Executed evidence:** Against the real backend through `ng serve`, the table rendered all five API rows, but opening the PrimeNG select exposed only one option: “All languages.”
- **Recommended fix:** Make the option catalogue reactive (for example a signal set from unfiltered data, or a template-derived getter) and preserve the full catalogue while a filtered response is shown. Add an asynchronous Subject-based component test in which data arrives after the initial render.
- **Owner card:** `t_b10fa98b`

### Medium — unsupported methods become 500 responses

- **Location:** `src/main/java/com/example/javaspringangular/exception/GlobalExceptionHandler.java:57-77`
- **Failure mode:** The catch-all `Exception` handler absorbs Spring MVC client errors. Executed `POST /api/v1/greetings` and `PUT /api/v1/greetings/1` requests returned 500 Problem Details instead of 405 Method Not Allowed; an `Allow` header was absent. Unexpected exceptions are also silently swallowed without server-side logging.
- **Recommended fix:** Extend/compose `ResponseEntityExceptionHandler` behavior or explicitly preserve `HttpRequestMethodNotSupportedException`, content-negotiation, malformed-request, and other framework 4xx statuses. Log unexpected 500 exceptions server-side, while keeping the response generic. Add 405 and `Allow` assertions.
- **Owner card:** `t_e36dbc9b`

### Medium — `/v3/**` is not excluded from SPA fallback

- **Location:** `src/main/java/com/example/javaspringangular/config/SpaController.java:61-84`; `README.md:52`
- **Failure mode:** The controller documentation and README say `/v3/` is excluded, but the implementation excludes only `/api/` and `/actuator/`. Executed `GET /v3/nope` returned 200 HTML instead of a 404 Problem Detail.
- **Recommended fix:** Exclude the documented `/v3/` namespace and add an integration assertion that an unknown OpenAPI path is 404 `application/problem+json`.
- **Owner card:** `t_e36dbc9b`

### Medium — visible filter label is not associated with the PrimeNG combobox

- **Location:** `frontend/src/app/pages/demo-page/demo-page.html:6-17`
- **Failure mode:** `id` and `aria-label` are on the `p-select` host, while PrimeNG renders the interactive `[role=combobox]` as a child. Real-browser inspection found the child had `aria-label="All languages"`, no `aria-labelledby`, and no association with “Filter by language.” Screen-reader users receive the current value rather than the control's purpose.
- **Recommended fix:** Use PrimeNG's supported `inputId` / labeling API for the internal control, or otherwise associate the visible label with it. Add a semantic DOM/AX assertion and a keyboard interaction test.
- **Owner card:** `t_b10fa98b`

### Medium — filter and retry requests can race

- **Location:** `frontend/src/app/pages/demo-page/demo-page.ts:47-67`
- **Failure mode:** Every filter/retry call starts an unmanaged subscription. If an earlier slow response completes after a later selection, it can overwrite the new rows, error state, or loading state.
- **Recommended fix:** Cancel/switch prior requests (for example with `switchMap`) and clear obsolete state. Add a latest-request-wins test using controllable observables.
- **Owner card:** `t_b10fa98b`

### Medium — public repository declares MIT but contains no license text

- **Location:** `docs/api/openapi.yaml:11-13`; no root `LICENSE`/`COPYING` tracked
- **Failure mode:** The OpenAPI document identifies the project as MIT, but the repository has no tracked license file granting that license. This is a hygiene/legal ambiguity for an intended public repository.
- **Recommended fix:** Add the intended `LICENSE` at repository root and ensure README/package metadata match it; verify third-party notices/bundle extraction are acceptable for the chosen release process.

### Low — no routed-content landmark

- **Location:** `frontend/src/app/components/layout-shell/layout-shell.html:7-9`
- **Failure mode:** Routed page content is wrapped only in a `<div>`, so the application lacks a `main` landmark even though it has a navigation component and headings.
- **Recommended fix:** Use `<main id="main-content">`; optionally add a skip link to it.
- **Owner card:** `t_b10fa98b`

## Verification performed

### Executed checks

1. `./mvnw -B verify`
   - Exit: **0**; `BUILD SUCCESS`; 29 backend tests, 0 failures/errors.
   - Output: frontend `npm ci` and production `ng build` ran; backend tests ran.
   - Important limitation: the log contained **no frontend test suite execution**.
   - Build emitted the accepted-but-existing warning: initial bundle 1.24 MB exceeded the 900 kB warning budget by 338.51 kB.

2. `npm test -- --watch=false` (in `frontend/`)
   - Exit: **0**; 4 files, 21 tests passed, 0 failed.
   - This was executed separately because Maven does not run it.

3. `java -jar target/java-spring-angular-0.0.1-SNAPSHOT.jar`, then real browser and `curl`
   - `/demo` browser result: placeholder heading/text, 0 stylesheet nodes, 0 inline style nodes.
   - `curl /demo`: 200 `text/html`, content length 324, placeholder body.
   - `jar tf`: hashed `main-*.js` and `styles-*.css` were present, but packaged `index.html` was the placeholder.
   - `/api/v1/greetings`, filtered API, known/missing IDs, health, and security headers were also exercised. Normal GET behavior succeeded in a fresh package run.
   - `GET /v3/nope` returned 200 HTML instead of 404.
   - `POST /api/v1/greetings` and `PUT /api/v1/greetings/1` returned 500 instead of 405.
   - `GET /api/v1/greetings/abc` correctly returned 400 Problem Detail.
   - `GET /missing.js` correctly returned 404 Problem Detail.

4. Real Angular browser check through `ng serve` plus backend
   - Demo table rendered 5 rows from the real API.
   - Opening language select produced only `All languages`, despite available languages in the returned data.
   - Interactive combobox accessible name was `All languages`; it had no visible-purpose label association.

5. Public-repository hygiene checks
   - `git ls-files | wc -l`: 64 tracked files.
   - `git grep` for `/Users/`, `/home/...`, and Windows local user paths: no matches.
   - `git grep` for secret-like assignments, private-key headers, AWS/GitHub token patterns: no matches.
   - Tracked build/output/credential/OS artifacts: no matches for `.env`, `.DS_Store`, `node_modules`, `target`, `dist`, logs, PEM/key files.
   - `npm audit --omit=dev --audit-level=high` (in `frontend/`): exit 0, 0 vulnerabilities.
   - `.gitignore` covers node/Maven/build output, common IDE files, `.DS_Store`, `.env` variants, and logs.
   - No workflow/Dependabot files were present yet; these are owned by T-008 and were not verified by this review.
   - No `LICENSE` is tracked (finding above).

### Static-only checks

- Backend controller/service/DTO shape was reviewed against the frozen OpenAPI contract: list, item, optional exact case-insensitive language filter, ISO-8601 `Instant`, 404/400 Problem Details, and seed counts match.
- CSP incompatibility was reviewed statically from the configured policy and generated Angular index; a full packaged Angular browser/CSP check was impossible until the packaging Blocker is fixed.
- PrimeNG components, standalone routing, typed HTTP models, PrimeNG table/state markup, and tests were inspected statically in addition to the executed frontend/browser checks.
- No GitHub Actions, release workflow, or published artifact was reviewed; those are T-008 scope.

## Residual risk after fixes

Even after the listed blockers are resolved, browser/keyboard, CSP, and packaged-JAR checks must be rerun on the exact fixed commit. T-006 remains responsible for full QA E2E coverage, and T-008 remains responsible for GitHub Actions, public-repository configuration, and release publication.
