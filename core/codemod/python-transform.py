#!/usr/bin/env python3
"""Engine-agnostic codemod for Python backends.

Usage: python3 -I python-transform.py <backend_root> <rules.json> <runtime_dir>

- Wraps user-facing string literals that name the upstream product in ``_rb(...)``
  (docstrings, logger calls, dict keys and strings matching ``skip_regex`` are left alone).
- Applies exact token rewrites inside strings (``token_rewrites``).
- Replaces whole string literals in named files (``literal_replacements``).
- Inserts code at the start of named functions (``function_prelude``).
Prints a JSON report; exits 1 when a rule no longer matches upstream.
"""

from __future__ import annotations

import ast
import json
import re
import shutil
import sys
from pathlib import Path

LOG_METHODS = {"debug", "info", "warning", "warn", "error", "exception", "critical", "opt", "trace", "success"}


def line_offsets(src_bytes: bytes) -> list[int]:
    offs = [0]
    for i, b in enumerate(src_bytes):
        if b == 0x0A:
            offs.append(i + 1)
    return offs


def node_span(node: ast.AST, offs: list[int]) -> tuple[int, int]:
    return offs[node.lineno - 1] + node.col_offset, offs[node.end_lineno - 1] + node.end_col_offset


def collect_skips(tree: ast.AST) -> set[int]:
    skip: set[int] = set()
    for n in ast.walk(tree):
        if isinstance(n, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and n.body:
            first = n.body[0]
            if isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant) and isinstance(first.value.value, str):
                skip.add(id(first.value))
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr in LOG_METHODS:
            for s in ast.walk(n):
                skip.add(id(s))
        if isinstance(n, ast.Dict):
            for k in n.keys:
                if k is not None:
                    skip.add(id(k))
        if isinstance(n, (ast.match_case,)):
            for s in ast.walk(n.pattern):
                skip.add(id(s))
        if isinstance(n, (ast.AnnAssign, ast.arg, ast.FunctionDef, ast.AsyncFunctionDef)):
            ann = getattr(n, "annotation", None) or getattr(n, "returns", None)
            if ann is not None:
                for s in ast.walk(ann):
                    skip.add(id(s))
        if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "__all__" for t in n.targets):
            for s in ast.walk(n.value):
                skip.add(id(s))
    return skip


def string_text(node: ast.AST) -> str:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.JoinedStr):
        return "".join(v.value for v in node.values if isinstance(v, ast.Constant) and isinstance(v.value, str))
    return ""


def transform_file(path: Path, rel: str, rules: dict, report: dict) -> bool:
    src = path.read_bytes()
    try:
        tree = ast.parse(src)
    except SyntaxError as e:
        report["problems"].append(f"cannot parse {rel} with Python {sys.version_info.major}.{sys.version_info.minor}: {e}")
        return False
    offs = line_offsets(src)
    name_re = re.compile(rules["name_pattern"])
    skip_res = [re.compile(r) for r in rules.get("skip_regex", [])]
    tokens = rules.get("token_rewrites", [])
    skips = collect_skips(tree)
    in_fstring: set[int] = set()
    for n in ast.walk(tree):
        if isinstance(n, ast.JoinedStr):
            for s in ast.walk(n):
                if s is not n:
                    in_fstring.add(id(s))

    edits: list[tuple[int, int, bytes]] = []
    wrapped = False
    for n in ast.walk(tree):
        if not (isinstance(n, ast.JoinedStr) or (isinstance(n, ast.Constant) and isinstance(n.value, str))):
            continue
        if id(n) in skips or id(n) in in_fstring:
            continue
        text = string_text(n)
        has_name = bool(name_re.search(text)) and not any(r.search(text) for r in skip_res)
        has_token = any(t["find"] in text for t in tokens)
        docs = rules.get("docs_prefix")
        has_docs = bool(docs) and isinstance(n, ast.Constant) and text.startswith(docs) and not has_name
        if not (has_name or has_token or has_docs):
            continue
        start, end = node_span(n, offs)
        source = src[start:end].decode("utf-8")
        for t in tokens:
            source = source.replace(t["find"], t["text"])
        if has_name:
            source = f"_rb({source})"
            wrapped = True
        elif has_docs:
            source = f"_rb_url({source})"
            wrapped = True
        edits.append((start, end, source.encode("utf-8")))

    for lit in rules.get("literal_replacements", []):
        if lit["file"] != rel:
            continue
        found = False
        scope = tree
        if lit.get("assign"):
            scope = next((a for a in ast.walk(tree) if isinstance(a, ast.Assign) and any(isinstance(t, ast.Name) and t.id == lit["assign"] for t in a.targets)), None)
            if scope is None:
                report["problems"].append(f"literal_replacements: assignment {lit['assign']} not found in {rel}")
                continue
        matches = sorted((n for n in ast.walk(scope) if isinstance(n, ast.Constant) and n.value == lit["from"]), key=lambda n: (n.lineno, n.col_offset))
        if lit.get("first_only"):
            matches = matches[:1]
        for n in matches:
            if True:
                start, end = node_span(n, offs)
                edits = [e for e in edits if not (e[0] >= start and e[1] <= end)]
                edits.append((start, end, json.dumps(lit["to"]).encode()))
                found = True
        if not found:
            report["problems"].append(f"literal_replacements: {lit['from']!r} not found in {rel}")

    for pre in rules.get("function_prelude", []):
        if pre["file"] != rel:
            continue
        fn = next((n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name == pre["function"]), None)
        if fn is None:
            report["problems"].append(f"function_prelude: {pre['function']} not found in {rel}")
            continue
        body = fn.body
        anchor = body[1] if len(body) > 1 and isinstance(body[0], ast.Expr) and isinstance(getattr(body[0], "value", None), ast.Constant) else body[0]
        indent = " " * anchor.col_offset
        code = "".join(indent + line + "\n" for line in pre["code"].splitlines())
        at = offs[anchor.lineno - 1]
        edits.append((at, at, code.encode()))
        if "_rb_vendor_off" in pre["code"]:
            wrapped = True  # needs the import below

    if not edits:
        return False

    # Import goes before the first statement that is not the docstring or a __future__ import.
    imports = "from api.rb_brand import rb_text as _rb, rb_url as _rb_url, vendor_services_disabled as _rb_vendor_off  # white-label\n"
    stmts = tree.body
    i = 0
    if stmts and isinstance(stmts[0], ast.Expr) and isinstance(getattr(stmts[0], "value", None), ast.Constant):
        i = 1
    while i < len(stmts) and isinstance(stmts[i], ast.ImportFrom) and stmts[i].module == "__future__":
        i += 1
    if wrapped:
        at = offs[stmts[i].lineno - 1] if i < len(stmts) else len(src)
        edits.append((at, at, imports.encode()))

    edits.sort(key=lambda e: (e[0], e[1]), reverse=True)
    out = src
    last_start = None
    for s, e, t in edits:
        if last_start is not None and e > last_start and s != e:
            continue  # overlapping edit: keep the later one only
        out = out[:s] + t + out[e:]
        last_start = s
    ast.parse(out)  # never write a file that no longer parses
    path.write_bytes(out)
    return True


def main() -> int:
    if sys.version_info < (3, 10):
        print(json.dumps({"changed_files": 0, "changed": [], "problems": ["python-transform needs Python 3.10+"]}))
        return 1
    root, rules_path, runtime = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    rules = json.loads(rules_path.read_text())["api"]
    report = {"changed": [], "problems": []}
    exclude = set(rules.get("exclude_dirs", []))
    for p in sorted(root.rglob("*.py")):
        rel = p.relative_to(root).as_posix()
        if rel.split("/")[0] in exclude or rel == "rb_brand.py":
            continue
        if transform_file(p, rel, rules, report):
            report["changed"].append(rel)
    for key in ("function_prelude", "literal_replacements"):
        for r in rules.get(key, []):
            if not (root / r["file"]).exists():
                report["problems"].append(f"{key}: missing file {r['file']}")
    helper = (runtime / "rb_brand.py").read_text().replace("__RB_UPSTREAM_NAME__", rules["upstream_name"]).replace("__RB_UPSTREAM_DOCS__", rules.get("docs_prefix", ""))
    (root / "rb_brand.py").write_text(helper)
    print(json.dumps({"changed_files": len(report["changed"]), "problems": report["problems"], "changed": report["changed"]}))
    return 1 if report["problems"] else 0


if __name__ == "__main__":
    sys.exit(main())
