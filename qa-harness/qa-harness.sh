#!/usr/bin/env bash
# Run from a clean checkout after ./mvnw -B verify and qa-harness/../mvnw -B -f qa-harness/pom.xml package.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROD_JAR="${1:-$ROOT/target/java-spring-angular-0.1.1-SNAPSHOT.jar}"
QA_JAR="${2:-$ROOT/qa-harness/target/qa-harness-proxy-0.0.1-SNAPSHOT.jar}"
PROXY_PORT="${3:-9090}"
DELAY_MS="${4:-2000}"
PROD_PORT="${PROD_PORT:-9091}"
REPORT="$ROOT/qa-harness/report"
mkdir -p "$REPORT"
[[ -f "$PROD_JAR" && -f "$QA_JAR" ]] || { echo 'Build both JARs before running harness' >&2; exit 1; }
[[ "$PROXY_PORT" =~ ^[0-9]+$ && "$PROD_PORT" =~ ^[0-9]+$ && "$PROXY_PORT" != "$PROD_PORT" ]] || { echo 'Invalid or duplicate ports' >&2; exit 1; }
# Refuse occupied ports: never kill a process we did not launch.
for port in "$PROD_PORT" "$PROXY_PORT"; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN | awk 'NR > 1 {found=1} END {exit !found}'; then
    echo "Port $port occupied; refusing to run" >&2; exit 1
  fi
done
PROD_PID=''; QA_PID=''
cleanup() {
  status=$?
  trap - EXIT
  [[ -z "$QA_PID" ]] || { kill "$QA_PID" 2>/dev/null || :; wait "$QA_PID" 2>/dev/null || :; }
  [[ -z "$PROD_PID" ]] || { kill "$PROD_PID" 2>/dev/null || :; wait "$PROD_PID" 2>/dev/null || :; }
  exit "$status"
}
trap cleanup EXIT
java -jar "$PROD_JAR" --server.port="$PROD_PORT" > "$REPORT/prod.log" 2>&1 & PROD_PID=$!
java -jar "$QA_JAR" --server.port="$PROXY_PORT" --qa.production.api-url="http://localhost:$PROD_PORT" > "$REPORT/qa-proxy.log" 2>&1 & QA_PID=$!
for url in "http://localhost:$PROD_PORT/health" "http://localhost:$PROXY_PORT/qa/state"; do
  ready=0
  for _ in {1..40}; do
    if curl --silent --fail "$url" >/dev/null; then ready=1; break; fi
    kill -0 "$PROD_PID" 2>/dev/null && kill -0 "$QA_PID" 2>/dev/null || break
    sleep 1
  done
  [[ "$ready" == 1 ]] || { echo "Service not ready: $url; see $REPORT/*.log" >&2; exit 1; }
done
cd "$ROOT/qa-harness"
[[ -d node_modules/puppeteer ]] || npm ci
PROD_URL="http://localhost:$PROD_PORT" node qa-harness-browser.js "http://localhost:$PROXY_PORT" "$DELAY_MS" | tee "$REPORT/browser.log"
