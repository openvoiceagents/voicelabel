#!/bin/sh
# One-line installer for a branded voice AI platform.
#
#   curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh
#
# Checks the machine, installs Docker if needed (after asking), writes every secret,
# starts the setup wizard within seconds and prints its link. The platform itself
# downloads in the background while you fill in the wizard.
#
# Re-running it on an installed server upgrades in place; branding and data are kept.
#
# Options (after `sh -s --` when piping):
#   --engine <id>        platform to install (default: dograh)
#   --dir <path>         install directory (default: /opt/voice-platform)
#   --domain <name>      use this domain instead of <ip>.sslip.io (DNS must point here)
#   --images-from <tar>  load images from a file instead of pulling (with --registry local)
#   --registry <prefix>  image registry prefix
#   --no-pull            use images already on this machine (offline installs)
#   --tls internal|off   testing only: self-signed certificate, or plain HTTP
#   --ip <address>       public IP, when detection gets it wrong
#   --setup-token <t>    use this setup link token (cloud templates pass their own;
#                        16-128 letters, digits, - or _). Default: random.
#   --yes                do not ask before installing Docker
#   --force              continue when the machine is below the requirements
set -eu

ENGINE=dograh
RB_HOME=/opt/voice-platform
DOMAIN=""
IMAGES_FROM=""
REGISTRY="${RB_REGISTRY:-ghcr.io/openvoiceagents/voicelabel}"
TLS=auto
PUBLIC_IP=""
ASSUME_YES=0
FORCE=0
NO_PULL=0
SETUP_TOKEN=""
SOURCE="${RB_SOURCE:-}"          # local checkout to install from (development)
REPO_TARBALL="${RB_TARBALL:-https://github.com/openvoiceagents/voicelabel/archive/refs/heads/main.tar.gz}"

say() { printf '%s\n' "$*"; }
step() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\033[31mError:\033[0m %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --engine) ENGINE="$2"; shift 2 ;;
    --dir) RB_HOME="$2"; shift 2 ;;
    --domain) DOMAIN="$2"; shift 2 ;;
    --images-from) IMAGES_FROM="$2"; shift 2 ;;
    --registry) REGISTRY="$2"; shift 2 ;;
    --tls) TLS="$2"; shift 2 ;;
    --ip) PUBLIC_IP="$2"; shift 2 ;;
    --setup-token) SETUP_TOKEN="$2"; shift 2 ;;
    --no-pull) NO_PULL=1; shift ;;
    --yes|-y) ASSUME_YES=1; shift ;;
    --force) FORCE=1; shift ;;
    -h|--help) sed -n '2,24p' "$0" 2>/dev/null || true; exit 0 ;;
    *) die "Unknown option: $1" ;;
  esac
done

[ "$(id -u)" -eq 0 ] || die "Run as root: curl -fsSL <install-url> | sudo sh"
case "$TLS" in auto|internal|off) ;; *) die "--tls must be auto, internal or off" ;; esac
if [ -n "$SETUP_TOKEN" ] && ! printf '%s' "$SETUP_TOKEN" | grep -Eq '^[A-Za-z0-9_-]{16,128}$'; then
  die "--setup-token must be 16 to 128 letters, digits, - or _"
fi

ask() {  # ask "question" -> 0 for yes. Reads the terminal, since stdin is the script.
  [ "$ASSUME_YES" -eq 1 ] && return 0
  [ -r /dev/tty ] || die "$1 Re-run with --yes to agree without a prompt."
  printf '%s [Y/n] ' "$1" > /dev/tty
  read -r a < /dev/tty || a=n
  case "$a" in ""|y|Y|yes|Yes) return 0 ;; *) return 1 ;; esac
}

# ---------------------------------------------------------------- source files
step "Getting the installer files"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
if [ -n "$SOURCE" ]; then
  SRC="$SOURCE"
else
  command -v curl >/dev/null || die "curl is required."
  curl -fsSL "$REPO_TARBALL" | tar -xz -C "$WORK" || die "Could not download $REPO_TARBALL"
  SRC="$(find "$WORK" -mindepth 1 -maxdepth 1 -type d | head -n1)"
fi
[ -f "$SRC/engines/$ENGINE/engine.json" ] || die "Unknown engine: $ENGINE"
MANIFEST="$SRC/engines/$ENGINE/engine.json"
. "$SRC/core/installer/lib.sh"
NEED_CPU="$(mget "$MANIFEST" vcpu)"; NEED_RAM="$(mget "$MANIFEST" ram_gb)"
UPSTREAM="$(mget "$MANIFEST" pinned_tag | sed 's/^\([a-z]*-\)\{0,1\}v//')"
IMAGE_TAG="${RB_IMAGE_TAG:-$UPSTREAM-rb.$(mget "$MANIFEST" release)}"

# ---------------------------------------------------------------- machine checks
step "Checking this machine"
if [ -r /etc/os-release ]; then . /etc/os-release; fi
case "${ID:-}" in
  ubuntu|debian) say "  OS: ${PRETTY_NAME:-$ID}" ;;
  *) [ "$FORCE" -eq 1 ] || die "Ubuntu or Debian is required (found: ${PRETTY_NAME:-unknown}). Use --force to try anyway." ;;
esac
CPU="$(nproc 2>/dev/null || echo 0)"
RAM_GB="$(awk '/MemTotal/ {printf "%d", ($2/1024/1024)+0.5}' /proc/meminfo 2>/dev/null || echo 0)"
say "  CPU: $CPU (needs $NEED_CPU)   RAM: ${RAM_GB} GB (needs $NEED_RAM)"
if [ "$CPU" -lt "$NEED_CPU" ] || [ "$RAM_GB" -lt "$NEED_RAM" ]; then
  [ "$FORCE" -eq 1 ] || die "This server is smaller than the platform needs. Use --force to install anyway."
  say "  Continuing below the requirements (--force)."
fi
FRESH=1
[ -f "$RB_HOME/state/finished.json" ] && FRESH=0
if [ "$FRESH" -eq 1 ] && command -v ss >/dev/null; then
  for p in 80 443; do
    if ss -ltnH "sport = :$p" 2>/dev/null | grep -q .; then
      [ -f "$RB_HOME/.env" ] || die "Port $p is already in use. Stop the program using it, then re-run."
    fi
  done
fi

# ---------------------------------------------------------------- docker
step "Checking Docker"
if ! command -v docker >/dev/null 2>&1; then
  ask "Docker is not installed. Install it now with Docker's official script (get.docker.com)?" || die "Docker is required."
  curl -fsSL https://get.docker.com | sh >/dev/null || die "Docker install failed."
fi
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is required (docker compose). Install the docker-compose-plugin package."
docker info >/dev/null 2>&1 || die "Docker is installed but not running."
say "  $(docker --version)"

# ---------------------------------------------------------------- files and secrets
step "Writing configuration to $RB_HOME"
mkdir -p "$RB_HOME/app" "$RB_HOME/state" "$RB_HOME/caddy"
chmod 700 "$RB_HOME/state"
rm -rf "$RB_HOME/app/engines"; mkdir -p "$RB_HOME/app/engines/$ENGINE"
cp "$SRC/core/installer/compose.yaml" "$RB_HOME/core.compose.yaml"
cp "$SRC/core/installer/finish.sh" "$SRC/core/installer/lib.sh" "$SRC/core/installer/setup.Caddyfile" "$RB_HOME/app/"
cp "$SRC/engines/$ENGINE/compose.yaml" "$RB_HOME/engine.compose.yaml"
cp "$SRC/engines/$ENGINE/Caddyfile" "$RB_HOME/app/platform.Caddyfile"
cp "$MANIFEST" "$RB_HOME/app/engine.json"
cp -R "$SRC/engines/$ENGINE/hooks" "$RB_HOME/app/engines/$ENGINE/hooks"
chmod 755 "$RB_HOME/app/finish.sh" "$RB_HOME/app/engines/$ENGINE/hooks/"*

touch "$RB_HOME/.env"; chmod 600 "$RB_HOME/.env"
keep RB_SETUP_TOKEN "${SETUP_TOKEN:-$(rand 32)}"

# Address
if [ -z "$PUBLIC_IP" ]; then PUBLIC_IP="$(getenv RB_PUBLIC_IP)"; fi
if [ -z "$PUBLIC_IP" ]; then
  PUBLIC_IP="$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || true)"
  [ -n "$PUBLIC_IP" ] || PUBLIC_IP="$(local_ip)"
fi
[ -n "$PUBLIC_IP" ] || die "Could not detect this server's public IP. Pass it with --ip."
HOST="$(getenv RB_HOST)"
[ -n "$DOMAIN" ] && HOST="$DOMAIN"
[ -n "$HOST" ] || HOST="$(printf '%s' "$PUBLIC_IP" | tr . -).sslip.io"
case "$TLS" in
  off) SITE="http://$HOST"; URL="http://$HOST"; TLS_DIRECTIVE="" ;;
  internal) SITE="$HOST"; URL="https://$HOST"; TLS_DIRECTIVE="tls internal" ;;
  *) SITE="$HOST"; URL="https://$HOST"; TLS_DIRECTIVE="" ;;
esac
setenv RB_PUBLIC_IP "$PUBLIC_IP"
setenv RB_HOST "$HOST"
setenv RB_SITE "$SITE"
setenv RB_PUBLIC_URL "$URL"
setenv RB_TLS_DIRECTIVE "$TLS_DIRECTIVE"
setenv RB_ENGINE "$ENGINE"
setenv RB_REGISTRY "$REGISTRY"
setenv RB_IMAGE_TAG "$IMAGE_TAG"
setenv RB_WIZARD_IMAGE "$(getenv RB_REGISTRY)/setup-wizard:$IMAGE_TAG"
# One Docker project per install folder, so two installs (--dir) never share containers or data.
keep COMPOSE_PROJECT_NAME "$(basename "$RB_HOME" | tr 'A-Z' 'a-z' | tr -c 'a-z0-9_\n-' -)"
setenv COMPOSE_FILE "core.compose.yaml:engine.compose.yaml"
say "  Address: $URL"

RB_HOME="$RB_HOME" "$RB_HOME/app/engines/$ENGINE/hooks/prepare" </dev/null >/dev/null || die "Could not prepare the $ENGINE settings."

cd "$RB_HOME"
if [ -n "$IMAGES_FROM" ]; then
  step "Loading images from $IMAGES_FROM"
  docker load -i "$IMAGES_FROM" >/dev/null || die "Could not load $IMAGES_FROM"
  NO_PULL=1
fi

# ---------------------------------------------------------------- upgrade path
if [ "$FRESH" -eq 0 ]; then
  step "Upgrading the installed platform"
  OLD="$(sed -n 's/.*"image_tag": *"\([^"]*\)".*/\1/p' state/finished.json)"
  [ "$NO_PULL" -eq 1 ] || docker compose pull --quiet
  printf '{"from": "%s", "to": "%s"}' "$OLD" "$IMAGE_TAG" | RB_HOME="$RB_HOME" RB_COMPOSE="docker compose" "app/engines/$ENGINE/hooks/upgrade" >/dev/null
  sed -i "s/\"image_tag\": *\"[^\"]*\"/\"image_tag\": \"$IMAGE_TAG\"/" state/finished.json
  use_caddyfile platform.Caddyfile
  step "Done. Your platform: $URL"
  exit 0
fi

# ---------------------------------------------------------------- start setup
step "Starting the setup wizard"
cp app/setup.Caddyfile caddy/Caddyfile
[ "$NO_PULL" -eq 1 ] || docker compose --profile setup pull --quiet caddy wizard
docker compose --profile setup up -d caddy wizard >/dev/null 2>"$WORK/compose.log" || { cat "$WORK/compose.log" >&2; die "Could not start the setup wizard."; }
RUNNING=0
if [ -f state/finisher.pid ] && kill -0 "$(cat state/finisher.pid)" 2>/dev/null; then RUNNING=1; fi
[ "$RUNNING" -eq 1 ] || printf '{"phase": "pulling", "message": "Downloading the platform (usually 2 to 3 minutes)."}\n' > state/progress.json
[ "$RUNNING" -eq 1 ] || rm -f state/setup.json
[ "$RUNNING" -eq 1 ] || nohup env RB_HOME="$RB_HOME" RB_ENGINE="$ENGINE" RB_NO_PULL="$NO_PULL" sh app/finish.sh >> state/install.log 2>&1 &

SETUP_URL="$URL/?t=$(getenv RB_SETUP_TOKEN)"
printf '%s\n' "$SETUP_URL" > state/setup-url; chmod 600 state/setup-url

printf '\n\033[1;32mOpen this link to set up your platform:\033[0m\n\n    %s\n\n' "$SETUP_URL"
say "The link is private: anyone with it can create the admin account."
say "The platform keeps downloading in the background. Progress: sudo tail -f $RB_HOME/state/install.log"
[ "$TLS" = auto ] && say "If the page does not load yet, wait a few seconds while the HTTPS certificate is issued."
exit 0
