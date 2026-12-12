import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { US_PAGE_CONTENT, US_CUSTOMER_AUDIENCES, US_PARTNER_AUDIENCES } from "../shared/usPageContent";
import {
  isUsCustomerPath,
  US_CUSTOMER_GROUPS,
  US_CUSTOMER_PAGE_CONTENT,
  US_CUSTOMER_PAGES,
  US_PARTNER_GROUPS,
  US_PARTNER_PAGE_CONTENT,
  US_PARTNER_PAGES,
} from "../shared/usPartnerPages";


const route = vi.hoisted(() => ({ path: "/us/" }));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => [route.path, vi.fn()] }));
vi.mock("../client/src/components/SEO", () => ({ default: () => null }));
vi.mock("../client/src/components/us/UsNavigation", () => ({ default: () => null }));
vi.mock("../client/src/components/us/UsFooter", () => ({ default: () => null }));
vi.mock("../client/src/pages/us/UsCostComparison", () => ({ default: () => null }));
import UsExperience from "../client/src/pages/us/UsExperience";

const consumerPaths = [
  "/us",
  "/us/benefit-plan",
  "/us/affordable-dental-care",
  "/us/dental-discount-plan-vs-insurance",
] as const;
const employerPaths = [
  "/us/partners/businesses-organizations",
  "/us/partners/businesses-organizations/employers",
] as const;
const employerBands = /1–19 or 20–200 employees/;

describe("U.S. audience positioning", () => {
  it.each(consumerPaths)("addresses uninsured and underserved insured adults on %s", path => {
    const { intro, answer, steps, faqs } = US_PAGE_CONTENT[path];
    expect(intro).toMatch(/no (?:dental )?insurance/i);
    expect(intro).toMatch(/coverage falls short|policy (?:limit|leaves costs unpaid)/i);
    expect(`${intro} ${answer}`).toMatch(/understand|understanding|findings|explains/i);
    expect(JSON.stringify({ intro, answer, steps, faqs })).toMatch(/estimate|quote/i);
    expect(answer).toContain("DentaSmart Benefits Plan");
    expect(`${intro} ${answer}`).toContain("Nationwide Discounted Dental Network with 90,000+ dentists");
    expect(answer).toMatch(/(?:pay|paid).*(?:office|dentist)/i);
  });

  it.each(employerPaths)("states both employer focus groups without a size cutoff on %s", path => {
    const { intro } = US_PAGE_CONTENT[path];
    expect(intro).toMatch(employerBands);
    expect(intro).toMatch(/focus/);
    expect(intro).not.toMatch(/size limit|eligibility limits/);
    expect(intro).not.toMatch(/only businesses|must have|maximum of 200|up to 200/i);
  });

  it("keeps employer cards and metadata aligned on the intended groups", () => {
    const group = US_CUSTOMER_GROUPS[0];
    const employer = US_CUSTOMER_PAGES.find(page => page.path.endsWith("/employers"))!;
    expect(group.description).toMatch(employerBands);
    expect(group.items[0].description).toBe(employer.description);
    expect(employer.description).toMatch(employerBands);
    expect(US_CUSTOMER_AUDIENCES[0].text).toMatch(employerBands);
    expect(US_PAGE_CONTENT[employer.path].answer).toContain("Other business sizes can also contact us");
    for (const text of [group.description, employer.description, US_CUSTOMER_AUDIENCES[0].text]) {
      expect(text).not.toMatch(/size limit|eligibility limits/);
    }
  });

  it.each([...US_CUSTOMER_PAGES, ...US_PARTNER_PAGES])("synchronizes audience metadata and body hero for $path", page => {
    const body = { ...US_CUSTOMER_PAGE_CONTENT, ...US_PARTNER_PAGE_CONTENT }[page.path];
    expect(body.heading).toBe(page.heading);
    expect(body.intro).toBe(page.intro);
    expect(US_PAGE_CONTENT[page.path].heading).toBe(page.heading);
    expect(US_PAGE_CONTENT[page.path].intro).toBe(page.intro);
    const card = [...US_CUSTOMER_GROUPS, ...US_PARTNER_GROUPS].flatMap(group => group.items)
      .find(item => item.href === `${page.path}/`)!;
    expect(card.description).toBe(page.description);
  });

  it("does not put employer size bands on clinic, DSO or union pages", () => {
    for (const path of [
      "/us/partners/dentists-dsos",
      "/us/partners/dentists-dsos/dental-clinics",
      "/us/partners/dentists-dsos/dsos",
      "/us/partners/businesses-organizations/unions",
    ]) {
      expect(JSON.stringify(US_PAGE_CONTENT[path])).not.toMatch(/1[–-]19|20[–-]200/);
    }
    for (const group of US_PARTNER_GROUPS) {
      expect(JSON.stringify(group)).not.toMatch(/1[–-]19|20[–-]200/);
    }
  });

  it("omits the unverified audience count and universal attacks on insurance", () => {
    const copy = JSON.stringify({
      pages: US_PAGE_CONTENT,
      metadata: [...US_CUSTOMER_PAGES, ...US_PARTNER_PAGES],
      groups: [...US_CUSTOMER_GROUPS, ...US_PARTNER_GROUPS],
      audiences: [...US_CUSTOMER_AUDIENCES, ...US_PARTNER_AUDIENCES],
    });
    expect(copy).not.toMatch(/\b(?:50|fifty)\s*(?:million|m\b)/i);
    expect(copy).not.toMatch(/(?:all|every)\s+(?:dental\s+)?insurance\s+(?:is|policies are)\s+(?:useless|worthless|a scam)/i);
    expect(copy).not.toMatch(/insurance\s+(?:is\s+(?:always\s+)?(?:useless|worthless|a scam)|never\s+(?:helps|pays|covers))/i);
    const comparison = US_PAGE_CONTENT["/us/dental-discount-plan-vs-insurance"];
    expect(JSON.stringify(comparison.faqs)).toContain("Discounts may not combine");
    expect(JSON.stringify(comparison.faqs)).toContain("Do not cancel insurance based on this comparison alone");
  });

  it("keeps three steps, FAQs and the scoped employer rollout safeguards", () => {
    for (const content of Object.values(US_PAGE_CONTENT)) {
      expect(content.steps).toHaveLength(3);
      expect(content.faqs.length).toBeGreaterThanOrEqual(3);
      expect(content.faqs.length).toBeLessThanOrEqual(5);
    }
    const employer = JSON.stringify(US_CUSTOMER_PAGE_CONTENT["/us/partners/businesses-organizations/employers"]);
    for (const phrase of ["0% to 100%", "operational confirmation", "Keep employee health data out", "Licensed dentists", "review and approve", "supported dental X-ray", "not individually dentist-reviewed", "Vermont, Utah and Washington"]) {
      expect(employer).toContain(phrase);
    }
  });

  it.each(["/us/partners/businesses-organizations", ...US_CUSTOMER_PAGES.map(page => page.path)])("renders %s as a customer page, without a Partners breadcrumb or partnership pitch", path => {
    vi.stubGlobal("React", React);
    try {
      route.path = path;
      const html = renderToStaticMarkup(React.createElement(UsExperience));
      expect(isUsCustomerPath(path)).toBe(true);
      expect(isUsCustomerPath(`${path}/?view=app`)).toBe(true);
      const breadcrumb = html.match(/<nav class="us-breadcrumb"[^>]*>([\s\S]*?)<\/nav>/)![1];
      expect(breadcrumb).not.toMatch(/>Partners<|href="\/us\/partners\/"/);
      expect(html).toContain('id="business-discussion"');
      expect(html).toContain('href="#business-discussion"');
      expect(html).toContain('href="mailto:support@dentasmart.ai?subject=DentaSmart%20business%20benefits%20discussion"');
      expect(html).toContain("Discuss your group’s needs");
      expect(html).not.toMatch(/DentaSmart partnerships|Discuss a partnership|See when a partnership fits|See all partner routes/);
    } finally { vi.unstubAllGlobals(); }
  });

  it("keeps the partner hub focused on four true partners and the customer gateway linked to its four audiences", () => {
    vi.stubGlobal("React", React);
    try {
      route.path = "/us/partners";
      const hub = renderToStaticMarkup(React.createElement(UsExperience));
      expect(hub).not.toContain('href="/us/partners/businesses-organizations/');
      for (const page of US_PARTNER_PAGES) expect(hub).toContain(`href="${page.path}/"`);
      route.path = "/us/partners/businesses-organizations";
      const customers = renderToStaticMarkup(React.createElement(UsExperience));
      for (const page of US_CUSTOMER_PAGES) expect(customers).toContain(`href="${page.path}/"`);
      expect(isUsCustomerPath("/us/partners/businesses-organizations-fake")).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });

});
