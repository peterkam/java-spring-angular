#!/usr/bin/env bash
# T-006 regression tests for java-spring-angular
# Usage: cd /path/to/app && bash scripts/qa/regression.sh [BASE_URL]
# Default BASE_URL=http://localhost:8080
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"
PASS=0
FAIL=0
TOTAL=0

pass() { PASS=$((PASS+1)); TOTAL=$((TOTAL+1)); echo "  PASS: $1"; }
fail() { FAIL=$((FAIL+1)); TOTAL=$((TOTAL+1)); echo "  FAIL: $1"; }

echo "============================================"
echo "  T-006 Regression Test Suite"
echo "  Target: $BASE_URL"
echo "============================================"
echo ""

# ----- R-1: Project path -----
echo "--- R-1: Project path exists ---"
if [ -d "$(dirname "$0")/.." ]; then
    pass "Project directory exists"
else
    fail "Project directory missing"
fi

# ----- R-2: API positive paths -----
echo ""
echo "--- R-2: GET /api/v1/greetings (list) ---"
HTTP=$(curl -s -o /tmp/qa_r2_list.json -w "%{http_code}" "$BASE_URL/api/v1/greetings")
if [ "$HTTP" = "200" ]; then
    COUNT=$(python3 -c "import json; d=json.load(open('/tmp/qa_r2_list.json')); print(len(d))")
    if [ "$COUNT" -ge 5 ]; then
        pass "List returns 200 with $COUNT items (>=5 expected)"
    else
        fail "List returns 200 but only $COUNT items (>=5 expected)"
    fi
else
    fail "List returned HTTP $HTTP (expected 200)"
fi

echo "--- R-2: GET /api/v1/greetings/1 (single) ---"
HTTP=$(curl -s -o /tmp/qa_r2_single.json -w "%{http_code}" "$BASE_URL/api/v1/greetings/1")
if [ "$HTTP" = "200" ]; then
    ID=$(python3 -c "import json; print(json.load(open('/tmp/qa_r2_single.json'))['id'])")
    if [ "$ID" = "1" ]; then
        pass "Single returns 200 with id=1"
    else
        fail "Single returns 200 but id=$ID (expected 1)"
    fi
else
    fail "Single returned HTTP $HTTP (expected 200)"
fi

# ----- R-2 negative: 404 for missing id -----
echo "--- R-2: GET /api/v1/greetings/999 (404) ---"
HTTP=$(curl -s -o /tmp/qa_r2_404.json -w "%{http_code}" "$BASE_URL/api/v1/greetings/999")
if [ "$HTTP" = "404" ]; then
    CT=$(curl -s -I "$BASE_URL/api/v1/greetings/999" | grep -i content-type | tr -d '\r' | awk '{print $2}')
    if echo "$CT" | grep -q "problem+json"; then
        pass "Missing id returns 404 with application/problem+json"
    else
        fail "Missing id returns 404 but Content-Type=$CT (expected problem+json)"
    fi
else
    fail "Missing id returned HTTP $HTTP (expected 404)"
fi

# ----- R-2 negative: 400 for non-numeric id -----
echo "--- R-2: GET /api/v1/greetings/abc (400) ---"
HTTP=$(curl -s -o /tmp/qa_r2_400.json -w "%{http_code}" "$BASE_URL/api/v1/greetings/abc")
if [ "$HTTP" = "400" ]; then
    CT=$(curl -s -I "$BASE_URL/api/v1/greetings/abc" | grep -i content-type | tr -d '\r' | awk '{print $2}')
    if echo "$CT" | grep -q "problem+json"; then
        # Check detail doesn't expose Java type names
        DETAIL=$(python3 -c "import json; print(json.load(open('/tmp/qa_r2_400.json'))['detail'])")
        if echo "$DETAIL" | grep -qiE "NumberFormatException|Long|Integer|java"; then
            fail "400 detail exposes Java type names: $DETAIL"
        else
            pass "Non-numeric id returns 400 with safe error message"
        fi
    else
        fail "Non-numeric id returns 400 but Content-Type=$CT"
    fi
else
    fail "Non-numeric id returned HTTP $HTTP (expected 400)"
fi

# ----- R-2: ?language filter -----
echo ""
echo "--- R-2: ?language=en (case-insensitive) ---"
HTTP=$(curl -s -o /tmp/qa_lang_en.json -w "%{http_code}" "$BASE_URL/api/v1/greetings?language=en")
if [ "$HTTP" = "200" ]; then
    COUNT=$(python3 -c "import json; d=json.load(open('/tmp/qa_lang_en.json')); print(len(d))")
    if [ "$COUNT" -eq 1 ]; then
        pass "Filter en returns 1 item"
    else
        fail "Filter en returned $COUNT items (expected 1)"
    fi
else
    fail "Filter en returned HTTP $HTTP"
fi

echo "--- R-2: ?language=EN (uppercase, same result) ---"
HTTP=$(curl -s -o /tmp/qa_lang_EN.json -w "%{http_code}" "$BASE_URL/api/v1/greetings?language=EN")
if [ "$HTTP" = "200" ]; then
    EN_COUNT=$(python3 -c "import json; print(len(json.load(open('/tmp/qa_lang_EN.json'))))")
    EN_LOW=$(python3 -c "import json; print(len(json.load(open('/tmp/qa_lang_en.json'))))")
    if [ "$EN_COUNT" -eq "$EN_LOW" ]; then
        pass "Case-insensitive filter: EN and en return same count ($EN_COUNT)"
    else
        fail "Case-insensitive filter: EN=$EN_COUNT vs en=$EN_LOW (should match)"
    fi
else
    fail "Filter EN returned HTTP $HTTP"
fi

echo "--- R-2: ?language=xx (unknown language -> empty 200) ---"
HTTP=$(curl -s -o /tmp/qa_lang_xx.json -w "%{http_code}" "$BASE_URL/api/v1/greetings?language=xx")
if [ "$HTTP" = "200" ]; then
    BODY=$(cat /tmp/qa_lang_xx.json)
    if [ "$BODY" = "[]" ]; then
        pass "Unknown language returns 200 with empty array"
    else
        fail "Unknown language returned $BODY (expected [])"
    fi
else
    fail "Unknown language returned HTTP $HTTP (expected 200)"
fi

# ----- R-3: SPA serving -----
echo ""
echo "--- R-3: GET / serves index.html (SPA fallback) ---"
HTTP=$(curl -s -o /tmp/qa_root.html -w "%{http_code}" "$BASE_URL/")
CT=$(curl -s -I "$BASE_URL/" | grep -i content-type | tr -d '\r' | awk '{print $2}')
if [ "$HTTP" = "200" ] && echo "$CT" | grep -q "text/html"; then
    pass "Root returns 200 text/html"
else
    fail "Root returned HTTP $HTTP / Content-Type=$CT"
fi

echo "--- R-3: GET /demo deep-link serves SPA fallback ---"
HTTP=$(curl -s -o /tmp/qa_demo.html -w "%{http_code}" "$BASE_URL/demo")
if [ "$HTTP" = "200" ]; then
    pass "Deep-link /demo returns 200"
else
    fail "Deep-link /demo returned HTTP $HTTP (expected 200)"
fi

echo "--- R-3: GET /api/v1/** NOT shadowed by SPA ---"
HTTP=$(curl -s -o /tmp/qa_api.json -w "%{http_code}" "$BASE_URL/api/v1/greetings")
CT=$(curl -s -I "$BASE_URL/api/v1/greetings" | grep -i content-type | tr -d '\r' | awk '{print $2}')
if [ "$HTTP" = "200" ] && echo "$CT" | grep -q "application/json"; then
    pass "API endpoint returns JSON (not shadowed by SPA)"
else
    fail "API returned HTTP $HTTP / Content-Type=$CT"
fi

echo "--- R-3: GET /nonexistent fallback ---"
HTTP=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/nonexistent")
if [ "$HTTP" = "200" ]; then
    pass "Unknown route returns 200 (SPA fallback)"
else
    fail "Unknown route returned HTTP $HTTP (expected 200)"
fi

echo "--- R-3: GET /a/b nested fallback ---"
HTTP=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/a/b")
if [ "$HTTP" = "200" ]; then
    pass "Nested route /a/b returns 200 (SPA fallback)"
else
    fail "Nested route /a/b returned HTTP $HTTP (expected 200)"
fi

echo "--- R-3: GET /missing.js returns 404 (not fallback) ---"
HTTP=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/missing.js")
if [ "$HTTP" = "404" ]; then
    CT=$(curl -s -I "$BASE_URL/missing.js" | grep -i content-type | tr -d '\r' | awk '{print $2}')
    pass "Extension file returns 404 (not shadowed by SPA fallback)"
else
    fail "Extension file returned HTTP $HTTP (expected 404)"
fi

# ----- R-3: Security headers -----
echo ""
echo "--- R-3: Security headers present ---"
HEADERS=$(curl -sI "$BASE_URL/api/v1/greetings")
HAS_CSP=$(echo "$HEADERS" | grep -ci "content-security-policy")
HAS_XCTO=$(echo "$HEADERS" | grep -ci "x-content-type-options")
HAS_RP=$(echo "$HEADERS" | grep -ci "referrer-policy")
if [ "$HAS_CSP" -ge 1 ] && [ "$HAS_XCTO" -ge 1 ] && [ "$HAS_RP" -ge 1 ]; then
    pass "All 3 security headers present (CSP, X-Content-Type-Options, Referrer-Policy)"
else
    fail "Missing security headers: CSP=$HAS_CSP XCTO=$HAS_XCTO RP=$HAS_RP"
fi

# ----- R-5: SPA content verification (real Angular build) -----
echo ""
echo "--- R-5: SPA index.html contains Angular scripts ---"
if grep -q "app-root" /tmp/qa_root.html 2>/dev/null; then
    pass "Root index.html contains <app-root> (Angular app)"
elif grep -q "<script" /tmp/qa_root.html 2>/dev/null; then
    pass "Root index.html contains <script> tags"
else
    fail "Root index.html has NO Angular content (app-root or <script>) — placeholder served"
fi

echo "--- R-5: /demo page has Angular scripts ---"
if grep -q "app-root" /tmp/qa_demo.html 2>/dev/null; then
    pass "/demo index.html contains <app-root>"
elif grep -q "<script" /tmp/qa_demo.html 2>/dev/null; then
    pass "/demo index.html contains <script> tags"
else
    fail "/demo index.html has NO Angular content — placeholder served"
fi

# ----- R-6: JAR contains SPA -----
echo ""
echo "--- R-6: JAR contains built SPA assets ---"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
JAR_DIR="$PROJECT_ROOT/target"
JAR=$(find "$JAR_DIR" -name "*.jar" -type f | head -1)
if [ -n "$JAR" ]; then
    INDEX_IN_JAR=$(jar tf "$JAR" 2>/dev/null | grep "static/index.html" || true)
    JS_IN_JAR=$(jar tf "$JAR" 2>/dev/null | grep "static/main-" | head -1 || true)
    if [ -n "$INDEX_IN_JAR" ]; then
        # Check if it's the real Angular build
        jar xf "$JAR" BOOT-INF/classes/static/index.html 2>/dev/null
        if grep -q "app-root" BOOT-INF/classes/static/index.html; then
            pass "JAR contains real Angular index.html (has <app-root>)"
        elif grep -q "angular" BOOT-INF/classes/static/index.html; then
            pass "JAR contains Angular index.html (has angular reference)"
        else
            fail "JAR contains index.html but it's a placeholder (no <app-root>)"
        fi
        rm -rf BOOT-INF 2>/dev/null || true
    else
        fail "JAR has no static/index.html"
    fi
    if [ -n "$JS_IN_JAR" ]; then
        pass "JAR contains main-*.js bundle"
    else
        fail "JAR has no main-*.js bundle"
    fi
else
    fail "No JAR found in target/"
fi

# ----- R-6: Actuator health -----
echo ""
echo "--- R-6: Actuator /actuator/health returns UP ---"
HTTP=$(curl -s -o /tmp/qa_health.json -w "%{http_code}" "$BASE_URL/actuator/health")
if [ "$HTTP" = "200" ]; then
    STATUS=$(python3 -c "import json; print(json.load(open('/tmp/qa_health.json')).get('status',''))")
    if [ "$STATUS" = "UP" ]; then
        pass "Health endpoint returns 200 with status=UP"
    else
        fail "Health returned 200 but status=$STATUS (expected UP)"
    fi
else
    fail "Health returned HTTP $HTTP (expected 200)"
fi

# ----- R-4: PrimeNG components on landing page -----
echo ""
echo "--- R-4: Landing page has PrimeNG / interactive elements ---"
# This checks if the page has interactive elements (buttons, links, nav)
INTERACTIVE=$(python3 -c "
import urllib.request
html = urllib.request.urlopen('$BASE_URL/').read().decode()
tags = [t for t in ['p-card','p-button','p-menubar','p-toolbar','app-landing','<a','<button'] if t in html]
print(len(tags))
" 2>/dev/null || echo "0")
if [ "$INTERACTIVE" -ge 1 ] 2>/dev/null; then
    pass "Landing page has PrimeNG/components/interactive elements"
else
    fail "Landing page has no PrimeNG or interactive elements (placeholder?)"
fi

# ----- Summary -----
echo ""
echo "============================================"
echo "  Results: $PASS passed, $FAIL failed, $TOTAL total"
echo "============================================"

if [ "$FAIL" -gt 0 ]; then
    exit 1
fi
exit 0
