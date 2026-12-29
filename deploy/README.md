# Deploy

Hosting the platform: the one-line installer for any Ubuntu server, and a one-line setup for each of the three big clouds. Each cloud script runs in that cloud's own browser terminal, which is free and already signed in as you. It creates the server, a fixed IP and the firewall rules in your account, and prints the private setup link. Every path ends by running the same `install.sh`.

| Where | Open | Paste |
|---|---|---|
| Any Ubuntu server | SSH | `curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh \| sudo sh` |
| AWS | [CloudShell](https://console.aws.amazon.com/cloudshell/home) | `curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/aws/deploy.sh \| sh` |
| Azure | [Cloud Shell](https://shell.azure.com) (Bash) | `curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/azure/deploy.sh \| sh` |
| Google Cloud | [Cloud Shell](https://shell.cloud.google.com/?show=terminal) | `curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/gcp/deploy.sh \| sh` |

**Guided setup instead of a line to paste:** in the same cloud terminal, run `pip install voicelabel && python3 -m voicelabel` ([PyPI](https://pypi.org/project/voicelabel/), source in [cli/](../cli/)). It asks the questions with menus, checks your sign-in and picks a free name before creating anything, runs the same scripts below, and saves the setup link so `python3 -m voicelabel status` shows it again and `python3 -m voicelabel delete` removes everything it made.

Every path installs Dograh unless you choose LiveKit: add `--engine livekit` (for example `... deploy.sh | sh -s -- --engine livekit`), or pick it in the template's Engine field.

The setup link appears after about 4 minutes on the clouds, and about a minute on your own server.

## Options

Add options after `| sh -s --`, for example `curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/aws/deploy.sh | sh -s -- --region ap-south-1`.

| Cloud | Where | Server size | Other |
|---|---|---|---|
| All | | | `--engine dograh` (default) or `--engine livekit` |
| AWS | `--region` (default: CloudShell's region) | `--type t3.xlarge` (or `m7i.xlarge`, `c7i.xlarge`, `m7i.2xlarge`) | `--disk 40`, `--name voice-platform`, `--ssh-from <your-ip>/32` |
| Azure | `--location eastus` | `--size Standard_D4s_v5` (or `Standard_D4as_v5`, `Standard_B4ms`, `Standard_D8s_v5`) | same |
| Google Cloud | `--zone us-central1-a`, `--project` | `--machine e2-standard-4` | same |

To remove everything later, each script prints its one delete command: delete the stack (AWS), the resource group (Azure), or the VM, address and firewall rules (Google Cloud).

## Without a terminal

- **AWS:** CloudFormation → Create stack → With new resources → **Upload a template file**, pick [aws/template.yaml](aws/template.yaml), then open **Outputs → SetupLink**. The CloudShell line above needs no S3 either: it sends the template as text. Only a clickable Launch Stack button would need one, because CloudFormation's quick-create link accepts templates from S3 alone, so there is none.
- **Google Cloud:** [Open in Cloud Shell](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https%3A%2F%2Fgithub.com%2Fopenvoiceagents%2Fvoicelabel&cloudshell_tutorial=deploy%2Fgcp%2Ftutorial.md&show=terminal) copies this repository into your Cloud Shell and shows [gcp/tutorial.md](gcp/tutorial.md) beside the terminal: pick a project, then click to run the deploy command.
- **Azure:** [Deploy to Azure](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Fopenvoiceagents%2Fvoicelabel%2Fmain%2Fdeploy%2Fazure%2Fazuredeploy.json) opens [azure/azuredeploy.json](azure/azuredeploy.json) in the portal; the setup link is under the deployment's **Outputs**.

## What each cloud setup creates

One VM (Ubuntu 24.04, 4 vCPU and 16 GB by default, 40 GB disk), a fixed public IP, and firewall rules for:

| Port | Why |
|---|---|
| TCP 80, TCP/UDP 443 | the website, HTTPS certificate issuance, HTTP/3 |
| TCP/UDP 3478, 5349 | TURN, so calls connect through strict networks |
| UDP 49152–49200 | call audio relay |
| TCP/UDP 5060, UDP 10000–10100 | LiveKit only: SIP and call audio from a phone carrier |

SSH stays closed unless you give your network (`SshFrom`, `sshFrom`, `--ssh-from`). The setup token comes from the template (the stack id on AWS, a random value on Azure and GCP), so only people who can read the deployment's outputs can open the setup link.

The address starts as `<ip>.sslip.io` with a real HTTPS certificate. To use your domain, point its A record at the public IP shown in the outputs and enter it in the setup wizard.

## Upgrading

Run the installer again on the server: from SSH, or without SSH through EC2 Instance Connect / Systems Manager (AWS), Run command (Azure) or the browser SSH button (GCP).

## Files

| Path | What |
|---|---|
| `aws/template.yaml` | CloudFormation stack |
| `aws/deploy.sh` | CloudShell script: creates the stack from `template.yaml` and prints the setup link |
| `azure/deploy.sh` | Cloud Shell script: deploys `azuredeploy.json` into a new resource group and prints the setup link |
| `azure/azuredeploy.json` | ARM template, used by the script and the Deploy to Azure button |
| `gcp/tutorial.md` | the steps the Open in Cloud Shell button shows |
| `gcp/deploy.sh` | Cloud Shell script: creates the VM, address and firewall rules with `gcloud` and prints the setup link |
