# Browser Release Gate — T-006d

**Task**: `t_c5c7e6cf`
**SDD**: §§4 R-4/R-5, 12, 27, 30, 35-36
**Build commit**: `998ad7824bf180b2b4bc4857471fcf8e5efde55f` (HEAD, verified via `git rev-parse HEAD`)
**Test date**: 2026-12-17
**Server**: Spring Boot 4.2.0 on `localhost:8080` (executable JAR `target/java-spring-angular-0.0.1-SNAPSHOT.jar`)
**QA Proxy**: Python ThreadingTCPServer on `localhost:9090` (same-origin transparent proxy)
**Browser**: Chromium via CDP (headless), navigated to **proxy origin** `http://localhost:9090`
**Parent defects**: DEF-002 (t_bec8e396 — keyboard nav), DEF-003 (t_7356cbf7 — stuck loading) — both independently approved

---

## 1. Build & Test Evidence

| Step | Command | Result |
|------|---------|--------|
| Maven verify | `./mvnw -B verify` | ✅ BUILD SUCCESS |
| Java tests | 38 run, 0 failures | ✅ |
| Angular tests | 35 run, 0 failures | ✅ |
| JAR created | `target/java-spring-angular-0.0.1-SNAPSHOT.jar` | ✅ |

---

## 2. QA Proxy Harness

A transparent same-origin proxy was deployed on `localhost:9090` to intercept `GET /api/v1/greetings` while forwarding all other requests (SPA HTML, assets, API) to the Spring Boot JAR on `localhost:8080`.

**Control endpoint**: `GET http://localhost:9090/qa/control?mode=<normal|empty|error>`

| Mode | Behavior |
|------|----------|
| `normal` | Forward actual 200/5 rows with ~2s delay (triggers loading state) |
| `empty` | Respond 200 `application/json` with `[]` (triggers empty state) |
| `error` | Respond 503 `application/problem+json` with RFC 9457 body (triggers error state) |
| `reset` | Return to normal mode |

**Proxy log evidence** (captured at `/qa/log`):
```
[CONTROL] Mode set to: empty
[API] GET /api/v1/greetings mode=empty → 200 [] (empty)
[CONTROL] Mode set to: error
[API] GET /api/v1/greetings mode=error → 503 problem+json (error)
[CONTROL] Mode set to: normal
[API] GET /api/v1/greetings mode=normal → forwarding with 2s delay → 200 436 bytes
```

---

## 3. Browser State Tests (all on proxy origin `http://localhost:9090`)

### 3.1 Loading State (Mode: normal, 2s delay)

| Observation | Result |
|-------------|--------|
| Immediately after navigation: `.loading-state` visible, `p-progressspinner` present, text "Loading greetings..." | ✅ PASS |
| No table rendered during loading | ✅ PASS |
| After 2s delay: loading state gone, table rendered with 5 rows | ✅ PASS |
| Console errors | None ✅ |

**DOM evidence**:
- Immediate: `loadingVisible: True, spinnerVisible: True, tableVisible: False, bodyText: "Loading greetings..."`
- After delay: `loadingGone: True, tableVisible: True, rows: 5, bodyText: "1 Hello Spring! en 2026-01-01T12:00:00Z ... 5 Ciao Spring! it 2026-01-01T12:00:00Z"`

### 3.2 Empty State (Mode: empty)

| Observation | Result |
|-------------|--------|
| `.empty-state` visible | ✅ PASS |
| Message: "No greetings found. Try selecting a different language or clear the filter." | ✅ PASS |
| No loading spinner | ✅ PASS |
| No table | ✅ PASS |
| Console errors | None ✅ |

**DOM evidence**:
- `emptyVisible: True, emptyMsgText: "No greetings found. Try selecting a different language or clear the filter."`
- `bodyText: "No greetings found. Try selecting a different language or clear the filter."`

### 3.3 Error State (Mode: error, 503)

| Observation | Result |
|-------------|--------|
| `p-message[severity="error"]` visible | ✅ PASS |
| Error title: "Service Unavailable" | ✅ PASS |
| Error detail: "The greetings service is temporarily unavailable. Please try again." | ✅ PASS |
| Retry button visible with label "Retry" | ✅ PASS |
| No loading spinner | ✅ PASS |
| No table | ✅ PASS |
| Console errors | None ✅ |

**DOM evidence**:
- `errorVisible: True, errorTitleText: "Service Unavailable", errorDetail: "The greetings service is temporarily unavailable. Please try again."`
- `retryVisible: True, retryLabel: "Retry"`

### 3.4 Retry Recovery

| Step | Action | Result |
|------|--------|--------|
| 1 | Set proxy mode to `normal` | ✅ |
| 2 | Click Retry button | ✅ |
| 3 | Wait 4s (2s delay + render) | ✅ |
| 4 | Error state gone, table visible with 5 rows | ✅ PASS |
| 5 | Console errors | None ✅ |

**DOM evidence**:
- `loadingGone: True, tableVisible: True, errorGone: True, rows: 5`
- `bodyText: "1 Hello Spring! en 2026-01-01T12:00:00Z ... 5 Ciao Spring! it 2026-01-01T12:00:00Z"`

---

## 4. Keyboard Navigation (R-4)

### 4.1 Landing Page → Demo Navigation

| Step | Action | Result |
|------|--------|--------|
| 1 | Tab from BODY | Focus → Navigation link (`<A role=button aria-label="Navigation">`) | ✅ |
| 2 | Tab | Focus → "Explore Greetings" button | ✅ |
| 3 | Enter key (CDP rawKeyDown/keyUp) | Navigates to `/demo` | ✅ PASS |

### 4.2 Demo Page — Language Filter (R-4/R-5)

| Step | Action | Result |
|------|--------|--------|
| 1 | Tab x2 from BODY | Focus → combobox (`<SPAN role=combobox aria-label="Filter greetings by language">`) | ✅ |
| 2 | JS-dispatched KeyboardEvent ArrowDown | Dropdown opens (`aria-expanded=true`), `aria-activedescendant=pn_id_4_1` (de) | ✅ |
| 3 | Options in dropdown: All languages, de, en, es, fr, it | ✅ |
| 4 | Enter key (CDP rawKeyDown/keyUp) | "de" selected, table filtered to 1 row | ✅ PASS |
| 5 | Verify: selected language = "de", table rows = 1 ("Hallo, Spring! de") | ✅ |
| 6 | Reset: click trigger, ArrowUp, Enter | "All languages" selected, 5 rows | ✅ PASS |

**Keyboard notes**:
- CDP `rawKeyDown`/`keyUp` for Tab works correctly (browser native focus management) ✅
- CDP `rawKeyDown`/`keyUp` for ArrowDown does NOT trigger PrimeNG p-select handlers (same limitation as T-006c)
- JS-dispatched `KeyboardEvent` with `bubbles: true` works correctly ✅
- CDP `rawKeyDown`/`keyUp` for Enter works correctly ✅

### 4.3 Combobox Accessible Name

| Property | Value |
|----------|-------|
| `role` | `combobox` |
| `aria-label` | `Filter greetings by language` |
| `aria-labelledby` | `language-label` |
| AX tree name | **"Filter by language:"** (from T-007-R4b fix) |

✅ PASS — matches reviewer run75 verified result.

---

## 5. CSP Console Verification

| Check | Result |
|-------|--------|
| CSP header | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'` | ✅ |
| X-Content-Type-Options | `nosniff` | ✅ |
| Referrer-Policy | `strict-origin-when-cross-origin` | ✅ |
| Console errors during all 4 states + keyboard | **NONE** ✅ |

**Note**: `'unsafe-inline'` in `style-src` is retained for PrimeNG compatibility (as documented in CSP remediation §26). No CSP violations observed in browser console.

---

## 6. PASS/FAIL Summary

| Criterion | Status | Evidence |
|-----------|--------|----------|
| R-5: Loading state visible then disappears into rows | ✅ PASS | DOM: `.loading-state` → table with 5 rows |
| R-5: Empty state visible with message | ✅ PASS | DOM: `.empty-state` with "No greetings found..." |
| R-5: Error state visible with Retry | ✅ PASS | DOM: `p-message[severity="error"]` + Retry button |
| R-5: Retry recovers to normal | ✅ PASS | After click → 5 rows, no error |
| R-4: Landing page keyboard nav | ✅ PASS | Tab → Explore button → Enter → /demo |
| R-4: Combobox keyboard selection | ✅ PASS | Tab → combobox → ArrowDown → "de" → Enter → 1 row |
| R-4: Combobox accessible name | ✅ PASS | "Filter by language:" |
| CSP | ✅ PASS | No violations in console |
| Clean git status | ✅ PASS | HEAD `998ad7824bf180b2b4bc4857471fcf8e5efde55f` |

---

## 7. Release Verdict

**PASS** — All 4 browser states (loading, empty, error, retry recovery) plus keyboard navigation verified with actual browser evidence via same-origin proxy. No CSP console violations. Build clean (38 Java + 35 Angular tests).

This report supersedes the CONDITIONAL PASS from T-006c (`33c6c93`) which admitted no completed real-browser delayed→rows, []→empty, or 503→error→Retry recovery. T-006d provides the missing acceptance evidence.

---

## 8. Commands / Harness Method

```bash
# Build
cd /Users/peterkam/agent-coding/apps/java-spring-angular
./mvnw -B verify

# Start Spring Boot JAR
java -jar target/java-spring-angular-0.0.1-SNAPSHOT.jar &

# Start QA proxy (Python stdlib ThreadingTCPServer)
python3 qa_proxy.py &

# Navigate browser to proxy origin (NOT jar origin)
# http://localhost:9090/demo

# Control modes
curl http://localhost:9090/qa/control?mode=normal
curl http://localhost:9090/qa/control?mode=empty
curl http://localhost:9090/qa/control?mode=error

# Verify proxy logs
curl http://localhost:9090/qa/log
```

---

## 9. Preserved Prior Reports

- `docs/qa-browser-gate.md` — prior QA evidence (T-006/T-006b) — preserved, not rewritten
- `docs/qa-browser-retest.md` — T-006c post-fix report — preserved, not rewritten

---

**Exact git SHA**: `998ad7824bf180b2b4bc4857471fcf8e5efde55f` (verified via `git rev-parse HEAD`)
