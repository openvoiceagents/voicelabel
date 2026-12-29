# Shared helpers for install.sh, finish.sh and engine hooks. Source it with
# RB_HOME set; every function works on "$RB_HOME/.env" (mode 600).

rand() { head -c 64 /dev/urandom | od -An -tx1 | tr -d ' \n' | cut -c1-"$1"; }

getenv() { sed -n "s/^$1=//p" "$RB_HOME/.env" | head -n1; }

setenv() {  # setenv KEY VALUE: replace or append, keeping the file's mode
  _tmp="$(mktemp)"
  awk -v k="$1" -v v="$2" 'BEGIN{FS=OFS="="} $1==k {print k "=" v; f=1; next} {print} END{if(!f) print k "=" v}' \
    "$RB_HOME/.env" > "$_tmp"
  cat "$_tmp" > "$RB_HOME/.env"
  rm -f "$_tmp"
}

keep() { [ -n "$(getenv "$1")" ] || setenv "$1" "$2"; }  # set only when missing (first install)

# Address this machine uses to reach the internet: the private IP behind cloud NAT.
local_ip() { ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' | head -n1; }

# Manifest value: mget FILE KEY (flat string and number fields only).
mget() { sed -n "s/.*\"$2\"[[:space:]]*:[[:space:]]*\"\{0,1\}\([^\",}]*\)\"\{0,1\}.*/\1/p" "$1" | head -n1; }

# Point the proxy at a Caddyfile in app/ and reload it.
use_caddyfile() {
  cp "$RB_HOME/app/$1" "$RB_HOME/caddy/Caddyfile"
  docker compose up -d caddy >/dev/null 2>&1
  docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 || docker compose restart caddy >/dev/null
}
