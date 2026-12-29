#!/bin/sh
# Branded voice AI platform on one EC2 instance, from AWS CloudShell (or anywhere
# the AWS CLI is signed in). Creates a CloudFormation stack from template.yaml in
# this folder: the instance, a fixed public IP and the firewall rules. The
# installer runs on first boot; this script waits and prints the setup link.
#
#   curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/aws/deploy.sh | sh
#   ... | sh -s -- [--engine dograh|livekit] [--region ap-south-1] [--type t3.xlarge] [--disk 40] [--name voice-platform] [--ssh-from CIDR]
set -eu

REGION="${AWS_REGION:-$(aws configure get region 2>/dev/null || true)}"
ENGINE=dograh
TYPE=t3.xlarge
DISK=40
NAME=voice-platform
SSH_FROM=""
TEMPLATE_URL="${RB_TEMPLATE_URL:-https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/aws/template.yaml}"

die() { printf 'Error: %s\n' "$*" >&2; exit 1; }
while [ $# -gt 0 ]; do
  case "$1" in
    --engine) ENGINE="$2"; shift 2 ;;
    --region) REGION="$2"; shift 2 ;;
    --type) TYPE="$2"; shift 2 ;;
    --disk) DISK="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --ssh-from) SSH_FROM="$2"; shift 2 ;;
    -h|--help) echo "Options: --engine (dograh, livekit), --region, --type (t3.xlarge, m7i.xlarge, c7i.xlarge, m7i.2xlarge), --disk GiB, --name, --ssh-from CIDR"; exit 0 ;;
    *) die "Unknown option: $1" ;;
  esac
done
case "$ENGINE" in dograh|livekit) ;; *) die "Unknown engine: $ENGINE (dograh or livekit)" ;; esac
[ -n "$REGION" ] || die "No region set. Pass --region, e.g. --region us-east-1"
command -v aws >/dev/null || die "The AWS CLI is needed. Run this in AWS CloudShell (the terminal icon at the top of the AWS console)."

# The template text goes to CloudFormation directly, so nothing is hosted in S3.
TEMPLATE="$(mktemp)"; trap 'rm -f "$TEMPLATE"' EXIT
HERE="$(dirname "$0")"
if [ -f "$HERE/template.yaml" ]; then cp "$HERE/template.yaml" "$TEMPLATE"
else curl -fsSL "$TEMPLATE_URL" -o "$TEMPLATE" || die "Could not download $TEMPLATE_URL"
fi

a() { aws --region "$REGION" "$@"; }
echo "Creating stack $NAME in $REGION ($ENGINE, $TYPE, ${DISK} GB disk)"
a cloudformation create-stack --stack-name "$NAME" --template-body "file://$TEMPLATE" \
  --parameters ParameterKey=Engine,ParameterValue="$ENGINE" \
               ParameterKey=InstanceType,ParameterValue="$TYPE" \
               ParameterKey=DiskSizeGiB,ParameterValue="$DISK" \
               ParameterKey=SshFrom,ParameterValue="$SSH_FROM" >/dev/null

echo "Waiting for the server (about 3 minutes)"
if ! a cloudformation wait stack-create-complete --stack-name "$NAME"; then
  echo "The stack failed. First error:" >&2
  a cloudformation describe-stack-events --stack-name "$NAME" --output text \
    --query "StackEvents[?ResourceStatus=='CREATE_FAILED'] | [-1].[LogicalResourceId, ResourceStatusReason]" >&2
  die "delete it with: aws cloudformation delete-stack --region $REGION --stack-name $NAME"
fi

out() { a cloudformation describe-stacks --stack-name "$NAME" --output text --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue"; }
printf '\nServer created. In about 3 more minutes, open this private link to set up your platform:\n\n    %s\n\n' "$(out SetupLink)"
echo "Anyone with the link can create the admin account, so keep it to yourself."
echo "To use your own domain, point its A record at $(out PublicIp) and enter it in the setup wizard."
echo "To remove everything later: aws cloudformation delete-stack --region $REGION --stack-name $NAME"
