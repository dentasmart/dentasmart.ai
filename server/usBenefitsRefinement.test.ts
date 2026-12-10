import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import UsCostComparison from "../client/src/pages/us/UsCostComparison";
import {
  US_BENEFIT_NAME,
  US_BENEFITS_LOGIN_URL,
  US_CORE_FAQS,
  US_PAGES,
  US_PLAN_ELIGIBILITY,
} from "../shared/usBenefits";

vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";

const escaped = (value: string) => value
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

describe("approved U.S. Benefits Plan refinement", () => {
  it.each(US_PAGES)("keeps app and calculator navigation usable in the $path fallback", async page => {
    const html = (await resolveSSRContent(page.path))!.html;
    const navigation = html.match(/<nav aria-label="U\.S\. information">([\s\S]*?)<\/nav>/)?.[1];
    expect(navigation).toBeDefined();
    expect(navigation).toContain('<a href="/?view=app">Personal AI Dentist</a>');
    expect(navigation).not.toContain("Explore App");
    expect(navigation).toContain('<a href="/us/partners/businesses-organizations/">For businesses</a>');
    expect(navigation).toContain('<a href="/us/download/">App download</a>');
    expect(navigation).toContain('<a href="/us/compare-dental-costs/">Dental cost calculator</a>');
    expect(html).toContain(`The U.S. ${escaped(US_BENEFIT_NAME)} bundles Complete Care app benefits`);
    expect(html).toContain("standalone Personal AI Dentist app is available internationally without the dental discount network");
    expect(html).not.toMatch(/Check my ZIP|<input\b|<form\b|staging(?:[- ]preview)?|data-us-payment-state|<button\b[^>]*disabled/i);
  });

  it("uses the same unchanged shared login for purchase links, without offer or tracking parameters", async () => {
    expect(US_BENEFIT_NAME).toBe("DentaSmart Benefits Plan");
    expect(US_BENEFITS_LOGIN_URL).toMatch(/^(?:https:\/\/|\/(?!\/))/);
    for (const path of ["/us/pricing"]) {
      const html = (await resolveSSRContent(path))!.html;
      const purchaseLinks = [...html.matchAll(/<a href="([^"]+)">(?:Continue to login|Buy Benefits Plan)<\/a>/g)];
      expect(purchaseLinks.length).toBeGreaterThan(0);
      for (const [, href] of purchaseLinks) expect(href).toBe(escaped(US_BENEFITS_LOGIN_URL));
      expect(html).not.toMatch(/create-saas-account|checkout\/session|payment.success|membership.activated|transaction (?:verified|successful)/i);
    }
  });

  it("keeps the three state exclusions in joining details and relevant FAQs, not universal hero or CTA boilerplate", async () => {
    expect(US_PLAN_ELIGIBILITY).toBe("Available in the U.S., except Vermont, Utah and Washington.");
    const eligibilityFaq = US_CORE_FAQS.find(faq => faq.question === "Who can join?");
    expect(eligibilityFaq?.answer).toContain("Vermont, Utah and Washington");
    expect((await resolveSSRContent("/us/faqs"))!.html).toContain(escaped(eligibilityFaq!.answer));
    expect((await resolveSSRContent("/us/join"))!.html).toContain(escaped(US_PLAN_ELIGIBILITY));
    const home = (await resolveSSRContent("/us"))!.html;
    expect(home.split('<h2>Your next steps</h2>')[0]).not.toMatch(/Vermont|Utah|Washington|eligible U\.S\. members only/);
    expect(home.match(/<section aria-label="Explore Dental Benefits Plan">([\s\S]*?)<\/section>/)?.[1]).not.toMatch(/Vermont|Utah|Washington|eligible U\.S\. members only/);
  });

  it.each(["/us/dental-discount-plan-vs-insurance", "/us/compare-dental-costs"])("compares insurance and membership factually on %s", async path => {
    const html = (await resolveSSRContent(path))!.html;
    expect(html).toContain("Dental insurance may pay for eligible covered care under the policy");
    expect(html).toContain("Premiums, deductibles, covered services, annual limits");
    expect(html).toContain("Members pay treatment costs directly; membership does not pay claims or reimburse treatment");
    expect(html).toContain("Discounts may not combine with insurance");
    expect(html).toContain("membership price alone is not a reason to cancel a policy");
    expect(html).not.toMatch(/all insurance.{0,15}useless|recommended winner/i);
  });

  it("preserves the clinical report and AI-chat distinction alongside included digital benefits", async () => {
    const html = (await resolveSSRContent("/us/benefit-plan"))!.html;
    expect(html).toContain("A licensed dentist reviews and approves assessment reports before delivery");
    expect(html).toContain("Dr. Din replies are AI-generated and not individually dentist-reviewed");
    expect(html).toContain("Reports are informational and do not replace an in-person dental exam");
  });

  it("removes stale staging presentation while keeping the calculator local and official purchase routing separate", async () => {
    const source = readFileSync(new URL("../client/src/pages/us/UsCostComparison.tsx", import.meta.url), "utf8");
    const html = renderToStaticMarkup(createElement(UsCostComparison));
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    for (const content of [source, html]) expect(content).not.toMatch(/staging preview|Check my ZIP|enrollment is not enabled|checkout is not connected|checkout\/session|payment\.success|membership\.activated|transaction (?:verified|successful)/i);
    expect(text).toContain("This calculator does not enroll anyone.");
    expect(text).toContain("Browser saves stay on this device; no account is created.");
    expect(text).toContain("Official app or purchase links are separate from this local comparison.");
    expect(html).not.toMatch(/<form\b|type="submit"|name="(?:card|payment|email|patientName)"/i);
    expect(html).toContain('href="/us/download/"');
    const joining = (await resolveSSRContent("/us/join"))!.html;
    expect(joining).toContain(`<a href="/us/pricing/">Explore Dental Benefits Plan</a>`);
    expect(joining).not.toContain(US_BENEFITS_LOGIN_URL);
  });
});
