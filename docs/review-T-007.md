# T-007 Independent Code Review

- **Reviewed repository:** project root (this repository)
- **Initial revision:** `8cf66b9`; re-review at `6b6708af763b0b524030b2b555a539c6e3aefd09` (see addendum below)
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
   - `git grep` for personal machine home directories: no matches at the initial revision (later QA documentation added one; see re-review).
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

## Re-review at `6b6708af763b0b524030b2b555a539c6e3aefd09` (2026-12-16)

**Verdict: NOT READY for public release/push.** The original packaging Blocker and three functionality High findings are resolved, but **one new/unresolved High** (unrestricted inline scripts in the CSP) remains. Card `t_6764590b` is assigned to backend-developer and is a prerequisite for the final T-007 verdict. The MIT license file and personal local paths must also be resolved before first public push. This addendum supersedes the initial verdict/count above; original findings remain for audit history.

### Confirmed resolved from first review

- **Blocker, placeholder index:** Removed `src/main/resources/static/index.html`; `pom.xml:145-155` copies production Angular output in `process-resources` after default resource copying. Executed `jar tf target/java-spring-angular-0.0.1-SNAPSHOT.jar` found `BOOT-INF/classes/static/index.html`, `styles-4RUGOMD3.css`, and `main-LTO7I332.js`; `unzip -p ... BOOT-INF/classes/static/index.html` showed `<app-root>` and the module script, not the placeholder. `SpaForwardingTest.java:120-128` guards the app root. **Resolved (packaging checked; fresh packaged-JAR browser smoke still needed).**
- **High, frontend tests omitted:** `pom.xml:120-130` binds `npm test -- --watch=false` to Maven `test`. My executed `./mvnw -B verify` exited 0 with 37 backend tests (0 failures/errors), Vitest 4 files/29 tests passed, `BUILD SUCCESS` (16.385 s). **Resolved.**
- **High, language catalogue:** `demo-page.ts:39-46,67-78` now uses a signal read by `computed()` and retains languages during filtered loads. `demo-page.spec.ts:209-283` covers delayed Subject response and filter persistence. **Resolved by source + executed component tests; actual keyboard-select browser interaction is QA scope.**
- **Medium, filter/request race:** `demo-page.ts:62-88` uses `switchMap` and `takeUntilDestroyed`, with `catchError`; `demo-page.spec.ts:315-360` exercises a slow Subject superseded by a faster request. **Resolved.**
- **Medium, select label association:** `demo-page.html:6-18` sets `inputId` and `aria-labelledby`; `demo-page.spec.ts:363-388` checks host attributes. **Code corrected; rendered internal combobox accessible name remains a browser/AX check, not proved by the host-only test.**
- **Medium, 405:** `GlobalExceptionHandler.java:71-85` handles unsupported methods and returns `Allow`; `SpaForwardingTest.java:144-166` asserts POST/PUT 405. **Resolved by code + executed MockMvc tests.**
- **Medium, `/v3/**`:** `SpaController.java:84-87` excludes that namespace, and `SpaForwardingTest.java:100-116` verifies unknown paths 404 and docs 200. **Resolved by executed MockMvc tests.**
- **Low, landmark:** `layout-shell.html` now wraps router content in `<main>`. **Resolved statically.**

### Unresolved findings and publication gates

1. **High — unrestricted inline-script CSP defeats the intended self-only script boundary.** `src/main/java/com/example/javaspringangular/config/SecurityConfig.java:35-36` adds `script-src 'self' 'unsafe-inline'`. The *only* generated inline script needed is the Beasties CSS loader in `frontend/dist/java-spring-angular/browser/index.html:12`; this broad permission allows any injected inline script to run on every route instead of constraining scripts to self-hosted bundles, violating SDD §9's CSP allowing self. `SpaForwardingTest.java:133-142` merely checks that `script-src` exists, not that it is narrow. **Fix direction:** disable the generated critical-CSS hydration snippet (then allow only `script-src 'self'`), or build a precise hash/nonce policy for the generated script. Retain the minimum PrimeNG style allowance needed and verify the actual JAR in a browser with no CSP errors/unstyled UI. **Owner:** `t_6764590b` (backend-developer, coordinate build config with frontend-developer). **Static finding; policy and generated index inspected, browser CSP not independently executed.**
2. **Medium — no project license text before public publication.** `docs/api/openapi.yaml:11-13` declares MIT, but `git ls-files '*LICENSE*' '*COPYING*'` produced no entries. A public repo without a grant cannot be assumed MIT. **Fix direction:** obtain/confirm the intended license from the owner, add the correct root `LICENSE` and align package/README metadata; T-008 has been notified. **Static + executed tracked-files check; publication gate.**
3. **Medium — personal machine path in public docs.** `docs/qa-report.md:31,35` contains a literal local user path in its assertion and command. The first-pass review report did too; it has been changed here to repo-relative language. **Fix direction:** replace QA's command with a portable repo-root assertion and report relative paths. QA owner notified on `t_63323991`. **Executed tracked-content scan.**
4. **Low — test precision/operational logging.** `demo-page.spec.ts:410-429` dispatches keyboard events on the host without asserting an option was selected; `GlobalExceptionHandler.java:87-96` returns a safe 500 but does not log the exception server-side. Add a real browser keyboard path (QA) and log unexpected failures without exposing traces. These are suggestions, not independent release blockers if QA covers the interaction.

### Executed exact-revision evidence and limitations

- `git rev-parse HEAD` → `6b6708af763b0b524030b2b555a539c6e3aefd09`; initial `git status --short` empty. The CI/Dependabot files are **tracked** at this revision (`git ls-files .github/...`), not untracked. CI/release external runs are T-008, not verified here.
- `./mvnw -B verify` → exit **0**, 37 Java tests with 0 failures/errors/skips, 4 Vitest files and 29 tests passed, packaged JAR, `BUILD SUCCESS`; production Angular build warned 1.24 MB vs 900 kB warning budget and `npm ci` reported 0 vulnerabilities. This command ran after a first `clean verify` collision with QA's simultaneous build; that first process was terminated and an overlapping attempt failed installing Node from the shared `target/node/node/tmp`. Neither failed overlapping attempt is a product regression.
- `jar tf target/java-spring-angular-0.0.1-SNAPSHOT.jar` and `unzip -p ... BOOT-INF/classes/static/index.html` → Angular index with `<app-root>` and `main-LTO7I332.js` packaged; generated index includes one inline Beasties script (above). Check reflects the rebuilt artifact, not a browser assertion.
- `git grep -n -E '<macOS/Linux/Windows local-home path patterns>'` identified `docs/qa-report.md:31,35` and the initial review report; `git grep` for PEM private-key headers, common GitHub/AWS token shapes found no matches; `git ls-files` for `.env`, `.DS_Store`, node_modules, target, dist, logs, PEM/key files found none. Pattern checks cannot prove absence of all secrets; review newly staged files before push. `.gitignore:7-10,41-62` covers node/Maven outputs, `.env`, and logs.
- Concurrent curl against QA's running JAR was **invalid evidence**: the JAR was being overwritten by our Maven build; it transiently returned 500 for `/`, `/demo`, and `/v3/api-docs` although GET API requests returned expected statuses. QA was notified to restart its process after the rebuild. Do not interpret that transient run as a reproducible application defect. Fresh JAR browser/endpoint verification remains outstanding.

**Final review must be repeated at the new fix commit:** rerun `./mvnw -B verify`, check packaged SPA and HTTP headers, inspect a browser's CSP console and PrimeNG controls, and repeat tracked-file hygiene including license. No final release approval is implied by passing unit tests alone.

## Final code re-review at `78345646d4e92b29118b642bc516b462cafa3d75` (2026-12-16)

**Code review verdict: no unresolved Blocker or High.** The CSP High in the preceding addendum is **resolved** by `SecurityConfig.java:36-37` (`script-src 'self'`) and `frontend/angular.json:38-45` (`inlineCritical: false`); the packaged index now has an external module script and stylesheet only. The original packaging, Maven frontend-test, asynchronous catalogue, 405, SPA namespace, and request-race findings remain resolved. **Public release/push: NOT READY** until the project owner confirms and adds the license text (Medium publication gate, `docs/api/openapi.yaml:11-13`; root `LICENSE` still absent), T-008 publishes/verifies CI and release, and QA's partial R-4/R-5 browser coverage is addressed or explicitly accepted. The personal home path in `docs/qa-report.md` was removed by QA and is resolved. Earlier verdicts above are historical and superseded here.

### New residual finding (separate from blocking findings)

- **Medium — rendered PrimeNG combobox still lacks its purpose as an accessible name.** `frontend/src/app/pages/demo-page/demo-page.html:6-18`: `aria-labelledby="language-label"` and `aria-label="Filter greetings by language"` apply to the `p-select` host, not the inner interactive span. In the packaged-JAR browser, `[role=combobox]#language-filter` had `aria-label="All languages"`, no `aria-labelledby`; Chromium's Accessibility tree named it **All languages**. A native `<label for="language-filter">` cannot label this span. The earlier host-attribute component test did not catch this. **Fix:** bind the installed PrimeNG `ariaLabelledBy`/`ariaLabel` inputs (not raw kebab-case host attributes), and assert the rendered interactive control's accessible name and keyboard selection. Follow-up owner card `t_fafb4840` (frontend-developer), linked before T-009 closeout. Options themselves did populate after overlay render: `All languages`, `de`, `en`, `es`, `fr`, `it`.
- **Low suggestions remain:** unexpected 500 server logging (`GlobalExceptionHandler.java:87-96`) and 1.24 MB initial bundle versus 900 kB warning budget. Neither is represented as a passing check or release Blocker.

### Independently executed at exact HEAD

- `git rev-parse HEAD; git status --short` → `78345646d4e92b29118b642bc516b462cafa3d75`; clean before review. `git show 7834564` confirms the three-file CSP/build/test change.
- `./mvnw -B verify` → exit 0, `BUILD SUCCESS` (25.999 s); **38 Java tests** (0 failures/errors/skips), **4 Vitest files / 29 tests** passed. `npm ci` reported 0 vulnerabilities; initial chunk 1.24 MB and warning over 900 kB budget by 338.75 kB. Test `SpaForwardingTest.java:146-160` checks the self-only script directive; it does not itself test browser CSP behavior.
- `jar tf target/java-spring-angular-0.0.1-SNAPSHOT.jar` → `BOOT-INF/classes/static/index.html`, `styles-4RUGOMD3.css`, `main-LTO7I332.js`. `unzip -p ... BOOT-INF/classes/static/index.html` → `<app-root>`, external `<link rel="stylesheet" ...>` and `<script src="main-LTO7I332.js" type="module">`; **zero inline scripts** and no placeholder.
- Fresh isolated `java -jar target/java-spring-angular-0.0.1-SNAPSHOT.jar --server.port=18087`, followed by `curl`: `/` and `/demo` → 200 text/html, `/api/v1/greetings` → 200 application/json, `/api/v1/nope` and `/v3/nope` → 404 application/problem+json, `/missing.js` → 404 application/problem+json. `curl -sSI /demo` returned `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- Real Chromium navigation to the packaged `/demo`: five greeting table rows, 21 loaded stylesheets, six language options after overlay settles. A document-start `securitypolicyviolation` and `error` listener followed by page reload recorded **0 CSP violations / 0 window errors** on this route. This is a browser smoke test, not exhaustive keyboard/visual/E2E validation.
- Public hygiene: `git ls-files '*LICENSE*' '*COPYING*'` → empty; `git grep -n -I -E` for local home paths outside this historical review report → no matches; `git grep` for PEM private-key headers, common GitHub/AWS token shapes, and secret-like assignments → no matches; `git ls-files` filtered for tracked `.env`, `.DS_Store`, node_modules, target, dist, logs, PEM/key → no matches. `.github/workflows/ci.yml`, `release.yml`, and `.github/dependabot.yml` are tracked. Pattern checks cannot certify absence of all secrets; publication remains T-008's responsibility.

**Review scope boundary:** No external GitHub CI run or release asset was executed or approved here. QA report still marks keyboard and state transitions as partially verified. T-009 must not treat this local code verdict as a public release approval.
