"""What the guided setup knows about each cloud: its command-line tool, sign-in check,
places, server sizes, how to tell a name is taken, how to delete, and plain hints for
the errors people hit most.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
from typing import Dict, List, Optional, Sequence, Tuple

Run = Tuple[int, str, str]


def run(cmd: Sequence[str], timeout: int = 60) -> Run:
    """Runs a cloud CLI command and returns (exit code, stdout, stderr); never raises.
    No keyboard input: a question the tool asks (gcloud offers to turn on an API) would
    wait unseen, so it gets end-of-input and its default answer instead."""
    try:
        p = subprocess.run(list(cmd), capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
        return p.returncode, p.stdout.strip(), p.stderr.strip()
    except FileNotFoundError:
        return 127, "", f"{cmd[0]} is not installed"
    except subprocess.TimeoutExpired:
        return 124, "", f"{cmd[0]} did not answer within {timeout} seconds"


# How to run this program again from here: pip in a cloud shell puts the voicelabel command
# in ~/.local/bin, which is often not on PATH, while python3 -m voicelabel always works.
CMD = "voicelabel" if shutil.which("voicelabel") else "python3 -m voicelabel"

CLOUDS: Dict[str, Dict] = {
    "aws": {
        "label": "AWS",
        "tool": "aws",
        "shell": "AWS CloudShell",
        "where_flag": "--region",
        "where_label": "Region",
        "size_flag": "--type",
        "sizes": {"standard": "t3.xlarge", "large": "m7i.2xlarge"},
        "places": [
            ("us-east-1", "US East (N. Virginia)"),
            ("us-west-2", "US West (Oregon)"),
            ("eu-west-1", "Europe (Ireland)"),
            ("eu-central-1", "Europe (Frankfurt)"),
            ("ap-south-1", "Asia Pacific (Mumbai)"),
            ("ap-southeast-1", "Asia Pacific (Singapore)"),
        ],
        "install": "Open AWS CloudShell: the >_ icon in the top bar of console.aws.amazon.com, then run this again there.",
        "signin": "Run this in AWS CloudShell, where you are already signed in. Or run: aws configure",
    },
    "azure": {
        "label": "Azure",
        "tool": "az",
        "shell": "Azure Cloud Shell",
        "where_flag": "--location",
        "where_label": "Location",
        "size_flag": "--size",
        "sizes": {"standard": "Standard_D4s_v5", "large": "Standard_D8s_v5"},
        "places": [
            ("eastus", "East US"),
            ("westus2", "West US 2"),
            ("westeurope", "West Europe"),
            ("northeurope", "North Europe"),
            ("centralindia", "Central India"),
            ("southeastasia", "Southeast Asia"),
        ],
        "install": "Open Azure Cloud Shell at shell.azure.com (choose Bash), then run this again there.",
        "signin": "Run: az login",
    },
    "gcp": {
        "label": "Google Cloud",
        "tool": "gcloud",
        "shell": "Google Cloud Shell",
        "where_flag": "--zone",
        "where_label": "Zone",
        "size_flag": "--machine",
        "sizes": {"standard": "e2-standard-4", "large": "e2-standard-8"},
        "places": [
            ("us-central1-a", "Iowa, US"),
            ("us-east1-b", "South Carolina, US"),
            ("europe-west1-b", "Belgium"),
            ("europe-west4-a", "Netherlands"),
            ("asia-south1-a", "Mumbai"),
            ("asia-southeast1-a", "Singapore"),
        ],
        "install": "Open Google Cloud Shell at shell.cloud.google.com, then run this again there.",
        "signin": "Run: gcloud auth login",
    },
}


def detect(env: Dict[str, str]) -> Optional[str]:
    """The cloud whose browser terminal this is, so the menu can preselect it."""
    if "CloudShell" in env.get("AWS_EXECUTION_ENV", ""):
        return "aws"
    if env.get("AZUREPS_HOST_ENVIRONMENT", "").startswith("cloud-shell") or "ACC_CLOUD" in env:
        return "azure"
    if env.get("CLOUD_SHELL") == "true":
        return "gcp"
    return None


def signed_in(cloud: str) -> Tuple[bool, str]:
    """(signed in?, who: a short account description, or the CLI's error)."""
    if cloud == "aws":
        code, o, e = run(["aws", "sts", "get-caller-identity", "--query", "Account", "--output", "text"])
        return (code == 0, f"account ending {o[-4:]}" if code == 0 else e)
    if cloud == "azure":
        code, o, e = run(["az", "account", "show", "--query", "name", "--output", "tsv"])
        return (code == 0, f"subscription {o}" if code == 0 else e)
    code, o, e = run(["gcloud", "--quiet", "auth", "list", "--filter=status:ACTIVE", "--format=value(account)"])
    return (code == 0 and bool(o), o.splitlines()[0] if code == 0 and o else (e or "no account signed in"))


def current_place(cloud: str, env: Dict[str, str]) -> Optional[str]:
    if cloud == "aws":
        return env.get("AWS_REGION") or env.get("AWS_DEFAULT_REGION") or run(["aws", "configure", "get", "region"])[1] or None
    if cloud == "gcp":
        return run(["gcloud", "--quiet", "config", "get-value", "compute/zone"])[1] or None
    return None


def gcp_project() -> Optional[str]:
    return run(["gcloud", "--quiet", "config", "get-value", "project"])[1] or None


def gcp_projects() -> List[str]:
    code, o, _ = run(["gcloud", "--quiet", "projects", "list", "--format=value(projectId)", "--limit=20"])
    return o.split() if code == 0 else []


def taken(cloud: str, name: str, where: Optional[str], project: Optional[str]) -> bool:
    """True when a deploy with this name already exists, so a second one would clash."""
    if cloud == "aws":
        cmd = ["aws", "cloudformation", "describe-stacks", "--stack-name", name] + (["--region", where] if where else [])
        return run(cmd)[0] == 0
    if cloud == "azure":
        return run(["az", "group", "exists", "--name", name])[1] == "true"
    cmd = ["gcloud", "--quiet", "compute", "instances", "describe", name, "--zone", where or "us-central1-a"] + (["--project", project] if project else [])
    return run(cmd)[0] == 0


def free_name(cloud: str, base: str, where: Optional[str], project: Optional[str]) -> Optional[str]:
    """base, or base-2 ... base-20, whichever is not taken yet; None when all are."""
    for name in [base] + [f"{base}-{n}" for n in range(2, 21)]:
        if not taken(cloud, name, where, project):
            return name
    return None


def deploy_args(cloud: str, engine: str, size: str, where: Optional[str], name: str, project: Optional[str] = None) -> List[str]:
    c = CLOUDS[cloud]
    args = ["--engine", engine, c["size_flag"], c["sizes"][size], "--name", name]
    if where:
        args += [c["where_flag"], where]
    if project:
        args += ["--project", project]
    return args


def delete_commands(cloud: str, name: str, where: Optional[str], project: Optional[str] = None) -> List[Tuple[List[str], bool]]:
    """(command, must succeed) for everything one deploy created."""
    if cloud == "aws":
        region = ["--region", where] if where else []
        return [
            (["aws", *region, "cloudformation", "delete-stack", "--stack-name", name], True),
            (["aws", *region, "cloudformation", "wait", "stack-delete-complete", "--stack-name", name], True),
        ]
    if cloud == "azure":
        return [(["az", "group", "delete", "--name", name, "--yes"], True)]
    zone = where or "us-central1-a"
    proj = ["--project", project] if project else []
    g = ["gcloud", "--quiet", *proj, "compute"]
    return [
        ([*g, "instances", "delete", name, "--zone", zone], True),
        ([*g, "addresses", "delete", name, "--region", zone.rsplit("-", 1)[0]], True),
        ([*g, "firewall-rules", "delete", name], True),
        # Made only for LiveKit, or when SSH was opened; a missing one is fine.
        ([*g, "firewall-rules", "delete", f"{name}-phone"], False),
        ([*g, "firewall-rules", "delete", f"{name}-ssh"], False),
    ]


# The errors people hit most, each with what to do. First match wins.
HINTS: List[Tuple[str, str, str]] = [
    (r"AccessDenied|UnauthorizedOperation|not authorized|AuthorizationFailed|PERMISSION_DENIED|Forbidden",
     "Your account is not allowed to create servers here.",
     "Ask whoever runs your cloud account for permission to create virtual machines, IP addresses and firewall rules, or sign in with an account that has it."),
    (r"VcpuLimitExceeded|LimitExceeded|QuotaExceeded|quota|Quota",
     "Your cloud account has reached a limit.",
     "New accounts often may run only a few vCPUs. Choose the Standard size or another region, or ask your cloud for a higher limit (search 'quotas' in its console)."),
    (r"InsufficientInstanceCapacity|ZONE_RESOURCE_POOL_EXHAUSTED|SkuNotAvailable|not available in",
     "That server size is not available in this region right now.",
     f"Run {CMD} again and pick another region or zone."),
    (r"AlreadyExists|already exists",
     "Something with this name already exists.",
     f"Run {CMD} again: it picks a free name. Or delete the old one with: {CMD} delete <name>"),
    (r"OptInRequired|PendingVerification|billing|BILLING|SubscriptionNotFound|not enabled for billing",
     "Your cloud account cannot create paid resources yet.",
     f"Add a payment method or finish account verification in your cloud's billing page, then run {CMD} again."),
    (r"ExpiredToken|expired|login|InvalidClientTokenId|reauth",
     "Your cloud sign-in has expired.",
     f"Sign in again (in a cloud browser terminal, reload the page), then run {CMD} again."),
]


def hint_for(log: str) -> Tuple[str, str]:
    for pattern, title, hint in HINTS:
        if re.search(pattern, log):
            return title, hint
    return "The setup stopped with an error.", "Read what the cloud said below. If it is unclear, open an issue at github.com/openvoiceagents/voicelabel/issues with that text (remove any keys or links)."


def environ() -> Dict[str, str]:
    return dict(os.environ)
