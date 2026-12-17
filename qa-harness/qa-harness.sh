#!/usr/bin/env bash
# qa-harness.sh — Repeatable browser-state QA harness for java-spring-angular
#
# Exercises loading→rows, []→empty, 503→error, Retry→rows against the
# packaged QA proxy JAR, plus trusted keyboard selection (ArrowDown+Enter).
#
# Usage: ./qa-harness.sh [JAR_PATH]
#   JAR_PATH defaults to qa-harness/target/qa-harness-proxy-0.0.1-SNAPSHOT.jar
#
# Outputs: qa-harness/report.md with DOM/AX evidence and pass/fail results.
#
# NOT production code — test-only harness for F-002.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
JAR_PATH="${1:-${SCRIPT_DIR}/target/qa-harness-proxy-0.0.1-SNAPSHOT.jar}"
REPORT_DIR="${SCRIPT_DIR}/report"
REPORT_FILE="${REPORT_DIR}/report.md"
PROXY_PORT=9090
PROXY_URL="http://localhost:${PROXY_PORT}"
PROXY_PID=""

# ── Helpers ──────────────────────────────────────────────────────────────────

log() { echo "[$(date '+%H:%M:%S')] $*"; }

cleanup() {
    if [ -n "$PROXY_PID" ]; then
        log "Stopping proxy (PID $PROXY_PID)..."
        kill "$PROXY_PID" 2>/dev/null || true
        wait "$PROXY_PID" 2>/dev/null || true
    fi
}
trap cleanup EXIT

wait_for_proxy() {
    local max_wait=30
    local waited=0
    while [ $waited -lt $max_wait ]; do
        if curl -sf "${PROXY_URL}/qa/state" > /dev/null 2>&1; then
            log "Proxy is ready at ${PROXY_URL}"
            return 0
        fi
        sleep 1
        waited=$((waited + 1))
    done
    log "ERROR: Proxy did not start within ${max_wait}s"
    return 1
}

# ── API verification (pre-browser, curl-based) ──────────────────────────────

verify_api_normal() {
    log "Verifying API normal state..."
    local resp count
    resp=$(curl -sf "${PROXY_URL}/api/v1/greetings")
    count=$(echo "$resp" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "0")
    log "  Normal: ${count} greetings"
    [ "$count" -ge 5 ] && return 0 || return 1
}

verify_api_empty() {
    log "Verifying API empty state..."
    local resp count
    resp=$(curl -sf "${PROXY_URL}/api/v1/greetings")
    count=$(echo "$resp" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "0")
    log "  Empty: ${count} greetings"
    [ "$count" -eq 0 ] && return 0 || return 1
}

verify_api_error() {
    log "Verifying API error-503 state..."
    local http_code
    http_code=$(curl -s -o /dev/null -w "%{http_code}" "${PROXY_URL}/api/v1/greetings")
    log "  Error-503: HTTP ${http_code}"
    [ "$http_code" = "503" ] && return 0 || return 1
}

# ── Main ─────────────────────────────────────────────────────────────────────

main() {
    log "=== QA Harness for java-spring-angular ==="
    log "JAR: ${JAR_PATH}"
    log "Port: ${PROXY_PORT}"
    log "Report: ${REPORT_FILE}"

    # Check JAR exists
    if [ ! -f "$JAR_PATH" ]; then
        log "ERROR: JAR not found at ${JAR_PATH}"
        exit 1
    fi

    # Create report directory
    mkdir -p "${REPORT_DIR}"

    # Kill any existing proxy on the port
    local existing_pid
    existing_pid=$(lsof -ti:${PROXY_PORT} 2>/dev/null || true)
    if [ -n "$existing_pid" ]; then
        log "Killing existing process on port ${PROXY_PORT} (PID ${existing_pid})"
        kill "$existing_pid" 2>/dev/null || true
        sleep 2
    fi

    # Start proxy
    log "Starting proxy JAR on port ${PROXY_PORT}..."
    java -jar "$JAR_PATH" --server.port=${PROXY_PORT} > "${REPORT_DIR}/proxy.log" 2>&1 &
    PROXY_PID=$!
    log "Proxy started (PID ${PROXY_PID})"

    # Wait for proxy to be ready
    if ! wait_for_proxy; then
        log "ERROR: Proxy failed to start. Logs:"
        cat "${REPORT_DIR}/proxy.log"
        exit 1
    fi

    # ── Pre-browser API verification ──────────────────────────────────────
    log ""
    log "=== Pre-Browser API Verification ==="

    local api_normal_pass=false api_empty_pass=false api_error_pass=false

    curl -sf -X POST "${PROXY_URL}/qa/state" \
        -H "Content-Type: application/json" \
        -d '{"state":"normal"}' > /dev/null
    if verify_api_normal; then api_normal_pass=true; fi

    curl -sf -X POST "${PROXY_URL}/qa/state" \
        -H "Content-Type: application/json" \
        -d '{"state":"empty"}' > /dev/null
    if verify_api_empty; then api_empty_pass=true; fi

    curl -sf -X POST "${PROXY_URL}/qa/state" \
        -H "Content-Type: application/json" \
        -d '{"state":"error-503"}' > /dev/null
    if verify_api_error; then api_error_pass=true; fi

    # Reset to normal for browser tests
    curl -sf -X POST "${PROXY_URL}/qa/state" \
        -H "Content-Type: application/json" \
        -d '{"state":"normal"}' > /dev/null

    # ── Browser harness ───────────────────────────────────────────────────
    log ""
    log "=== Browser Harness ==="
    log "Browser tests will be run via browser_exec (separate tool call)."
    log "This script only starts the proxy and does pre-browser API checks."
    log ""
    log "To run browser tests, use browser_exec with the harness code."
    log ""

    # Save pre-browser results for the report
    cat > "${REPORT_DIR}/pre-browser-results.json" << EOF
{
  "api_normal": ${api_normal_pass},
  "api_empty": ${api_empty_pass},
  "api_error": ${api_error_pass},
  "proxy_url": "${PROXY_URL}",
  "proxy_pid": ${PROXY_PID}
}
EOF

    log "Pre-browser results saved to ${REPORT_DIR}/pre-browser-results.json"
    log "=== Harness Ready for Browser Tests ==="
}

main "$@"
