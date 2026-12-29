// Structural rules for Next.js UIs: make a component render nothing, drop a JSX
// element, drop an array item. Each finds its target by a name or a string inside
// it and reports a problem when upstream no longer has it.

import { Node, SyntaxKind } from "ts-morph";

function findFunctionBody(sf, name) {
  const fn = sf.getFunction(name);
  if (fn) return fn.getBody();
  const v = sf.getVariableDeclaration(name);
  const init = v?.getInitializer();
  if (init && (Node.isArrowFunction(init) || Node.isFunctionExpression(init))) return init.getBody();
  if (name === "default") return sf.getDefaultExportSymbol()?.getDeclarations()[0]?.getBody?.();
  return undefined;
}

export function renderNothing(sf, names, edits, problems) {
  for (const name of names) {
    const body = findFunctionBody(sf, name);
    if (!body) {
      problems.push(`render_nothing: function ${name} not found in ${sf.getBaseName()}`);
      continue;
    }
    edits.push({ start: body.getStart(), end: body.getEnd(), text: "{\n  return null;\n}" });
  }
}

export function removeElements(sf, specs, edits, problems) {
  for (const { containing, element } of specs) {
    let hit = null;
    sf.forEachDescendant((n, t) => {
      if ((Node.isStringLiteral(n) || Node.isJsxText(n)) && n.getText().includes(containing)) {
        hit = n;
        t.stop();
      }
    });
    if (!hit) {
      problems.push(`remove_elements: "${containing}" not found in ${sf.getBaseName()}`);
      continue;
    }
    const el = hit.getAncestors().find((a) => Node.isJsxElement(a) && a.getOpeningElement().getTagNameNode().getText() === element);
    if (!el) {
      problems.push(`remove_elements: no <${element}> around "${containing}" in ${sf.getBaseName()}`);
      continue;
    }
    const inJsx = Node.isJsxElement(el.getParent()) || Node.isJsxFragment(el.getParent());
    edits.push({ start: el.getStart(), end: el.getEnd(), text: inJsx ? "{null}" : "null" });
  }
}

export function removeArrayItems(sf, specs, edits, problems) {
  for (const { containing } of specs) {
    let hit = null;
    sf.forEachDescendant((n, t) => {
      if (Node.isStringLiteral(n) && n.getLiteralValue().includes(containing)) {
        hit = n;
        t.stop();
      }
    });
    const item = hit?.getAncestors().find((a) => Node.isArrayLiteralExpression(a.getParent()));
    if (!item) {
      problems.push(`remove_array_items: no array item containing "${containing}" in ${sf.getBaseName()}`);
      continue;
    }
    // Take the following comma with it.
    const next = item.getNextSibling();
    const end = next && next.getKind() === SyntaxKind.CommaToken ? next.getEnd() : item.getEnd();
    edits.push({ start: item.getFullStart(), end, text: "" });
  }
}

/** `export const metadata = {...}` is evaluated once; turn it into generateMetadata so the brand is read per request. */
