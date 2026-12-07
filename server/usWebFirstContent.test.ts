import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { US_PAGE_CONTENT } from "../shared/usPageContent";
import { US_PAGES, US_CORE_FAQS } from "../shared/usBenefits";
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("brand-aligned web-first U.S. copy", () => {
  it("has exactly the fifteen registered page owners", () => {
    expect(Object.keys(US_PAGE_CONTENT)).toEqual(US_PAGES.map(p => p.path));
    expect(US_CORE_FAQS).toHaveLength(23);
  });
  it.each(US_PAGES)("keeps three steps and relevant FAQs for $path", page => {
    const content = US_PAGE_CONTENT[page.path];
    expect(content.heading).toBe(page.heading);
    expect(content.intro).toBe(page.intro);
    expect(content.steps).toHaveLength(3);
    for (const step of content.steps) {
      expect(step.title.length).toBeGreaterThan(4);
      expect(step.text.length).toBeGreaterThan(30);
    }
    expect(content.faqs.length).toBeGreaterThanOrEqual(3);
    expect(content.faqs.length).toBeLessThanOrEqual(5);
    for (const faq of content.faqs) expect(faq.answer.length).toBeGreaterThan(25);
    expect(content.answerTitle).toBeTruthy();
    expect(content.answer).toMatch(/DentaSmart/);
    expect(content.payoff).toBeTruthy();
    expect(content.primaryHref).not.toMatch(/apps\.apple|play\.google|create-saas/);
    const expected = page.path.startsWith("/us/partners") ? "#partner-discussion" : page.path === "/us/compare-dental-costs" ? "#cost-calculator" : page.path === "/us/join" ? "/us/join/#plan-selection" : "/us/join/";
    expect(content.primaryHref).toBe(expected);
  });
  it("renders the same answer, steps, FAQs and payoff contract on every route", () => {
    const ui=source("client/src/pages/us/UsExperience.tsx");
    for (const fragment of ["content.answerTitle", "content.answer", "content.steps.map", "content.faqs", "content.payoffTitle", "content.payoff", "content.heading", "content.intro"]) expect(ui).toContain(fragment);
    expect(ui.match(/<ol\b/g)).toHaveLength(1);
    expect(ui).toContain('page.path === "/us/faqs" ? US_CORE_FAQS : content.faqs');
    expect(ui).not.toMatch(/Problem:|Empathy:|End Result:|PEACE/);
  });
  it("uses unchanged existing safe screen assets, never generated reports or sample identities", () => {
    const ui=source("client/src/pages/us/UsExperience.tsx");
    for (const filename of ["dentasmart-app-free-quick-check_303190e3.webp", "dentasmart-app-ai-report-sections_5245a13a.webp"]) expect(ui).toContain("/manus-storage/"+filename);
    expect(ui).not.toMatch(/dentasmart-app-history|dentasmart-app-dr-din|john3|nori/);
    expect(ui).toContain("not six required photos");
    expect(ui).toContain("not a patient’s results");
  });
  it("uses the approved brand tokens in scoped CSS", () => {
    const css=source("client/src/pages/us/us-experience.css").toLowerCase();
    for (const token of ["poppins", "#21b9c6", "#232020", "#d2d9d9", "#ffffff"]) expect(css).toContain(token);
    expect(css).not.toContain("#17333b");
  });
  it("keeps plan choice local and makes the final payment continuation unavailable", () => {
    const ui=source("client/src/pages/us/UsExperience.tsx");
    expect(ui).toContain('useState<BenefitOffer["id"] | null>(null)');
    expect(ui).toContain('name="benefit-plan"');
    expect(ui).toContain("disabled={!selected}");
    expect(ui).toContain('disabled aria-describedby="web-checkout-status"');
    expect(ui).toContain("Web checkout is not connected in this staging preview. No payment or enrollment is made.");
    expect(ui).toContain("setReviewedId(null)");
    expect(ui).not.toMatch(/fetch\(|\.useMutation\(|localStorage|sessionStorage|document\.cookie|create-saas-account|type="(?:email|password)"/);
  });
});
