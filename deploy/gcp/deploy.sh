#!/bin/sh
# Branded voice AI platform on one Compute Engine VM, from Google Cloud Shell (or
# anywhere gcloud is signed in).
# Creates the VM, a fixed public IP and the firewall rules, runs the one-line
# installer on first boot, and prints the private setup link.
#
#   curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/gcp/deploy.sh | sh
#   ... | sh -s -- [--engine dograh|livekit] [--project ID] [--zone us-central1-a] [--machine e2-standard-4] [--disk 40] [--name voice-platform] [--ssh-from CIDR]
set -eu

PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
ENGINE=dograh
ZONE=us-central1-a
MACHINE=e2-standard-4
DISK=40
NAME=voice-platform
SSH_FROM=""
INSTALLER_URL="${RB_INSTALLER_URL:-https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh}"

die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
# Progress for people, or, with RB_PROGRESS set (the voicelabel package), "@step <text>"
# and "@result <key> <value>" lines that the package draws as a checklist.
step() { if [ -n "${RB_PROGRESS:-}" ]; then echo "@step $*"; else echo "$*"; fi; }
result() { if [ -n "${RB_PROGRESS:-}" ]; then echo "@result $1 $2"; fi; }
# Waits until the server answers over HTTPS (the setup page is up), so the link works
# the moment it is shown. Gives up after 15 minutes.
wait_ready() {
  step "Installing the platform (about 4 minutes)"
  i=0
  while [ "$i" -lt 90 ]; do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$1" || true)"
    case "$code" in 2??|3??|401|403|404) [ -n "${RB_PROGRESS:-}" ] || echo; return 0 ;; esac
    [ -n "${RB_PROGRESS:-}" ] || printf '.'
    sleep 10; i=$((i + 1))
  done
  [ -n "${RB_PROGRESS:-}" ] || echo
  return 1
}
# finish <setup link> <public IP> <delete command>: reports them, waits for the platform,
# then shows the link.
finish() {
  result link "$1"; result ip "$2"; result delete "$3"
  if wait_ready "${1%%\?*}"; then up=yes; else up=no; fi
  result ready "$up"
  [ -z "${RB_PROGRESS:-}" ] || return 0
  if [ "$up" = yes ]; then printf '\nYour platform is ready. Open this private link to set it up:\n\n    %s\n\n' "$1"
  else printf '\nThe server is up but the platform is slow to start. Try this link in a few minutes:\n\n    %s\n\n' "$1"
  fi
  echo "Anyone with the link can create the admin account, so keep it to yourself."
  echo "To use your own domain, point its A record at $2 and enter it in the setup wizard."
  echo "To remove everything later: $3"
}
ready() {
  if wait_ready "${1%%\?*}"; then
    printf '\nYour platform is ready. Open this private link to set it up:\n\n    %s\n\n' "$1"
  else
    printf '\nThe server is up but the platform is slow to start. Try this link in a few minutes:\n\n    %s\n\n' "$1"
  fi
}
while [ $# -gt 0 ]; do
  case "$1" in
    --engine) ENGINE="$2"; shift 2 ;;
    --project) PROJECT="$2"; shift 2 ;;
    --zone) ZONE="$2"; shift 2 ;;
    --machine) MACHINE="$2"; shift 2 ;;
    --disk) DISK="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --ssh-from) SSH_FROM="$2"; shift 2 ;;
    -h|--help) echo "Options: --engine (dograh, livekit), --project, --zone, --machine (at least 4 vCPU and 8 GB), --disk GB, --name, --ssh-from CIDR"; exit 0 ;;
    *) die "Unknown option: $1" ;;
  esac
done
case "$ENGINE" in dograh|livekit) ;; *) die "Unknown engine: $ENGINE (dograh or livekit)" ;; esac
[ -n "$PROJECT" ] || die "No project selected. Pass --project, or run: gcloud config set project ID"
REGION="${ZONE%-*}"
TOKEN="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
g() { gcloud --project "$PROJECT" --quiet "$@"; }

step "Turning on Compute Engine in $PROJECT"
g services enable compute.googleapis.com >/dev/null

step "Reserving a fixed public IP"
g compute addresses describe "$NAME" --region "$REGION" >/dev/null 2>&1 || g compute addresses create "$NAME" --region "$REGION" >/dev/null
IP="$(g compute addresses describe "$NAME" --region "$REGION" --format 'value(address)')"

step "Opening web, HTTPS and call audio ports"
g compute firewall-rules describe "$NAME" >/dev/null 2>&1 || g compute firewall-rules create "$NAME" \
  --direction INGRESS --target-tags "$NAME" --source-ranges 0.0.0.0/0 \
  --allow tcp:80,tcp:443,udp:443,tcp:3478,udp:3478,tcp:5349,udp:5349,udp:49152-49200 >/dev/null
if [ "$ENGINE" = livekit ]; then
  step "Opening the phone ports (SIP and call audio)"
  g compute firewall-rules describe "$NAME-phone" >/dev/null 2>&1 || g compute firewall-rules create "$NAME-phone" \
    --direction INGRESS --target-tags "$NAME" --source-ranges 0.0.0.0/0 \
    --allow udp:5060,tcp:5060,udp:10000-10100 >/dev/null
fi
if [ -n "$SSH_FROM" ]; then
  g compute firewall-rules describe "$NAME-ssh" >/dev/null 2>&1 || g compute firewall-rules create "$NAME-ssh" \
    --direction INGRESS --target-tags "$NAME" --source-ranges "$SSH_FROM" --allow tcp:22 >/dev/null
fi

step "Creating the server (Ubuntu 24.04)"
STARTUP="$(mktemp)"; trap 'rm -f "$STARTUP"' EXIT
cat > "$STARTUP" <<EOF
#!/bin/sh
# Runs on every boot; the installer upgrades in place when already installed.
[ -f /opt/voice-platform/state/finished.json ] && exit 0
curl -fsSL $INSTALLER_URL | sh -s -- --yes --engine $ENGINE --setup-token $TOKEN --ip $IP
EOF
g compute instances create "$NAME" --zone "$ZONE" --machine-type "$MACHINE" \
  --image-family ubuntu-2404-lts-amd64 --image-project ubuntu-os-cloud \
  --boot-disk-size "${DISK}GB" --boot-disk-type pd-balanced \
  --address "$IP" --tags "$NAME" --shielded-secure-boot \
  --metadata-from-file startup-script="$STARTUP" >/dev/null

RULES="$NAME"
[ "$ENGINE" = livekit ] && RULES="$RULES $NAME-phone"
[ -n "$SSH_FROM" ] && RULES="$RULES $NAME-ssh"
HOST="$(printf '%s' "$IP" | tr . -).sslip.io"
finish "https://$HOST/?t=$TOKEN" "$IP" "gcloud compute instances delete $NAME --zone $ZONE; gcloud compute addresses delete $NAME --region $REGION; gcloud compute firewall-rules delete $RULES"
