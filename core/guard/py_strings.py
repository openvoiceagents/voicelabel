#!/usr/bin/env python3
"""Lists user-facing string literals in a Python backend that match a pattern and
are not wrapped in the runtime brand helper ``_rb(...)``.

Usage: python3 -I py_strings.py <backend_root> <regex> <exclude_dir>...
Prints JSON: [{"file", "line", "text"}]. Skips the same non-user-facing strings
as the backend codemod (its collect_skips), plus strings already inside _rb(...).
"""

import ast
import importlib.util
import json
import re
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location("rb_transform", Path(__file__).resolve().parent.parent / "codemod/python-transform.py")
_transform = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_transform)


def main() -> int:
    root, pattern, exclude = Path(sys.argv[1]), re.compile(sys.argv[2]), set(sys.argv[3:])
    hits = []
    for p in sorted(root.rglob("*.py")):
        rel = p.relative_to(root).as_posix()
        if rel.split("/")[0] in exclude or rel == "rb_brand.py":
            continue
        try:
            tree = ast.parse(p.read_text())
        except SyntaxError as e:
            hits.append({"file": rel, "line": 0, "text": f"cannot parse: {e}"})
            continue
        skip = _transform.collect_skips(tree)
        for n in ast.walk(tree):
            if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in ("_rb", "_rb_url"):
                skip.update(id(s) for s in ast.walk(n))
        for n in ast.walk(tree):
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in skip and pattern.search(n.value):
                hits.append({"file": rel, "line": n.lineno, "text": n.value[:160]})
    print(json.dumps(hits))
    return 0


if __name__ == "__main__":
    sys.exit(main())
