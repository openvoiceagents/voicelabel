// The brand record's validator. It reads core/brand/schema.json (copied in as
// brand.schema.ts by build.mjs) and knows only the keywords that file uses.
// core/wizard/server.py has the same few lines in Python.
import { BRAND_SCHEMA } from "./brand.schema";

type Node = { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const ROOT: Node = BRAND_SCHEMA;
const FALLBACK = "This value is not valid.";

/** A schema node with its $ref (to #/$defs/...) folded in; the node's own keys win. */
function resolve(node: Node): Node {
  if (!node.$ref) return node;
  const { $ref, ...own } = node;
  return { ...resolve(ROOT.$defs[String($ref).replace("#/$defs/", "")]), ...own };
}

function isType(type: string, v: unknown): boolean {
  if (type === "string") return typeof v === "string";
  if (type === "number") return typeof v === "number" && Number.isFinite(v);
  if (type === "integer") return Number.isInteger(v);
  if (type === "boolean") return typeof v === "boolean";
  if (type === "array") return Array.isArray(v);
  if (type === "object") return typeof v === "object" && v !== null && !Array.isArray(v);
  return false;
}

/** The first thing wrong with a value, as the message people see; null when it is valid. */
export function problem(node: Node, value: unknown, message = FALLBACK): string | null {
  const n = resolve(node);
  const m: string = n["x-error"] ?? message;
  if (n.type && !isType(n.type, value)) return m;
  if (n.enum && !n.enum.includes(value)) return m;
  if (typeof value === "string") {
    const len = [...value].length;
    if ((n.minLength !== undefined && len < n.minLength) || (n.maxLength !== undefined && len > n.maxLength)) return m;
    if (n.pattern && !new RegExp(n.pattern, "u").test(value)) return m;
  }
  if (typeof value === "number" && ((n.minimum !== undefined && value < n.minimum) || (n.maximum !== undefined && value > n.maximum))) return m;
  if (Array.isArray(value)) {
    if (n.maxItems !== undefined && value.length > n.maxItems) return m;
    for (const item of n.items ? value : []) {
      const e = problem(n.items, item, m);
      if (e) return e;
    }
  }
  if (n.type === "object") {
    const obj = value as Record<string, unknown>;
    for (const k of n.required ?? []) if (obj[k] === undefined) return problem(n.properties[k], undefined, m);
    for (const [k, v] of Object.entries(obj)) {
      const p = n.properties?.[k];
      if (!p) {
        if (n.additionalProperties === false) return `Unknown field: ${k}.`;
        continue;
      }
      const e = problem(p, v, m);
      if (e) return e;
    }
  }
  return null;
}

/** Keeps every valid part of a value and drops the rest (for reading a stored record). */
function clean(node: Node, value: unknown): unknown {
  const n = resolve(node);
  if (n.type === "object" && isType("object", value)) {
    const out: Record<string, unknown> = {};
    for (const [k, p] of Object.entries(n.properties ?? {})) {
      const v = (value as Record<string, unknown>)[k];
      const c = v === undefined ? undefined : clean(p as Node, v);
      if (c !== undefined) out[k] = c;
    }
    return out;
  }
  return problem(n, value) ? undefined : value;
}

/** Why a brand record is not valid, or null. */
export function brandProblem(record: unknown): string | null {
  return problem(ROOT, record);
}

/** The valid fields of a stored brand record; a broken field never breaks the whole brand. */
export function cleanBrand(record: unknown): Record<string, unknown> {
  return (clean(ROOT, record) as Record<string, unknown> | undefined) ?? {};
}
