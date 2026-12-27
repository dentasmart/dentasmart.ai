import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PDFDocument, PDFTextField } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import GuidePage from "../client/src/pages/guides/GuidePage";
import {
  ESTIMATE_COMPARISON_TEXT,
  QUOTE_COMPARISON_WORKSHEET as worksheet,
  quoteTreatmentPlanGuide,
  quoteTreatmentPlanSources,
  renderQuoteTreatmentPlanHtml,
  renderTargetedCostGuideHtml,
  targetedCostGuides,
} from "../shared/existingEstimateGuides";
import { resolveSSRContent } from "./ssrContent";

const route = vi.hoisted(() => ({ slug: "how-to-read-dental-treatment-plan" }));
vi.stubGlobal("React", React);
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn(() => { throw new Error("Worksheet tests must not access the database"); }) }));
vi.mock("@/components/Navigation", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/SEO", () => ({ default: () => null }));
vi.mock("@/components/MidContentCTA", () => ({ default: () => null }));
vi.mock("@/components/NextStepsBox", () => ({ default: () => null }));
vi.mock("@/components/DownloadSection", () => ({ DownloadSection: () => null }));
vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: any) => createElement("a", { href, ...props }, children),
  useRoute: () => [true, { slug: route.slug }],
}));
vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: (_, tag: string) => ({ children, initial, animate, whileInView, viewport, transition, ...props }: any) => createElement(tag, props, children) }),
}));

const escapeText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const clientHtml = () => renderToStaticMarkup(createElement(GuidePage)).replace(/&#x27;/g, "&#039;");
const pdfBytes = () => readFileSync(new URL(`../client/public${worksheet.href}`, import.meta.url));

function expectWorksheet(html: string) {
  expect(html.match(/id="compare-quotes"/g)).toHaveLength(1);
  expect(html).toMatch(/<section id="compare-quotes"[^>]*aria-labelledby="compare-quotes-heading"[^>]*tabindex="-1"/);
  expect(html).toContain('id="compare-quotes-heading"');
  for (const text of [worksheet.heading, worksheet.introduction, worksheet.example, worksheet.privacy, worksheet.nextStep, worksheet.linkText]) expect(html).toContain(escapeText(text));
  expect(html).toContain(`href="${worksheet.href}" download="${worksheet.filename}"`);
  expect(html.match(/href="\/downloads\/DentaSmart_Compare_Two_Dental_Quotes\.pdf"/g)).toHaveLength(1);
  expect(html.match(/href="\/us\/compare-dental-costs\/"/g)).toHaveLength(1);
  expect(html.indexOf('id="compare-quotes"')).toBeGreaterThan(html.indexOf("Comparison checklist"));
  const section = html.slice(html.indexOf('<section id="compare-quotes"'), html.indexOf('</section>', html.indexOf('<section id="compare-quotes"')));
  expect(section).not.toMatch(/<form\b|<input\b|data-track|onclick=|onSubmit|mailto:|subscription\.dentasmart|href="[^"]*\?/i);
}

describe("One ungated two-quote worksheet on the existing treatment-plan guide", () => {
  it("uses the exact owner-supplied blank PDF without regeneration", () => {
    const bytes = pdfBytes();
    expect(bytes.subarray(0, 8).toString()).toBe("%PDF-1.4");
    expect(bytes.length).toBe(196945);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe("758eee6a173cbabb36142db3b90b7c7d7c7f15edfa7254869a98d892a9c9fbdd");
  });

  it("retains all 16 editable, blank text fields on one printable Letter page", async () => {
    const pdf = await PDFDocument.load(pdfBytes());
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    const fields = pdf.getForm().getFields();
    expect(fields.map(field => field.getName()).sort()).toEqual(["q00", "q01", "q10", "q11", "q20", "q21", "q30", "q31", "q40", "q41", "q50", "q51", "q60", "q61", "q70", "q71"]);
    for (const field of fields) {
      expect(field).toBeInstanceOf(PDFTextField);
      expect((field as PDFTextField).getText() || "").toBe("");
      expect(field.isReadOnly()).toBe(false);
    }
  });

  it("renders an accessible, private, ungated download near the client checklist", () => {
    expectWorksheet(clientHtml());
    const source = readFileSync(new URL("../client/src/pages/guides/GuidePage.tsx", import.meta.url), "utf8");
    expect(source).toContain('className="scroll-mt-32');
    expect(source).toContain("focus-visible:outline-2");
  });

  it("keeps the same worksheet in the route-specific initial server HTML", async () => {
    const html = (await resolveSSRContent("/guides/how-to-read-dental-treatment-plan/"))!.html;
    expect(html).toBe(renderQuoteTreatmentPlanHtml());
    expectWorksheet(html);
  });

  it("moves rather than duplicates the existing calculator resource link", () => {
    expect(worksheet.calculatorHref).toBe("/us/compare-dental-costs/");
    expect(worksheet.calculatorLinkText).toBe("Use your estimates in the cost calculator");
    expect(quoteTreatmentPlanGuide.relatedResources.some(link => link.href === worksheet.calculatorHref)).toBe(false);
    expect(quoteTreatmentPlanGuide.relatedResources).toHaveLength(7);
  });

  it("preserves the guide's research, three steps, checklist, FAQs and clinical boundaries", () => {
    for (const html of [clientHtml(), renderQuoteTreatmentPlanHtml()]) {
      for (const text of [quoteTreatmentPlanGuide.introduction, ESTIMATE_COMPARISON_TEXT, ...quoteTreatmentPlanGuide.steps.flatMap(step => step.content.split("\n\n")), ...quoteTreatmentPlanGuide.keyTakeaways, ...quoteTreatmentPlanGuide.faqs.map(faq => faq.answer)]) expect(html).toContain(escapeText(text));
      for (const source of quoteTreatmentPlanSources) expect(html).toContain(`href="${source.url}"`);
    }
    expect(quoteTreatmentPlanGuide.steps).toHaveLength(3);
    expect(quoteTreatmentPlanGuide.faqs).toHaveLength(5);
  });

  it("does not add the worksheet to other guides or cost pages", async () => {
    try {
      route.slug = "dental-insurance-annual-maximum";
      expect(clientHtml()).not.toContain('id="compare-quotes"');
      expect(clientHtml()).not.toContain(worksheet.href);
    } finally {
      route.slug = "how-to-read-dental-treatment-plan";
    }
    for (const data of Object.values(targetedCostGuides)) expect(renderTargetedCostGuideHtml(data)).not.toContain(worksheet.href);
    expect((await resolveSSRContent("/guides/brushing-guide/"))!.html).not.toContain(worksheet.href);
  });
});
