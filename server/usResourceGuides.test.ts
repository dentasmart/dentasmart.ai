import { readFileSync } from "node:fs";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  BENEFITS_ESTIMATE_BOUNDARY,
  ESTIMATE_COMPARISON_TEXT,
  ESTIMATE_RESOURCE_LINKS,
  ESTIMATE_URGENT_SAFETY,
  TREATMENT_REVIEW_BOUNDARY,
  getTargetedCostGuide,
  quoteTreatmentPlanGuide,
  quoteTreatmentPlanSources,
  renderQuoteTreatmentPlanHtml,
  renderTargetedCostGuideHtml,
  targetedCostGuides,
} from "../shared/existingEstimateGuides";
import { toSchemaUrl } from "../shared/jsonLd";
import { resolveSSRContent } from "./ssrContent";
import CostPageTemplate from "../client/src/pages/dental-costs/CostPageTemplate";
import GuidePage from "../client/src/pages/guides/GuidePage";
import { videoCostGuides } from "../client/src/data/videoCostGuides";
import { videoCostAeo } from "../client/src/data/videoCostAeo";

vi.stubGlobal("React", React);

vi.mock("./blogDb", () => ({
  listBlogPosts: vi.fn(() => { throw new Error("Static resource tests must not access the database"); }),
}));
vi.mock("@/components/Navigation", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/SEO", () => ({ default: () => null }));
vi.mock("@/components/MidContentCTA", () => ({ default: () => null }));
vi.mock("@/components/NextStepsBox", () => ({ default: () => null }));
vi.mock("@/components/DownloadSection", () => ({ DownloadSection: () => null }));
vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: any) => createElement("a", { href, ...props }, children),
  useRoute: () => [true, { slug: "how-to-read-dental-treatment-plan" }],
}));
vi.mock("framer-motion", () => ({
  motion: new Proxy({}, { get: (_, tag: string) => ({ children, initial, animate, whileInView, viewport, transition, ...props }: any) => createElement(tag, props, children) }),
}));

const expectedSlugs = ["dental-crown-cost", "root-canal-cost", "dental-implant-cost", "dentures-cost"];
const escapeText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const normalizeHtml = (html: string) => html.replace(/&#x27;/g, "&#039;");
const sourceFile = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function expectSafeEstimateCopy(html: string) {
  expect(html).toContain("valid mouth photo or supported X-ray");
  expect(html).toContain("optional and insufficient alone");
  expect(html).toContain("Licensed dentists review and approve");
  expect(html).toContain("not individually dentist-reviewed");
  expect(html).toContain("definitive diagnosis");
  expect(html).toContain("treatment-necessity verdict");
  expect(html).toContain("insurance coverage decision");
  expect(html).toContain('href="/us/treatment-plan-review/"');
  expect(html.match(/href="\/us\/treatment-plan-review\/"/g)).toHaveLength(1);
  for (const link of ESTIMATE_RESOURCE_LINKS) expect(html).toContain(`href="${link.href}"`);
  expect(html).not.toMatch(/\$\s*\d|\d\s*%|Average Prices|Cost Range|Success Rate|Average Lifespan/i);
}

describe("Existing canonical U.S. resource guide improvements", () => {
  it("owns only the five existing cost slugs, with no aliases or new competing owners", () => {
    expect(Object.keys(targetedCostGuides).sort()).toEqual([...expectedSlugs, "dental-cleaning-cost"].sort());
    expect(getTargetedCostGuide("dental-implants-cost")).toBeUndefined();
    expect(getTargetedCostGuide("toString")).toBeUndefined();
    expect(getTargetedCostGuide("braces-cost")).toBeUndefined();
  });

  for (const slug of expectedSlugs) {
    const data = targetedCostGuides[slug];
    const route = `/dental-costs/${slug}/`;
    it(`${slug}: answers the uninsured query before the checklist, with no fee schedule`, () => {
      const html = renderTargetedCostGuideHtml(data);
      expect(html.indexOf(escapeText(data.answer))).toBeLessThan(html.indexOf('id="estimate-comparison"'));
      expect(data.primaryQuery).toContain("without insurance");
      expect(html).toContain(escapeText(ESTIMATE_COMPARISON_TEXT));
      expect(html).toContain(escapeText(ESTIMATE_URGENT_SAFETY));
      expectSafeEstimateCopy(html);
    });

    it(`${slug}: renders the same useful client and SSR answers, sections, FAQs and sources`, async () => {
      const client = normalizeHtml(renderToStaticMarkup(createElement(CostPageTemplate, { estimateGuide: data })));
      const ssr = (await resolveSSRContent(route))!.html;
      expect(ssr).toBe(renderTargetedCostGuideHtml(data));
      for (const text of [data.answer, data.empathy, ESTIMATE_COMPARISON_TEXT, TREATMENT_REVIEW_BOUNDARY, BENEFITS_ESTIMATE_BOUNDARY, ...data.sections.map(section => section.text), ...data.faqs.map(faq => faq.answer)]) {
        expect(client).toContain(escapeText(text));
        expect(ssr).toContain(escapeText(text));
      }
      for (const source of data.sources) {
        expect(client).toContain(`href="${source.url}"`);
        expect(ssr).toContain(`href="${source.url}"`);
        expect(source.appliesTo).toEqual([route]);
        expect(source.accessedOn).toBe("2026-12-15");
        expect(source.publicDisplayAllowed).toBe(true);
      }
      expect(data.faqs).toHaveLength(5);
      expect(new Set(data.faqs.map(faq => faq.question)).size).toBe(5);
      expect(client.match(/<details\b/g)).toHaveLength(5);
      expectSafeEstimateCopy(client);
      expect(toSchemaUrl(route)).toBe(`https://dentasmart.ai${route}`);
    });
  }

  it("gives dentures a distinct estimate checklist without importing unsupported lifespan or outcome FAQs", () => {
    const data = targetedCostGuides["dentures-cost"];
    expect(data.answer).toContain("teeth or arch");
    expect(data.faqs.map(faq => faq.question)).not.toEqual(targetedCostGuides["dental-implant-cost"].faqs.map(faq => faq.question));
    expect(data.sections.map(section => section.text).join(" ")).toContain("NIDCR");
    expect(data.faqs.map(faq => faq.answer).join(" ")).not.toMatch(/years|eat normally|painless|always cheaper/i);
  });

  it("uses explicit verified quote sources, not legacy fee-estimator references", () => {
    expect(videoCostGuides[quoteTreatmentPlanGuide.slug]).toBe(quoteTreatmentPlanGuide);
    expect(videoCostAeo[quoteTreatmentPlanGuide.slug].inOneSentence).toBe(quoteTreatmentPlanGuide.introduction);
    expect(quoteTreatmentPlanGuide.faqs).toHaveLength(5);
    expect(new Set(quoteTreatmentPlanGuide.faqs.map(faq => faq.question)).size).toBe(5);
    expect(quoteTreatmentPlanSources.map(source => source.url)).toEqual([
      "https://www.mouthhealthy.org/dental-care/choosing-the-right-dental-plan-for-you",
      "https://www.deltadentalmi.com/pre-treatment-estimate",
    ]);
    for (const source of quoteTreatmentPlanSources) expect(source.appliesTo).toEqual(["/guides/how-to-read-dental-treatment-plan/"]);
  });

  it("renders quote comparison on the existing guide with one review CTA and trailing-slash canonical", async () => {
    const client = normalizeHtml(renderToStaticMarkup(createElement(GuidePage)));
    const ssr = (await resolveSSRContent("/guides/how-to-read-dental-treatment-plan/"))!.html;
    expect(ssr).toBe(renderQuoteTreatmentPlanHtml());
    for (const text of [quoteTreatmentPlanGuide.introduction, ESTIMATE_COMPARISON_TEXT, ...quoteTreatmentPlanGuide.steps.flatMap(step => step.content.split("\n\n"))]) {
      expect(client).toContain(escapeText(text));
      expect(ssr).toContain(escapeText(text));
    }
    for (const faq of quoteTreatmentPlanGuide.faqs) expect(client).toContain(escapeText(faq.question));
    expect(client.indexOf(escapeText(quoteTreatmentPlanGuide.introduction))).toBeLessThan(client.indexOf("Step-by-Step Guide"));
    expect(client).toContain("Comparison checklist");
    expectSafeEstimateCopy(client);
    expectSafeEstimateCopy(ssr);
    expect(sourceFile("client/src/pages/guides/GuidePage.tsx")).toContain('${isQuoteGuide ? "/" : ""}');
    expect(toSchemaUrl("/guides/how-to-read-dental-treatment-plan/")).toBe("https://dentasmart.ai/guides/how-to-read-dental-treatment-plan/");
  });

  it("leaves other cost and guide SSR on their existing generators", async () => {
    const cost = (await resolveSSRContent("/dental-costs/braces-cost/"))!.html;
    expect(cost).toContain("Average Prices With & Without Insurance");
    expect(cost).not.toContain("Compare your written estimates");
    const guide = (await resolveSSRContent("/guides/brushing-guide/"))!.html;
    expect(guide).toContain("Practical Tips");
    expect(guide).not.toContain("Comparison checklist");
    expect(videoCostGuides["dental-insurance-annual-maximum"].title).toBe("Dental Insurance Annual Maximum Explained");
    expect(videoCostGuides["how-to-read-dental-eob"].title).toBe("How to Read a Dental Explanation of Benefits");
  });

  it("uses the estimate template only in the four targeted existing page files", () => {
    for (const [file, slug] of [
      ["DentalCrownCost.tsx", "dental-crown-cost"], ["RootCanalCost.tsx", "root-canal-cost"],
      ["DentalImplantCost.tsx", "dental-implant-cost"], ["DenturesCost.tsx", "dentures-cost"],
    ]) {
      const source = sourceFile(`client/src/pages/dental-costs/${file}`);
      expect(source).toContain(`estimateGuide={targetedCostGuides["${slug}"]}`);
      expect(source).not.toMatch(/\$\s*\d/);
    }
    expect(sourceFile("client/src/pages/dental-costs/BracesCost.tsx")).not.toContain("estimateGuide=");
  });
});


describe("refreshed initial guide documents", () => {
  it("includes three real-screen steps and only matching page/breadcrumb schema", () => {
    expect(quoteTreatmentPlanGuide.steps).toHaveLength(3);
    const docs = [...Object.values(targetedCostGuides).map(renderTargetedCostGuideHtml), renderQuoteTreatmentPlanHtml()];
    for (const html of docs) {
      expect(html).toContain('aria-label="Three steps for Treatment Plan Review"');
      expect(html.match(/<img src="\/us\/assets\//g)).toHaveLength(3);
      expect(html).toContain('"@type":"WebPage"');
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).not.toContain('"@type":"FAQPage"');
    }
  });
});
