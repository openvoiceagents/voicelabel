#!/bin/sh
# Background half of the installer. Started by install.sh; logs to state/install.log.
#   1. pulls and starts the platform, reporting progress to the wizard
#   2. waits for the wizard to apply the brand and create the admin (state/setup.json)
#   3. moves to the owner's domain if they gave one and its DNS points here
#   4. closes public signup, switches the proxy from the wizard to the platform
set -eu
cd "$RB_HOME"
. app/lib.sh
ENGINE="$(getenv RB_ENGINE)"
HOOKS="app/engines/$ENGINE/hooks"
SERVICES="$(mget app/engine.json services)"
HEALTH="$(mget app/engine.json health_service)"

log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }
progress() { printf '{"phase": "%s", "message": "%s"}\n' "$1" "$2" > state/progress.json.tmp && mv state/progress.json.tmp state/progress.json; }
fail() { log "FAILED: $*"; progress failed "$*"; exit 1; }

# One finisher at a time: a re-run of the installer must not start a second one.
if [ -f state/finisher.pid ] && kill -0 "$(cat state/finisher.pid)" 2>/dev/null; then
  log "finisher already running (pid $(cat state/finisher.pid)); not starting another"
  exit 0
fi
echo $$ > state/finisher.pid
trap 'rm -f state/finisher.pid' EXIT
log "finisher started"
if [ "${RB_NO_PULL:-0}" != 1 ]; then
  progress pulling "Downloading the platform (usually 2 to 3 minutes)."
  docker compose pull --quiet $SERVICES || fail "Could not download the platform images. Check the server's internet access and re-run the installer."
fi
progress starting "Starting the platform."
log "starting platform"
docker compose up -d $SERVICES || fail "The platform did not start. See state/install.log."

i=0
while :; do
  st="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q "$HEALTH")" 2>/dev/null || echo starting)"
  [ "$st" = healthy ] && break
  i=$((i + 1)); [ "$i" -gt 180 ] && fail "The platform ($HEALTH) did not become healthy within 15 minutes."
  sleep 5
done
progress ready "The platform is running."
log "platform healthy; waiting for the wizard"

while [ ! -f state/setup.json ]; do sleep 2; done
log "wizard finished; finalizing"

DOMAIN="$(sed -n 's/.*"domain": *"\([^"]*\)".*/\1/p' state/setup.json)"
NOTE=""
if [ -n "$DOMAIN" ]; then
  IP="$(getenv RB_PUBLIC_IP)"
  RESOLVED="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '{print $1}' | sort -u | tr '\n' ' ')"
  if printf ' %s ' "$RESOLVED" | grep -q " $IP "; then
    log "moving to $DOMAIN"
    case "$(getenv RB_SITE)" in http://*) SITE="http://$DOMAIN"; URL="http://$DOMAIN" ;; *) SITE="$DOMAIN"; URL="https://$DOMAIN" ;; esac
    setenv RB_HOST "$DOMAIN"; setenv RB_SITE "$SITE"; setenv RB_PUBLIC_URL "$URL"
    RB_HOME="$RB_HOME" "$HOOKS/prepare" </dev/null >/dev/null
    docker compose up -d $(mget app/engine.json domain_restart) >/dev/null
  else
    NOTE="$DOMAIN does not point to $IP yet, so the platform stays at $(getenv RB_HOST). When DNS is ready, run the installer again with --domain $DOMAIN."
    log "$NOTE"
  fi
fi

printf '{}' | RB_HOME="$RB_HOME" RB_COMPOSE="docker compose" "$HOOKS/close-signup" >/dev/null || fail "Could not close public signup."
log "signup closed"

# Tell the wizard page where to go, give it time to read that, then switch the proxy.
printf '{"url": "%s", "image_tag": "%s", "note": "%s"}\n' "$(getenv RB_PUBLIC_URL)" "$(getenv RB_IMAGE_TAG)" "$NOTE" > state/finished.json
sleep 8
use_caddyfile platform.Caddyfile
docker compose --profile setup rm -sf wizard >/dev/null 2>&1 || true
rm -f state/setup-url
log "done: $(getenv RB_PUBLIC_URL)"
