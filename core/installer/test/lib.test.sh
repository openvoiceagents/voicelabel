#!/bin/sh
# Tests for the installer helpers (lib.sh) and the engines' prepare hooks.
# Runs anywhere with a POSIX sh; docker and ip are stubbed.
set -eu
REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
fails=0
ok() { printf 'ok   %s\n' "$1"; }
no() { printf 'FAIL %s\n' "$1"; fails=$((fails + 1)); }
check() { if [ "$2" = "$3" ]; then ok "$1"; else no "$1: got '$2', want '$3'"; fi; }

# Every shell script parses.
for f in "$REPO/install.sh" "$REPO"/core/installer/*.sh "$REPO"/deploy/*/deploy.sh "$REPO"/engines/*/build/*.sh "$REPO"/engines/*/hooks/*; do
  case "$f" in *.md) continue ;; esac
  case "$(head -n1 "$f")" in
    *python3*) "${RB_PYTHON:-python3}" -c 'import ast, sys; ast.parse(open(sys.argv[1]).read())' "$f" 2>/dev/null || no "syntax: $f" ;;
    *bash*) bash -n "$f" 2>/dev/null || no "syntax: $f" ;;
    *) sh -n "$f" 2>/dev/null || no "syntax: $f" ;;
  esac
done
ok "shell scripts parse"

export RB_HOME="$T/home"
mkdir -p "$RB_HOME/app"
cp "$REPO/core/installer/lib.sh" "$RB_HOME/app/lib.sh"
: > "$RB_HOME/.env"
chmod 600 "$RB_HOME/.env"
. "$RB_HOME/app/lib.sh"

r="$(rand 40)"
check "rand length" "${#r}" 40
check "rand is hex" "$(rand 64 | tr -d '0-9a-f')" ""
[ "$(rand 16)" != "$(rand 16)" ] && ok "rand differs" || no "rand differs"

setenv A one
setenv B two
setenv A three
check "setenv replaces in place" "$(cat "$RB_HOME/.env")" "A=three
B=two"
setenv URL "postgres://u:p@h/db?x=1"
check "values may hold = and :" "$(getenv URL)" "postgres://u:p@h/db?x=1"
check "getenv missing is empty" "$(getenv NOPE)" ""
check "getenv does not match a prefix" "$(setenv AB x; getenv A)" "three"
keep A other
keep C first
check "keep leaves a set value" "$(getenv A)" "three"
check "keep sets a missing value" "$(getenv C)" "first"
check ".env keeps mode 600" "$(ls -l "$RB_HOME/.env" | cut -c1-10)" "-rw-------"

cat > "$T/m.json" <<'J'
{
  "id": "x",
  "upstream": { "repo": "https://example.org/r", "pinned_tag": "v1.2.3" },
  "release": 4,
  "install": { "services": "a b c" }
}
J
check "mget string" "$(mget "$T/m.json" pinned_tag)" "v1.2.3"
check "mget number" "$(mget "$T/m.json" release)" "4"
check "mget with spaces" "$(mget "$T/m.json" services)" "a b c"

# prepare hooks: secrets on first run, kept on the next; TURN config with NAT.
mkdir -p "$T/bin"
printf '#!/bin/sh\necho "docker $*" >> "%s/docker.log"\n' "$T" > "$T/bin/docker"
cat > "$T/bin/ip" <<'S'
#!/bin/sh
case "$*" in
  *"route get"*) echo "1.1.1.1 via 10.0.0.1 dev eth0 src 10.0.0.5 uid 0" ;;
  *addr*) echo "inet 10.0.0.5/24 brd 10.0.0.255 scope global eth0" ;;
esac
S
chmod +x "$T/bin/docker" "$T/bin/ip"
for hook in "$REPO"/engines/*/hooks/prepare; do
  engine="$(basename "$(dirname "$(dirname "$hook")")")"
  # Each engine starts from an empty install folder (only app/lib.sh) and a fresh log.
  find "$RB_HOME" -mindepth 1 -maxdepth 1 ! -name app -exec rm -rf {} +
  : > "$T/docker.log"
  printf 'RB_PUBLIC_IP=203.0.113.7\nRB_HOST=voice.example.com\n' > "$RB_HOME/.env"
  out="$(PATH="$T/bin:$PATH" "$hook" < /dev/null)"
  check "$engine prepare prints ok" "$out" '{"ok": true}'
  first="$(cat "$RB_HOME/.env")"
  PATH="$T/bin:$PATH" "$hook" < /dev/null > /dev/null
  check "$engine prepare keeps secrets" "$(cat "$RB_HOME/.env")" "$first"
  if [ -f "$RB_HOME/coturn/turnserver.conf" ]; then
    conf="$RB_HOME/coturn/turnserver.conf"
    check "$engine TURN behind NAT" "$(sed -n 's/^external-ip=//p' "$conf")" "203.0.113.7/10.0.0.5"
    check "$engine TURN realm" "$(sed -n 's/^realm=//p' "$conf")" "voice.example.com"
    check "$engine TURN secret" "$(sed -n 's/^static-auth-secret=//p' "$conf")" "$(getenv TURN_SECRET)"
    check "$engine TURN restarted once" "$(grep -c 'restart coturn' "$T/docker.log" 2>/dev/null || echo 0)" 1
  fi
  if [ -f "$RB_HOME/livekit/livekit.yaml" ]; then
    lk="$RB_HOME/livekit/livekit.yaml"
    check "$engine media server public IP" "$(sed -n 's/^  node_ip: //p' "$lk")" "203.0.113.7"
    check "$engine media server key" "$(sed -n "s/^  $(getenv LIVEKIT_API_KEY): //p" "$lk")" "$(getenv LIVEKIT_API_SECRET)"
    check "$engine media TCP on an open port" "$(sed -n 's/^  tcp_port: //p' "$lk")" 5349
    check "$engine wizard reaches the console" "$(getenv RB_INTERNAL_API_URL)" "http://console:3000"
    check "$engine agent token kept" "$(getenv AGENT_TOKEN | wc -c | tr -d ' ')" 65
    check "$engine SIP public IP" "$(sed -n 's/^nat_1_to_1_ip: //p' "$RB_HOME/livekit/sip.yaml")" "203.0.113.7"
    check "$engine config not world-writable" "$(find "$RB_HOME/livekit" -perm -o+w | wc -l | tr -d ' ')" 0
    check "$engine restarts only on change" "$(grep -c 'restart' "$T/docker.log" 2>/dev/null || echo 0)" 2
  fi
done

[ "$fails" -eq 0 ] || { echo "$fails failing"; exit 1; }
echo "all passed"
