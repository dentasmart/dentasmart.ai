import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { US_PAGE_CONTENT } from "../shared/usPageContent";
import { isUsCustomerPath } from "../shared/usPartnerPages";
import { US_BENEFITS_LOGIN_URL, US_PAGES, US_CORE_FAQS } from "../shared/usBenefits";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("brand-aligned web-first U.S. copy", () => {
  it("has exactly the twenty-three registered page owners", () => {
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
    if (isUsCustomerPath(page.path)) expect(content.primaryHref).toBe("#business-discussion");
    else if (page.path.startsWith("/us/partners")) expect(content.primaryHref).toBe("#partner-discussion");
    else if (page.path === "/us/compare-dental-costs") expect(content.primaryHref).toBe("#cost-calculator");
    else if (page.path === "/us") expect(content.primaryHref).toBe("/us/pricing/");
    else if (page.path === "/us/pricing") expect(content.primaryHref).toBe(US_BENEFITS_LOGIN_URL);
    else if (page.path === "/us/download") expect(content.primaryHref).toBe("#app-stores");
    else if (page.path === "/us/find-a-dentist") expect(content.primaryHref).toBe("/us/download/#app-stores");
    else expect(content.primaryHref).toBe("/us/pricing/");
    expect(JSON.stringify(content)).not.toMatch(/staging|checkout.{0,20}not connected|(?:payment|enrollment|purchase).{0,30}(?:unavailable|disabled)|Check my ZIP/i);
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
    for (const filename of ["dentasmart-app-free-quick-check_303190e3.webp", "public/dentasmart-ai-report-sections-20261208_19803ba1.webp"]) expect(ui).toContain("/manus-storage/"+filename);
    expect(ui).not.toMatch(/dentasmart-app-history|dentasmart-app-dr-din|john3|nori/);
    expect(ui).toContain("not six required photos");
    expect(ui).toContain("not a patient’s results");
  });
  it("uses the approved brand tokens in scoped CSS", () => {
    const css=source("client/src/pages/us/us-experience.css").toLowerCase();
    for (const token of ["poppins", "#21b9c6", "#232020", "#d2d9d9", "#ffffff"]) expect(css).toContain(token);
    expect(css).not.toContain("#17333b");
  });
  it("continues through shared login without collecting credentials or inventing checkout calls", async () => {
    const ui=source("client/src/pages/us/UsExperience.tsx");
    expect(ui).toContain("US_BENEFITS_LOGIN_URL");
    expect(ui).not.toMatch(/Check my ZIP|function ZipCheck|data-us-payment-state|web-checkout-status|staging preview/i);
    expect(ui).not.toMatch(/fetch\(|\.useMutation\(|localStorage|sessionStorage|document\.cookie|create-saas-account|type="(?:email|password)"/);
    const html=(await resolveSSRContent("/us/pricing/"))!.html;
    const purchaseLinks=[...html.matchAll(/<a href="([^"]+)">(?:Continue to login|Buy Benefits Plan)<\/a>/g)];
    expect(purchaseLinks.length).toBeGreaterThan(0);
    for (const [, href] of purchaseLinks) expect(href).toBe(US_BENEFITS_LOGIN_URL.replace(/&/g, "&amp;"));
    expect(html).not.toMatch(/<form\b|<input\b|data-us-payment-state|<button\b[^>]*disabled|payment.success|membership.activated/i);
  });
});
