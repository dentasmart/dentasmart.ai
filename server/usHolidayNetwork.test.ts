import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { US_BENEFIT_OFFERS, US_HOLIDAY_OFFER, US_NETWORK_NAME, US_PAGES } from "../shared/usBenefits";
import { US_PAGE_CONTENT } from "../shared/usPageContent";

const route = vi.hoisted(() => ({ path: "/us/" }));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => [route.path, vi.fn()] }));
vi.mock("../client/src/components/SEO", () => ({ default: () => null }));
vi.mock("../client/src/components/us/UsNavigation", () => ({ default: () => null }));
vi.mock("../client/src/components/us/UsFooter", () => ({ default: () => null }));
vi.mock("../client/src/pages/us/UsCostComparison", () => ({ default: () => null }));
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import UsExperience from "../client/src/pages/us/UsExperience";
import { resolveSSRContent } from "./ssrContent";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const render = (path: string) => {
  route.path = `${path}/`;
  return renderToStaticMarkup(React.createElement(UsExperience));
};
const bareNetworkName = /Nationwide Discounted Dental Network(?! with 90,000\+ dentists)/g;
const offerPaths = ["/us", "/us/pricing", "/us/benefit-plan"];

describe("December 12 owner-confirmed network and holiday offer", () => {
  it("uses the complete plan-specific name without changing access or payment boundaries", () => {
    expect(US_NETWORK_NAME).toBe("Nationwide Discounted Dental Network with 90,000+ dentists");
    expect(JSON.stringify({ pages: US_PAGES, content: US_PAGE_CONTENT })).not.toMatch(bareNetworkName);
    for (const path of ["client/src/pages/us/UsExperience.tsx", "client/src/components/us/UsFooter.tsx", "server/metaTags.ts", "shared/usBenefits.ts", "shared/usPartnerPages.ts"]) {
      expect(read(path)).not.toMatch(bareNetworkName);
    }
    expect(JSON.stringify(US_PAGE_CONTENT)).toContain("Vermont, Utah and Washington");
    expect(JSON.stringify(US_PAGE_CONTENT)).toContain("You pay participating dentists directly");
  });

  it.each(US_PAGES.map(page => page.path))("keeps client and SSR holiday scope aligned on %s", async path => {
    const client = render(path);
    const server = (await resolveSSRContent(path))?.html || "";
    const expected = offerPaths.includes(path);
    for (const html of [client, server]) {
      expect(html.includes(US_HOLIDAY_OFFER.code)).toBe(expected);
      if (expected) {
        expect(html).toContain("December 31, 2026");
        expect(html).toContain("2026-12-31");
        expect(html).toContain("25%");
        expect(html).toContain("off the first year.");
        expect(html).not.toContain("off the first year on all plans.");
        expect(html).toMatch(/<strong[^>]*>Holiday Offer:<\/strong>/);
        expect(html).toContain('aria-label="Holiday enrollment offer"');
      }
    }
  });

  it("does not rewrite list prices or add an automatic coupon to purchase destinations", () => {
    expect(US_BENEFIT_OFFERS.map(offer => [offer.price, offer.total])).toEqual([
      ["$15", "$180 for 12 months of use"], ["$150", "$30 less than 12 monthly payments"],
      ["$30", "$360 for 12 months of use"], ["$300", "$60 less than 12 monthly payments"],
    ]);
    const pricing = render("/us/pricing");
    expect(pricing).toContain('href="https://subscription.dentasmart.ai/login"');
    expect(pricing).not.toMatch(/href="[^"]*(?:HOLIDAYDS025|coupon=|promo=)/);
    expect(pricing).toContain('href="/pricing/?plan=family#complete-care"');
  });

  it("treats monthly annualized totals as illustrations rather than a commitment", async () => {
    const monthly = US_BENEFIT_OFFERS.filter(offer => offer.cadence === "/month");
    expect(monthly.map(offer => [offer.commitment, offer.total])).toEqual([
      ["No 12-month commitment", "$180 for 12 months of use"],
      ["No 12-month commitment", "$360 for 12 months of use"],
    ]);
    for (const page of US_PAGES) {
      const html = render(page.path) + (await resolveSSRContent(page.path))?.html;
      expect(html).not.toMatch(/(?:is a|means a|includes the entire|full) 12-month commitment|annual commitment|commits to 12 months|not month-to-month|not month to month/);
    }
    const pricing = render("/us/pricing");
    expect(pricing).toContain("Monthly billing has no 12-month commitment.");
    for (const path of ["client/src/components/us/calculator/MathDialog.tsx", "client/src/components/us/calculator/Answers.tsx", "shared/dentalCalculator/scenarios.ts"]) {
      expect(read(path)).toContain("no 12-month commitment");
    }
  });

  it("removes the mismatched Family yearly screenshot without fabricating monthly UI", () => {
    for (const path of US_PAGES.map(page => page.path)) {
      const html = render(path);
      expect(html).not.toContain("dentasmart-benefits-family-yearly_b2339186.webp");
    }
    expect(render("/us")).toContain("dentasmart-benefits-individual-monthly-20261212_1dd4c02b.jpeg");
    expect(render("/us")).toContain("Individual is $15/month. $180 illustrates 12 months of use, not a 12-month commitment.");
  });

  it("shows the genuine X-ray example on the homepage and preserves report navigation elsewhere", () => {
    const home = render("/us");
    expect(home).toContain('data-us-screen="xray"');
    expect(home).toContain("dentasmart-app-xray-analysis_f7d36a9f.webp");
    expect(home).toContain("Example X-ray report view, not your results.");
    expect(home).toContain("every AI-generated report is reviewed and approved by licensed dentists before delivery.");
    expect(home).not.toContain("dentasmart-ai-report-sections-20261208_19803ba1.webp");
    expect(render("/us/download")).toContain("dentasmart-ai-report-sections-20261208_19803ba1.webp");
  });
});
