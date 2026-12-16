# QA Report — T-006 QA Verification

**Date:** 2026-12-16  
**Target:** java-spring-angular JAR (commit `8cf66b9`)  
**Base URL:** `http://localhost:8080`  
**Test Script:** `scripts/qa/regression.sh`

---

## Executive Summary

| Metric | Count |
|--------|-------|
| Total tests | 23 |
| Passed | 17 |
| Failed | 6 |

**Severity:** 🔴 **CRITICAL** — The Angular SPA is non-functional. The JAR contains a placeholder `index.html` instead of the real Angular build output. This blocks all UI-level requirements (R-4, R-5).

---

## Requirements Traceability

### R-1: Project created at chosen location ✅ PASS

| Criteria | Result | Evidence |
|----------|--------|----------|
| Path exists at `/Users/peterkam/agent-coding/apps/java-spring-angular` | PASS | `test -d` confirmed |

**Command:**
```bash
test -d /Users/peterkam/agent-coding/apps/java-spring-angular && echo "PASS"
```

---

### R-2: API contract (`GET /api/v1/greetings`, `GET /api/v1/greetings/{id}`) ✅ PASS

#### 2a. List endpoint
| Criteria | Result | Evidence |
|----------|--------|----------|
| `GET /api/v1/greetings` → 200 | PASS | HTTP 200, 5 items returned |
| Items have id, message, language, createdAt | PASS | All fields present, ISO-8601 dates |
| ≥ 5 items, ≥ 3 languages | PASS | 5 items (en, es, fr, de, it) |

```bash
$ curl -s http://localhost:8080/api/v1/greetings | python3 -m json.tool
[
  {"id":1,"message":"Hello, Spring!","language":"en","createdAt":"2026-01-01T12:00:00Z"},
  {"id":2,"message":"Hola, Spring!","language":"es","createdAt":"2026-01-01T12:00:00Z"},
  {"id":3,"message":"Bonjour, Spring!","language":"fr","createdAt":"2026-01-01T12:00:00Z"},
  {"id":4,"message":"Hallo, Spring!","language":"de","createdAt":"2026-01-01T12:00:00Z"},
  {"id":5,"message":"Ciao, Spring!","language":"it","createdAt":"2026-01-01T12:00:00Z"}
]
HTTP_CODE: 200
```

#### 2b. Single item endpoint
| Criteria | Result | Evidence |
|----------|--------|----------|
| `GET /api/v1/greetings/1` → 200 with object | PASS | HTTP 200, id=1 |

```bash
$ curl -s http://localhost:8080/api/v1/greetings/1
{"id":1,"message":"Hello, Spring!","language":"en","createdAt":"2026-01-01T12:00:00Z"}
HTTP_CODE: 200
```

#### 2c. 404 for missing id
| Criteria | Result | Evidence |
|----------|--------|----------|
| `GET /api/v1/greetings/999` → 404 | PASS | HTTP 404, `application/problem+json` |
| Error schema matches RFC 9457 | PASS | Fields: type, title, status, detail, instance |

```bash
$ curl -s http://localhost:8080/api/v1/greetings/999
{"detail":"Greeting 999 not found","instance":"/api/v1/greetings/999","status":404,"title":"Not Found","type":"about:blank"}
HTTP_CODE: 404
```

#### 2d. 400 for non-numeric id
| Criteria | Result | Evidence |
|----------|--------|----------|
| `GET /api/v1/greetings/abc` → 400 | PASS | HTTP 400, `application/problem+json` |
| Error message safe (no Java type names) | PASS | Message: "Invalid id 'abc': must be a number" |

```bash
$ curl -s http://localhost:8080/api/v1/greetings/abc
{"detail":"Invalid id 'abc': must be a number","instance":"/api/v1/greetings/abc","status":400,"title":"Bad Request","type":"about:blank"}
HTTP_CODE: 400
```

#### 2e. Language filter — case-insensitive
| Criteria | Result | Evidence |
|----------|--------|----------|
| `?language=en` → 1 item (en) | PASS | 1 item returned |
| `?language=EN` → same as `en` | PASS | 1 item returned (case-insensitive) |
| `?language=Fr` → 1 item (fr) | PASS | 1 item returned (case-insensitive) |
| `?language=xx` (unknown) → empty 200 | PASS | `[]`, HTTP 200 |

```bash
$ curl -s "http://localhost:8080/api/v1/greetings?language=EN"
[{"id":1,"message":"Hello, Spring!","language":"en","createdAt":"2026-01-01T12:00:00Z"}]
HTTP_CODE: 200

$ curl -s -w "\n%{http_code}\n" "http://localhost:8080/api/v1/greetings?language=xx"
[]
HTTP_CODE: 200
```

---

### R-3: Angular SPA served by Spring Boot at `/` ✅ PASS (API-level), ❌ FAIL (content-level)

#### 3a. SPA routing / fallback
| Criteria | Result | Evidence |
|----------|--------|----------|
| `GET /` → 200 text/html | PASS | HTTP 200, `Content-Type: text/html` |
| `GET /demo` → 200 text/html | PASS | HTTP 200 |
| `GET /nonexistent` → 200 (SPA fallback) | PASS | HTTP 200 |
| `GET /a/b` → 200 (SPA fallback) | PASS | HTTP 200 |
| `GET /api/v1/greetings` → JSON (not shadowed) | PASS | HTTP 200, `Content-Type: application/json` |
| `GET /missing.js` → 404 (not shadowed) | PASS | HTTP 404, `application/problem+json` |

#### 3b. Security headers
| Criteria | Result | Evidence |
|----------|--------|----------|
| `Content-Security-Policy: default-src 'self'` | PASS | Present |
| `X-Content-Type-Options: nosniff` | PASS | Present |
| `Referrer-Policy: strict-origin-when-cross-origin` | PASS | Present |

```bash
$ curl -sI http://localhost:8080/api/v1/greetings | grep -iE "referrer-policy|x-content-type-options|content-security-policy"
Content-Security-Policy: default-src 'self'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```

#### 3c. ❌ CRITICAL: SPA content is placeholder, not real Angular build

| Criteria | Result | Evidence |
|----------|--------|----------|
| `GET /` serves real Angular index.html with `<app-root>` | FAIL | Placeholder HTML served: `<h1>Java Spring Angular Demo</h1><p>SPA placeholder – the Angular build replaces this file.</p>` |
| JAR contains real Angular `index.html` | FAIL | JAR's `BOOT-INF/classes/static/index.html` is the same placeholder |
| `GET /demo` serves real Angular build | FAIL | Same placeholder |
| No `<script>` tags in served pages | FAIL | JavaScript bundle not loaded |
| No PrimeNG components rendered | FAIL | No `<app-root>`, no interactive elements |

**Root Cause Analysis:** The `src/main/resources/static/index.html` contains a static placeholder. The `maven-antrun-plugin` copy step (phase `generate-resources`) copies the Angular dist to `target/classes/static/`, but the JAR was observed to contain the original placeholder rather than the copied version. This indicates the copy either ran after the JAR was packaged or the file wasn't correctly replaced.

**Evidence:**
```bash
# Source placeholder (src/main/resources/static/index.html)
$ cat src/main/resources/static/index.html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Java Spring Angular Demo</title>
</head>
<body>
    <h1>Java Spring Angular Demo</h1>
    <p>SPA placeholder – the Angular build replaces this file.</p>
</body>
</html>

# Angular dist (correct build output)
$ head -3 frontend/dist/java-spring-angular/browser/index.html
<!doctype html>
<html lang="en" data-beasties-container>
<head>
  <meta charset="utf-8">
  <title>JavaSpringAngular</title>
  <base href="/">
  ...
  <app-root></app-root>
<script src="main-EIVX2ZWI.js" type="module"></script>
</html>

# JAR content (WRONG — placeholder, not Angular build)
$ jar xf target/java-spring-angular-0.0.1-SNAPSHOT.jar BOOT-INF/classes/static/index.html
$ cat BOOT-INF/classes/static/index.html
<!DOCTYPE html>
<html lang="en">
<head>
    <title>Java Spring Angular Demo</title>
</head>
<body>
    <h1>Java Spring Angular Demo</h1>
    <p>SPA placeholder – the Angular build replaces this file.</p>
</body>
</html>
```

---

### R-4: Landing page with PrimeNG components ❌ FAIL

| Criteria | Result | Evidence |
|----------|--------|----------|
| Renders page with PrimeNG components | FAIL | Only placeholder HTML served |
| Hero section present | FAIL | No hero section |
| Navigation to demo page | FAIL | No nav links (no `<a>`, no `p-menubar`) |
| Keyboard navigable | FAIL | No interactive elements on placeholder page |

**Evidence from browser test:**
```
Page title: 🐴 Java Spring Angular Demo
Body: <h1>Java Spring Angular Demo</h1><p>SPA placeholder – the Angular build replaces this file.</p>
Interactive elements: [] (empty)
Scripts: [] (empty)
Console errors: [] (empty)
```

The Angular application is never loaded because the index.html lacks `<script>` tags and `<app-root>`.

---

### R-5: Demo subpage with PrimeNG Table ❌ FAIL

| Criteria | Result | Evidence |
|----------|--------|----------|
| `/demo` lists greetings via API | FAIL | No Angular app loaded |
| PrimeNG Table rendering | FAIL | No `<p-table>` rendered |
| Loading state | FAIL | Cannot test — app not loaded |
| Empty state | FAIL | Cannot test — app not loaded |
| Error state | FAIL | Cannot test — app not loaded |

The same placeholder issue prevents testing any UI state behavior.

---

### R-6: Single `./mvnw verify` builds backend+frontend ✅ PASS (build-level), ❌ FAIL (content-level)

| Criteria | Result | Evidence |
|----------|--------|----------|
| `./mvnw verify` exits 0 | PASS | T-005 confirmed BUILD SUCCESS |
| JAR contains SPA assets | PARTIAL | JAR has `BOOT-INF/classes/static/index.html` and `main-*.js`, but `index.html` is a placeholder |

The build succeeds and produces a JAR, but the JAR content is incorrect — the Angular build output was not properly copied into the JAR.

---

## Not Tested / Out of Scope

| Test | Reason |
|------|--------|
| Keyboard-only navigation | Blocked by R-4/R-5 failure (no SPA loaded) |
| UI error/empty states | Blocked by R-4/R-5 failure |
| Simulate API failure from UI | Blocked by R-4/R-5 failure |
| R-7 (GitHub CI + release) | Out of scope for T-006 (T-008) |
| R-8 (agent traceability) | Out of scope for T-006 (T-009) |

---

## Defects Filed

### DEF-001: 🔴 CRITICAL — JAR contains placeholder index.html, not real Angular build

**Severity:** CRITICAL (blocks R-3, R-4, R-5, R-6 content)  
**Owning developer:** backend-developer (T-005)  
**Related requirements:** R-3, R-4, R-5, R-6

**Preconditions:**
1. Run `./mvnw verify` in project root
2. Extract JAR: `jar xf target/java-spring-angular-0.0.1-SNAPSHOT.jar`

**Reproduction steps:**
1. `cd /Users/peterkam/agent-coding/apps/java-spring-angular`
2. `./mvnw verify`
3. `jar xf target/java-spring-angular-0.0.1-SNAPSHOT.jar BOOT-INF/classes/static/index.html`
4. `cat BOOT-INF/classes/static/index.html`

**Expected behavior:** `index.html` in the JAR should contain `<app-root></app-root>` and `<script src="main-*.js">` tags (the Angular build output from `frontend/dist/java-spring-angular/browser/`).

**Actual behavior:** JAR contains the placeholder from `src/main/resources/static/index.html`:
```html
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" ...><title>Java Spring Angular Demo</title></head>
<body>
    <h1>Java Spring Angular Demo</h1>
    <p>SPA placeholder – the Angular build replaces this file.</p>
</body>
</html>
```

**Impact:** All UI functionality is non-functional. The browser receives a static HTML page with no JavaScript, no Angular rendering, and no interactive elements.

**Recommendation:** The `maven-antrun-plugin` copy step (phase `generate-resources`) must be verified to run AFTER the `frontend-maven-plugin` build completes and BEFORE the `spring-boot-maven-plugin` packages the JAR. Alternative: move the copy to the `process-resources` phase or use the `maven-resources-plugin` with proper dependency ordering.

---

## Test Script

Committed at `scripts/qa/regression.sh` — a self-contained bash script that:
- Tests all R-1..R-6 requirements against a running JAR
- Verifies JSON contract, error schemas, language filter, SPA serving, security headers
- Checks JAR content for real Angular build output
- Checks for PrimeNG components on served pages
- Returns exit code 0 (all pass) or 1 (any fail)

**Usage:** `bash scripts/qa/regression.sh [BASE_URL]` (default: `http://localhost:8080`)

---

## Conclusion

The backend API (R-2) is fully functional and contract-compliant. The SPA routing fallback (R-3 — URL-level) works correctly. Security headers (R-3) are correctly configured. However, the critical defect DEF-001 prevents all UI-level verification (R-4, R-5). The build (R-6) succeeds but produces a JAR with incorrect content. The defect must be resolved before any further UI-level QA can proceed.
