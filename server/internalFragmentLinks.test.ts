import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import { US_APP_ONLY_OFFERS } from "../shared/usBenefits";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function links(path: string) {
  const text = source(path);
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const result: { tag: string; href: string }[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attribute = node.attributes.properties.find((item) => ts.isJsxAttribute(item) && item.name.getText(file) === "href");
      if (attribute && ts.isJsxAttribute(attribute) && attribute.initializer) {
        const value = ts.isStringLiteral(attribute.initializer)
          ? attribute.initializer.text
          : attribute.initializer.getText(file);
        result.push({ tag: node.tagName.getText(file), href: value });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return result;
}

const us = "client/src/pages/us/UsExperience.tsx";
const comparison = "client/src/pages/comparisons/ComparisonPageTemplate.tsx";

describe("source-controlled internal fragment handoffs", () => {
  it("keeps the fallback comparison redirect aligned with its registered destination", () => {
    expect(source("server/_core/index.ts")).toContain('"/comparisons/invisalign-vs-braces": "/comparisons/braces-vs-invisalign"');
    expect(source("client/src/App.tsx")).toContain('/comparisons/braces-vs-invisalign');
    expect(source("server/_core/index.ts")).not.toContain('"/comparisons/invisalign-vs-braces": "/compare/braces-vs-invisalign"');
  });

  it("leads U.S. Download readers to Benefits Pricing while retaining standalone options on Pricing", () => {
    const body = source(us).split("function DownloadBody()")[1].split("const comparisonRows")[0];
    expect(body).toContain('href="/us/pricing/"');
    expect(body).not.toContain('/us/pricing/#app-only');
    expect(links(us).some(link => link.href === "/us/pricing/" && link.tag === "Link")).toBe(true);
    expect(source(us)).toContain('id="app-only"');
  });

  it("keeps SPA navigation for every standalone offer's section destination", () => {
    expect(links(us).filter((link) => link.href === "{offer.href}")).toEqual([
      { tag: "Link", href: "{offer.href}" },
    ]);
    const sectionOffers = US_APP_ONLY_OFFERS.filter((offer) => offer.href.includes("#"));
    expect(sectionOffers).toHaveLength(4);
    expect(US_APP_ONLY_OFFERS[0].href).toBe("/download/");
    const pricing = source("client/src/pages/Pricing.tsx");
    for (const offer of sectionOffers) {
      expect(offer.href).toMatch(/^\/pricing\/(?:\?plan=family)?#(?:quick-check|treatment-plan-review|complete-care)$/);
      expect(pricing).toContain(`id="${offer.href.split("#")[1]}"`);
    }
  });

  it("keeps SPA Quick Check links for both global comparison buttons", () => {
    expect(links(comparison).filter((link) => link.href === "/pricing/#quick-check")).toEqual([
      { tag: "Link", href: "/pricing/#quick-check" },
      { tag: "Link", href: "/pricing/#quick-check" },
    ]);
  });

  it("retains native U.S. Pricing section navigation and every target", () => {
    const text = source(us);
    for (const id of ["benefit-membership", "compare-inclusions", "network-benefits", "app-only", "billing-details"]) {
      expect(links(us)).toContainEqual({ tag: "a", href: `#${id}` });
      expect(text).toContain(`id="${id}"`);
    }
  });
});
