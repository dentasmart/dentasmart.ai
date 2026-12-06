import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  new URL("../client/src/pages/treatments/TreatmentPageTemplate.tsx", import.meta.url),
  "utf8",
);
const ast = ts.createSourceFile("TreatmentPageTemplate.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let warningPanel: ts.JsxElement | undefined;
function findPanel(node: ts.Node): void {
  if (
    ts.isJsxElement(node) &&
    node.openingElement.tagName.getText(ast) === "motion.div" &&
    node.getText(ast).includes("data.warningSignsTitle")
  ) {
    warningPanel = node;
  }
  ts.forEachChild(node, findPanel);
}
findPanel(ast);
if (!warningPanel) throw new Error("Treatment warning panel was not found");
const panel = warningPanel;
function objectAttribute(name: string): Record<string, string> {
  const attribute = panel.openingElement.attributes.properties.find(
    (item): item is ts.JsxAttribute => ts.isJsxAttribute(item) && item.name.getText(ast) === name,
  );
  if (!attribute?.initializer || !ts.isJsxExpression(attribute.initializer)) {
    throw new Error(`Missing expression attribute: ${name}`);
  }
  const expression = attribute.initializer.expression;
  if (!expression || !ts.isObjectLiteralExpression(expression)) {
    throw new Error(`Expected object attribute: ${name}`);
  }
  return Object.fromEntries(expression.properties.map((property) => {
    if (!ts.isPropertyAssignment(property)) throw new Error(`Unsupported property in ${name}`);
    return [property.name.getText(ast), property.initializer.getText(ast)];
  }));
}

describe("treatment warning-panel layout safeguards", () => {
  // Browser QA separately verifies actual CSS geometry before scrolling and after animation.
  it("uses a vertical-only offscreen entrance instead of extending the document to the right", () => {
    expect(objectAttribute("initial")).toEqual({ opacity: "0", y: "20" });
    expect(objectAttribute("initial")).not.toHaveProperty("x");
  });

  it("settles at the natural layout position without horizontal translation", () => {
    expect(objectAttribute("whileInView")).toEqual({ opacity: "1", y: "0" });
    expect(objectAttribute("whileInView")).not.toHaveProperty("x");
  });

  it("preserves the original opacity progression", () => {
    expect(objectAttribute("initial").opacity).toBe("0");
    expect(objectAttribute("whileInView").opacity).toBe("1");
  });

  it("preserves the once-only viewport trigger and existing transition timing", () => {
    expect(objectAttribute("viewport")).toEqual({ once: "true" });
    expect(objectAttribute("transition")).toEqual({ duration: "0.7" });
  });

  it("preserves the conditional heading, complete warning list and panel styling", () => {
    expect(source).toContain("data.warningSigns && data.warningSigns.length > 0");
    const text = panel.getText(ast);
    expect(text).toContain('data.warningSignsTitle || "Signs You Might Need This"');
    expect(text).toContain("data.warningSigns.map((sign, idx)");
    expect(text).toContain("{sign}</p>");
    expect(text).toContain('className="bg-stone-50 rounded-2xl p-5 md:p-6 border border-stone-100"');
  });

  it("uses the established vertical entrance pattern without masking content overflow", () => {
    expect(source).toContain("initial: { opacity: 0, y: 20 }");
    expect(source).toContain("whileInView: { opacity: 1, y: 0 }");
    expect(panel.getText(ast)).not.toMatch(/overflow-(?:hidden|clip)|max-h-|line-clamp-/);
  });
});
