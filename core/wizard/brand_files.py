"""Writes the brand volume the shared brand layer reads: brand.json, its images and the
brand admin list. Every engine's apply-brand and create-admin hooks call this, since the
layout belongs to core/runtime, not to one engine.

  python3 -I brand_files.py apply-brand < {"brand": {...}, "assets": {"logo": base64, ...}}
  python3 -I brand_files.py set-admin <user_id>
The volume is $RB_BRAND_DIR (default /data/brand); files go to the UI's user, $RB_UI_UID.
"""

import base64
import json
import os
import sys
from pathlib import Path

ASSETS = {"logo": "logo", "logo_dark": "logo-dark", "favicon": "favicon"}


def brand_dir() -> Path:
    d = Path(os.environ.get("RB_BRAND_DIR", "/data/brand"))
    d.mkdir(parents=True, exist_ok=True)
    return d


def write(path: Path, data: bytes) -> None:
    """Atomic, readable by the UI, owned by its user when we can."""
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    os.chmod(tmp, 0o644)
    if os.geteuid() == 0:
        uid = int(os.environ.get("RB_UI_UID", "1001"))
        os.chown(tmp, uid, uid)
    tmp.replace(path)


def apply_brand(req: dict) -> None:
    d = brand_dir()
    previous = {}
    try:
        previous = json.loads((d / "brand.json").read_text())
    except (OSError, ValueError):
        pass
    write(d / "brand.json", json.dumps({**previous, **req["brand"]}, indent=2).encode())
    for key, b64 in (req.get("assets") or {}).items():
        if key in ASSETS and b64:
            write(d / ASSETS[key], base64.b64decode(b64))
    if os.geteuid() == 0:
        uid = int(os.environ.get("RB_UI_UID", "1001"))
        os.chown(d, uid, uid)


def set_admin(user_id: int) -> None:
    write(brand_dir() / "brand-admins.json", json.dumps({"user_ids": [user_id]}, indent=2).encode())


def main(argv: list[str]) -> int:
    if argv[1:2] == ["apply-brand"]:
        apply_brand(json.load(sys.stdin))
    elif argv[1:2] == ["set-admin"] and len(argv) == 3 and argv[2].isdigit():
        set_admin(int(argv[2]))
    else:
        print(__doc__, file=sys.stderr)
        return 2
    print(json.dumps({"ok": True}))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
