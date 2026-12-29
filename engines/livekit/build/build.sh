#!/usr/bin/env bash
# Builds LiveKit's images: the console (from the codemod output), the agent program and
# the setup wizard.
#   engines/livekit/build/build.sh [--save images.tar]
# Image names: ${RB_REGISTRY:-local}/{livekit-console,livekit-agent,setup-wizard}:<upstream>-rb.<release>
# (both from engine.json); the build line ends with the tag, which CI reads. The media and
# phone servers are LiveKit's own images.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
tree="${RB_TREE:-$repo/.work/livekit-rb}"
read -r upstream release < <(python3 -c 'import json,sys;m=json.load(open(sys.argv[1]));print(m["upstream"]["pinned_tag"].removeprefix("v"),m["release"])' "$here/../engine.json")
reg="${RB_REGISTRY:-local}"
tag="$upstream-rb.$release"

[[ -f "$tree/console/package.json" ]] || { echo "No codemod output at $tree. Run: npm run rebrand -- livekit" >&2; exit 1; }
mkdir -p "$tree/console/rb-licenses" && cp "$repo/LICENSE" "$repo/NOTICE" "$repo/THIRD_PARTY_NOTICES.md" "$tree/console/rb-licenses/"
# The build context leaves out installed packages, build output and local data.
printf 'node_modules\n.next\n*.db\n*.db-*\n' > "$tree/console/.dockerignore"

docker build -f "$here/Dockerfile.console" -t "$reg/livekit-console:$tag" "$tree/console"
docker build -f "$here/Dockerfile.agent" -t "$reg/livekit-agent:$tag" "$repo"
docker build -f "$repo/core/wizard/Dockerfile" -t "$reg/setup-wizard:$tag" "$repo"
echo "built $reg/livekit-console:$tag, $reg/livekit-agent:$tag and $reg/setup-wizard:$tag"

if [[ "${1:-}" == "--save" ]]; then
  docker save -o "$2" "$reg/livekit-console:$tag" "$reg/livekit-agent:$tag" "$reg/setup-wizard:$tag"
  echo "saved to $2"
fi
