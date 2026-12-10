import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  US_NETWORK_CARE_CATEGORIES, US_NETWORK_USE_STEPS, US_NETWORK_PRICING_FAQS,
  US_NETWORK_SAMPLE_FEES, US_NETWORK_SAMPLE_CAPTION, US_NETWORK_SAMPLE_INTRO,
  US_NETWORK_SAMPLE_METHOD, US_NETWORK_SAMPLE_LIMIT, formatNetworkFee,
} from "../shared/usNetworkPricing";
import { US_BENEFIT_OFFERS, US_BENEFITS_LOGIN_URL, US_CORE_FAQS, US_PLAN_SAVINGS } from "../shared/usBenefits";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
const source = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

describe("source-backed Pricing dental network details", () => {
  it("keeps all ten source sample fee pairs and exact arithmetic", () => {
    expect(US_NETWORK_SAMPLE_FEES.map(r => [r.standard, r.network])).toEqual([[79,21],[139,37],[95,25],[138,39],[95,28],[222,85],[1598,595],[1697,547],[2372,849],[276,82]]);
    expect(US_NETWORK_SAMPLE_FEES.map(r => r.standard-r.network)).toEqual([58,102,70,99,67,137,1003,1150,1523,194]);
    expect(formatNetworkFee(1598)).toBe("$1,598");
  });
  it("explains routine, major, specialty and cosmetic care without changing the general savings range", () => {
    expect(US_NETWORK_CARE_CATEGORIES).toHaveLength(6);
    expect(JSON.stringify(US_NETWORK_CARE_CATEGORIES)).toMatch(/X-rays.*cleanings.*Fillings.*Crowns.*specialists.*20% off.*braces.*whitening/s);
    expect(US_PLAN_SAVINGS).toContain("20% to 50%");
    expect(US_CORE_FAQS.find(f => f.question === "Are orthodontic discounts included?")?.answer).toContain("20% off eligible orthodontic treatment");
    expect(US_CORE_FAQS.find(f => f.question === "Am I assigned to a dentist, and can I change dentists?")?.answer).toContain("change participating dentists");
  });
  it("keeps exactly three network-use steps and plain payment boundaries", () => {
    expect(US_NETWORK_USE_STEPS).toHaveLength(3);
    expect(US_NETWORK_USE_STEPS.map(s => s.title)).toEqual(["Check the dentist and quote", "Show your active member card", "Pay the office directly"]);
    expect(JSON.stringify(US_NETWORK_PRICING_FAQS)).toContain("Every visit still has a fee");
    expect(JSON.stringify(US_NETWORK_PRICING_FAQS)).toContain("completed enrollment and office readiness");
  });
  it("labels national aggregates, dates, membership exclusion and non-guaranteed fees", () => {
    expect(US_NETWORK_SAMPLE_CAPTION).toContain("not a quote");
    expect(US_NETWORK_SAMPLE_INTRO).toContain("not the price every dentist charges");
    expect(US_NETWORK_SAMPLE_METHOD).toContain("July 6, 2026");
    expect(US_NETWORK_SAMPLE_METHOD).toContain("December 8, 2026");
    expect(US_NETWORK_SAMPLE_METHOD).toContain("80th-percentile");
    expect(US_NETWORK_SAMPLE_METHOD).toContain("2025 FAIR Health");
    expect(US_NETWORK_SAMPLE_METHOD).toContain("not matched patient bills");
    expect(US_NETWORK_SAMPLE_LIMIT).toContain("excludes membership cost");
    expect(US_NETWORK_SAMPLE_LIMIT).toContain("separately billed care");
  });
  it("renders every shared benefit, fee row and qualifier in Pricing fallback in the right order", async () => {
    const html=(await resolveSSRContent("/us/pricing/"))!.html;
    for (const item of US_NETWORK_CARE_CATEGORIES) expect(html).toContain(escape(item.detail));
    for (const item of US_NETWORK_PRICING_FAQS) expect(html).toContain(escape(item.answer));
    for (const item of US_NETWORK_USE_STEPS) expect(html).toContain(escape(item.text));
    for (const item of US_NETWORK_SAMPLE_FEES) {
      expect(html).toContain(escape(item.procedure));
      expect(html).toContain(`<td>${formatNetworkFee(item.standard)}</td><td>${formatNetworkFee(item.network)}</td><td>${formatNetworkFee(item.standard-item.network)}</td>`);
    }
    for (const text of [US_NETWORK_SAMPLE_CAPTION,US_NETWORK_SAMPLE_INTRO,US_NETWORK_SAMPLE_METHOD,US_NETWORK_SAMPLE_LIMIT]) expect(html).toContain(escape(text));
    expect(html.indexOf('id="compare-inclusions"')).toBeLessThan(html.indexOf('id="network-benefits"'));
    expect(html.indexOf('id="network-benefits"')).toBeLessThan(html.indexOf('id="sample-dental-fees"'));
    expect(html.indexOf('id="app-only"')).toBeLessThan(html.indexOf('id="compare-inclusions"'));
  });
  it("keeps vendor retail/telehealth claims and invented code/fee guarantees out of public content", async () => {
    const html=(await resolveSSRContent("/us/pricing/"))!.html;
    expect(html).not.toMatch(/Careington|DialCare|JINGLE25|12\.95|20% to 60%|live dentist.{0,10}24\/7|no waiting period|prescriptions? (?:included|guaranteed)|D\d{4}/i);
    expect(source("shared/usNetworkPricing.ts")).not.toMatch(/Careington|DialCare|https?:\/\//i);
    expect(US_BENEFITS_LOGIN_URL).toBe("https://subscription.dentasmart.ai/login");
    expect(US_BENEFIT_OFFERS.map(o => o.price)).toEqual(["$15","$150","$30","$300"]);
  });
  it("uses scoped mobile cards with visible value labels and functional section anchors", () => {
    const ui=source("client/src/pages/us/UsExperience.tsx"),css=source("client/src/pages/us/us-experience.css");
    for (const id of ["network-benefits", "sample-dental-fees"]) { expect(ui).toContain(`id="${id}"`);expect(ui).toContain(`href="#${id}"`); }
    expect(ui).toContain('aria-describedby="sample-fee-method sample-fee-limit"');
    for (const label of ["Standard-fee benchmark", "Sample network fee", "Illustrative difference"]) expect(ui).toContain(`data-label="${label}"`);
    expect(css).toContain('.us-experience .us-network-fee-table td::before { content: attr(data-label)');
    expect(css).toContain('.us-experience .us-network-fee-table tbody tr { display: block');
  });
  it("keeps the sample table off non-Pricing routes", async () => {
    for(const path of ["/us/", "/us/benefit-plan/", "/pricing/"]) {
      const html=(await resolveSSRContent(path))!.html;
      expect(html).not.toContain('id="sample-dental-fees"');
    }
  });
});
