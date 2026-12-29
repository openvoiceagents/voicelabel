#!/bin/sh
# End-to-end check of a fresh install: completes the setup wizard over HTTP the way a
# person would, waits for the platform to go live, then checks the sign-in page shows
# the test brand and not the upstream name. Used by CI right after install.sh.
# RB_SMOKE_PASSWORD sets the admin password (CI passes it on to the browser tests);
# without it a random one is used.
#   sudo RB_HOME=/opt/voice-platform sh core/installer/smoke.sh --forbid Dograh
set -eu
RB_HOME="${RB_HOME:-/opt/voice-platform}"
FORBID=""
while [ $# -gt 0 ]; do
  case "$1" in
    --forbid) FORBID="$2"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done
fail() { echo "SMOKE FAILED: $*" >&2; tail -n 30 "$RB_HOME/state/install.log" >&2 || true; exit 1; }

LINK="$(cat "$RB_HOME/state/setup-url")" || fail "no setup link; did install.sh run?"
BASE="${LINK%%/\?t=*}"
JAR="$(mktemp)"; trap 'rm -f "$JAR"' EXIT
NAME="Smoke Test Calls"

i=0  # the wizard needs a few seconds to start after install.sh prints the link
until curl -fsS -o /dev/null -c "$JAR" "$LINK" 2>/dev/null; do
  i=$((i + 1)); [ "$i" -gt 30 ] && fail "setup link did not open within a minute"
  sleep 2
done
PASSWORD="${RB_SMOKE_PASSWORD:-}"
[ -n "$PASSWORD" ] || PASSWORD="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' | cut -c1-24)"
BODY="$(printf '{"name": "%s", "primary_color": "#0f766e", "look": "swiss", "tagline": "Smoke test.", "email": "owner@example.com", "password": "%s", "domain": ""}' "$NAME" "$PASSWORD")"
curl -fsS -o /dev/null -b "$JAR" -H "Content-Type: application/json" -d "$BODY" "$BASE/setup/submit" || fail "wizard rejected the form"
echo "wizard accepted the form; waiting for the platform"

i=0
until [ -f "$RB_HOME/state/finished.json" ]; do
  i=$((i + 1)); [ "$i" -gt 180 ] && fail "setup did not finish within 15 minutes"
  STATUS="$(curl -fsS -b "$JAR" "$BASE/setup/status" 2>/dev/null || true)"
  case "$STATUS" in *'"phase": "error"'*|*'"phase": "failed"'*) fail "$STATUS" ;; esac
  sleep 5
done
sleep 15  # the finisher switches the proxy a few seconds after finished.json

# Visible page: the HTML without scripts (code identifiers in scripts are not shown to anyone).
LOGIN="$(sed -n 's/.*"login_path": *"\([^"]*\)".*/\1/p' "$RB_HOME/app/engine.json")"
PAGE="$(curl -fsS "$BASE${LOGIN:-/login}" | tr '\n' ' ' | sed 's#<script[^>]*>[^<]*</script>##g')" || fail "sign-in page did not load"
printf '%s' "$PAGE" | grep -q "$NAME" || fail "sign-in page does not show the brand name"
if [ -n "$FORBID" ] && printf '%s' "$PAGE" | grep -qi "$FORBID"; then
  fail "sign-in page still shows \"$FORBID\""
fi
curl -sS "$BASE/setup/status" 2>/dev/null | grep -q '"job"' && fail "the setup wizard is still reachable"
echo "smoke test passed: $BASE"
