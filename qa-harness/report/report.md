# F-002 executable browser-state QA gate

**Tested source commit:** `801b31dccb186717f4d34f72a5a76ad80480b888` (`git rev-parse HEAD` before this evidence-only report commit). **Delivered HEAD:** see `git rev-parse HEAD` in reviewer checkout; the subsequent commit changes only this report and browser evidence. No production source changed in either commit. Do not confuse the prior `ef61f5b...` release baseline or `06c6e73...` rejected harness with the tested source.

## Reproduction from a fresh checkout

Requires Java 25, Maven wrapper, Node/npm (installed by root Maven build), Chromium downloadable or available to Puppeteer, and available localhost ports 9090/9091. From repository root:

```sh
./mvnw -B verify
./mvnw -B -f qa-harness/pom.xml package
./qa-harness/qa-harness.sh
# optional: PROD_PORT=9191 ./qa-harness/qa-harness.sh target/java-spring-angular-0.1.1-SNAPSHOT.jar qa-harness/target/qa-harness-proxy-0.0.1-SNAPSHOT.jar 9190 2000
```

The executable script refuses occupied ports and exits nonzero on any browser assertion, install or startup failure. It starts and stops only its own JAR PIDs. It uses `npm ci` with committed lockfile on a fresh checkout, writes diagnostic logs under `qa-harness/report/`, and runs Puppeteer against the proxy origin. The production JAR serves the real API and SPA on 9091; the test-only Spring proxy forwards every other path/response status/body/CSP header from that JAR, intercepting only `/api/v1/greetings`. It injects an empty response, HTTP 503 or controlled 2000 ms delay. No SPA copy is committed. Browser driver checks `/demo` HTML byte equality and CSP equality against the direct production JAR before navigating. It uses browser CDP-backed `page.keyboard.press` rather than synthetic JS key dispatch; an early page capture listener asserts `event.isTrusted` for ArrowDown and Enter.

## Executed clean archive evidence

`git archive 801b31dccb186717f4d34f72a5a76ad80480b888` extracted into a fresh isolated directory inside `qa-harness/report/`, then:

- `./mvnw -B verify`: **BUILD SUCCESS**, Java **38 run, 0 failures/errors/skips**, Angular **35 passed**. Bundle-size warning (1.24 MB versus 900 kB budget) is pre-existing and non-fatal.
- `./mvnw -B -f qa-harness/pom.xml package`: **BUILD SUCCESS**, proxy compiled 4 Java files; no proxy unit tests defined.
- `./qa-harness/qa-harness.sh`: exit **0**, final `PASS: loading→rows, []→empty, 503→error, Retry→rows, trusted ArrowDown/Enter, AX, CSP`.
- Clean archive production JAR SHA-256 `24c2cd47612aad795e6ea04e1141e95f4928b5c1f34f8910de54027f45b20e86`; QA proxy JAR SHA-256 `4c5af04dcabe58aabf2ecd60200c20b69f255cb53e087e7093aad11452c91d3b`.

Full structured DOM and CDP AX evidence with result line is committed as [`browser-evidence.txt`](browser-evidence.txt). Key results: loading status `Loading greetings...` with zero rows before the delayed response; then five table rows (`en`, `es`, `fr`, `de`, `it`); `[]` shows `No greetings found` and zero rows; browser network observes HTTP 503, error title `Service Unavailable`, and AX button `Retry`; clicking Retry on the same page restores five rows and removes error title. CDP accessibility nodes include named combobox `Filter by language:`, empty `status` named `No greetings found`, and `Retry` button. Browser keydown log: ArrowDown trusted=true (twice), Enter trusted=true; selected `de` leaves exactly one row (`Hallo, Spring!`, `de`) and combobox text `de`. Production `/demo` HTML and forwarded `/demo` HTML match; forwarded CSP is `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`. Browser console/page errors `[]`; securitypolicyviolation events `[]`.

## Boundaries

- This tests a locally rebuilt production JAR from the tested source commit, not the previously published v0.1.0 release artifact. It is not a deployment/remote-browser gate.
- QA-only `/qa/state` control is intentionally unauthenticated on loopback; never deploy the proxy publicly.
- The 503 request deliberately triggers Chromium's `Failed to load resource ... 503` console message; the driver suppresses only that exact expected diagnostic, not CSP messages or page exceptions. CSP violation events are additionally checked. The proxy does not forward all request headers, so this is not an exhaustive authentication/cache or cross-origin security proxy test.
- `npm ci` currently reports third-party advisory warnings (10 high at clean-checkout run); dependency assessment is separate from this UI-state gate.
- Select option order is taken from the rendered DOM, and CDP AX snapshots document accessibility semantics; this is not a screen-reader usability certification.
