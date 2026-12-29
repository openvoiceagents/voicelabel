#!/bin/sh
# Branded voice AI platform on one Azure VM, from Azure Cloud Shell (or anywhere the
# Azure CLI is signed in). Deploys azuredeploy.json from this folder into a new
# resource group: the VM, a fixed public IP and the firewall rules. The installer
# runs on first boot; this script prints the setup link.
#
#   curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/azure/deploy.sh | sh
#   ... | sh -s -- [--engine dograh|livekit] [--location centralindia] [--size Standard_D4s_v5] [--disk 40] [--name voice-platform] [--ssh-from CIDR]
set -eu

ENGINE=dograh
LOCATION=eastus
SIZE=Standard_D4s_v5
DISK=40
NAME=voice-platform
SSH_FROM=""
TEMPLATE_URL="${RB_TEMPLATE_URL:-https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/azure/azuredeploy.json}"

die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
while [ $# -gt 0 ]; do
  case "$1" in
    --engine) ENGINE="$2"; shift 2 ;;
    --location) LOCATION="$2"; shift 2 ;;
    --size) SIZE="$2"; shift 2 ;;
    --disk) DISK="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --ssh-from) SSH_FROM="$2"; shift 2 ;;
    -h|--help) echo "Options: --engine (dograh, livekit), --location, --size (Standard_D4s_v5, Standard_D4as_v5, Standard_B4ms, Standard_D8s_v5), --disk GB, --name, --ssh-from CIDR"; exit 0 ;;
    *) die "Unknown option: $1" ;;
  esac
done
case "$ENGINE" in dograh|livekit) ;; *) die "Unknown engine: $ENGINE (dograh or livekit)" ;; esac
command -v az >/dev/null || die "The Azure CLI is needed. Run this in Azure Cloud Shell (the terminal icon at the top of the Azure portal)."
az account show >/dev/null 2>&1 || die "Not signed in. Run: az login"

TEMPLATE="$(mktemp)"; trap 'rm -f "$TEMPLATE"' EXIT
HERE="$(dirname "$0")"
if [ -f "$HERE/azuredeploy.json" ]; then cp "$HERE/azuredeploy.json" "$TEMPLATE"
else curl -fsSL "$TEMPLATE_URL" -o "$TEMPLATE" || die "Could not download $TEMPLATE_URL"
fi

echo "Creating resource group $NAME in $LOCATION ($ENGINE, $SIZE, ${DISK} GB disk)"
az group create --name "$NAME" --location "$LOCATION" --output none

echo "Creating the server (about 3 minutes)"
az deployment group create --resource-group "$NAME" --name "$NAME" --template-file "$TEMPLATE" \
  --parameters engine="$ENGINE" vmSize="$SIZE" diskSizeGB="$DISK" sshFrom="$SSH_FROM" --output none \
  || die "the deployment failed (see Deployments in resource group $NAME). Delete it with: az group delete --name $NAME"

out() { az deployment group show --resource-group "$NAME" --name "$NAME" --query "properties.outputs.$1.value" --output tsv; }
printf '\nServer created. In about 3 more minutes, open this private link to set up your platform:\n\n    %s\n\n' "$(out setupLink)"
echo "Anyone with the link can create the admin account, so keep it to yourself."
echo "To use your own domain, point its A record at $(out publicIp) and enter it in the setup wizard."
echo "To remove everything later: az group delete --name $NAME"
