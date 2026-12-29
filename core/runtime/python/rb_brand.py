"""Runtime brand for Python backends (white-label).

Copied into the upstream backend by the engine codemod. User-facing strings that
named the upstream product are wrapped in ``rb_text(...)``, which swaps in the
brand name read from ``$RB_BRAND_DIR/brand.json`` (cached for a few seconds).
Standard library only, so it is safe to import from anywhere.
"""

from __future__ import annotations

import json
import os
import re
import time

_BRAND_DIR = os.getenv("RB_BRAND_DIR", "/data/brand")
_TTL = 5.0
_DEFAULT_NAME = "Voice Platform"
_cache: tuple[float, str] | None = None

# Set by the codemod: the upstream product name as a whole word.
UPSTREAM_NAME = re.compile(r"\b__RB_UPSTREAM_NAME__\b")


def brand_name() -> str:
    global _cache
    now = time.monotonic()
    if _cache and now - _cache[0] < _TTL:
        return _cache[1]
    name = _DEFAULT_NAME
    try:
        with open(os.path.join(_BRAND_DIR, "brand.json"), encoding="utf-8") as f:
            raw = json.load(f).get("name")
        if isinstance(raw, str) and raw.strip():
            name = raw.strip()[:60]
    except (OSError, ValueError, AttributeError):
        pass
    _cache = (now, name)
    return name


def rb_text(value: str) -> str:
    """Return ``value`` with the upstream product name replaced by the brand name."""
    if not isinstance(value, str):
        return value
    return UPSTREAM_NAME.sub(lambda _m: brand_name(), value)


def _brand_docs_url() -> str:
    try:
        with open(os.path.join(_BRAND_DIR, "brand.json"), encoding="utf-8") as f:
            v = json.load(f).get("docs_url")
        return v.rstrip("/") if isinstance(v, str) and v.startswith(("http://", "https://")) else ""
    except (OSError, ValueError, AttributeError):
        return ""


# Set by the codemod: the upstream docs site.
UPSTREAM_DOCS = "__RB_UPSTREAM_DOCS__"


def rb_url(value: str) -> str:
    """Point an upstream docs link at the brand's docs when the owner set one."""
    docs = _brand_docs_url()
    if docs and isinstance(value, str) and value.startswith(UPSTREAM_DOCS):
        return docs + value[len(UPSTREAM_DOCS):]
    return value


def vendor_services_disabled() -> bool:
    """True unless the owner explicitly re-enables the upstream vendor's hosted services."""
    return os.getenv("RB_ALLOW_VENDOR_SERVICES", "false").lower() != "true"
