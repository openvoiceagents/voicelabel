#!/usr/bin/env bash
# Builds the rebranded images from the codemod output.
#   engines/dograh/build/build.sh [--save images.tar]
# Image names: ${RB_REGISTRY:-local}/{dograh-api,dograh-ui,setup-wizard}:<upstream>-rb.<release>
# (both from engine.json). It prints the tag as its last line.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
tree="${RB_TREE:-$repo/.work/dograh-rb}"
read -r upstream release < <(python3 -c 'import json,sys;m=json.load(open(sys.argv[1]));print(m["upstream"]["pinned_tag"].removeprefix("dograh-v"),m["release"])' "$here/../engine.json")
reg="${RB_REGISTRY:-local}"
tag="$upstream-rb.$release"

[[ -f "$tree/ui/package.json" && -d "$tree/api" ]] || { echo "No codemod output at $tree. Run: npm run rebrand -- dograh" >&2; exit 1; }
[[ -f "$tree/LICENSE" ]] || cp "$repo/.work/dograh/LICENSE" "$tree/LICENSE"
mkdir -p "$tree/rb-licenses" && cp "$repo/LICENSE" "$repo/NOTICE" "$repo/THIRD_PARTY_NOTICES.md" "$tree/rb-licenses/"
# The build context leaves out installed packages and build output.
printf 'ui/node_modules\nui/.next\n**/__pycache__\napi/tests\n' > "$tree/.dockerignore"

# CI builds the UI with its own buildx builder (RB_UI_BUILDER) so it can keep the installed
# packages (the deps stage) in the GitHub Actions cache under RB_UI_CACHE_SCOPE. Only that
# stage is stored: it changes with the lock file, while the compile stage changes on every
# commit. (Starting the compile from Next.js's cache was tried: on CI it compiled slower.)
ui=(build)
load=()
ui_cache=()
if [[ -n "${RB_UI_BUILDER:-}" ]]; then ui=(buildx build --builder "$RB_UI_BUILDER"); load=(--load); fi
if [[ -n "${RB_UI_BUILDER:-}" && -n "${RB_UI_CACHE_SCOPE:-}" ]]; then
  ui_cache=(--cache-from "type=gha,scope=$RB_UI_CACHE_SCOPE")
  docker "${ui[@]}" "${ui_cache[@]}" --cache-to "type=gha,mode=max,scope=$RB_UI_CACHE_SCOPE" \
    --target deps --output type=cacheonly -f "$here/Dockerfile.ui" "$tree"
fi

docker build -f "$here/Dockerfile.api" --build-arg UPSTREAM_TAG="$upstream" -t "$reg/dograh-api:$tag" "$tree"
docker "${ui[@]}" ${load[@]+"${load[@]}"} ${ui_cache[@]+"${ui_cache[@]}"} -f "$here/Dockerfile.ui" -t "$reg/dograh-ui:$tag" "$tree"
docker build -f "$repo/core/wizard/Dockerfile" -t "$reg/setup-wizard:$tag" "$repo"
echo "built $reg/dograh-api:$tag, $reg/dograh-ui:$tag and $reg/setup-wizard:$tag"

if [[ "${1:-}" == "--save" ]]; then
  docker save -o "$2" "$reg/dograh-api:$tag" "$reg/dograh-ui:$tag" "$reg/setup-wizard:$tag"
  echo "saved to $2"
fi
