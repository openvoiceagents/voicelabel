#!/bin/sh
# Runs every test suite and the security scan: npm test. Needs Node 22.18+ and Python 3.10+; no network.
set -eu
cd "$(dirname "$0")/.."
PY="${RB_PYTHON:-$(for p in python3.13 python3.12 python3.11 python3.10 python3; do
  command -v "$p" >/dev/null && "$p" -c 'import sys; assert sys.version_info >= (3, 10)' 2>/dev/null && { echo "$p"; break; }; done)}"
[ -n "$PY" ] || { echo "Python 3.10 or newer is needed (set RB_PYTHON)."; exit 1; }

echo "== Node: codemod and runtime"
node --import ./core/runtime/next/test/resolve-ts.mjs --test core/codemod/test/*.test.mjs core/runtime/next/test/*.test.mjs core/security/test/*.test.mjs engines/*/test/*.test.mjs
echo "== Python: backend codemod, guard, wizard, engines"
"$PY" -m unittest discover -s core/codemod/test -p 'test_*.py'
"$PY" -m unittest discover -s core/wizard/test -p 'test_*.py'
for d in engines/*/test; do
  if ls "$d"/test_*.py >/dev/null 2>&1; then "$PY" -m unittest discover -s "$d" -p 'test_*.py'; fi
done
echo "== Python: the voicelabel package (guided cloud setup)"
PYTHONPATH=cli "$PY" -m unittest discover -s cli/test -p 'test_*.py'
echo "== Security: secrets, risky code, open console routes"
node core/security/scan.mjs
echo "== Shell: installer helpers and hooks"
RB_PYTHON="$PY" sh core/installer/test/lib.test.sh
