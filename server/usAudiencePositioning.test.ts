import { describe, expect, it } from "vitest";
import { US_PAGE_CONTENT, US_PARTNER_AUDIENCES } from "../shared/usPageContent";
import {
  US_PARTNER_GROUPS,
  US_PARTNER_PAGE_CONTENT,
  US_PARTNER_PAGES,
} from "../shared/usPartnerPages";

const consumerPaths = [
  "/us",
  "/us/benefit-plan",
  "/us/affordable-dental-care",
  "/us/dental-discount-plan-vs-insurance",
] as const;
const employerPaths = [
  "/us/partners",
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
    expect(`${intro} ${answer}`).toContain("Nationwide Discounted Dental Network");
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
    const group = US_PARTNER_GROUPS[0];
    const employer = US_PARTNER_PAGES.find(page => page.path.endsWith("/employers"))!;
    expect(group.description).toMatch(employerBands);
    expect(group.items[0].description).toBe(employer.description);
    expect(employer.description).toMatch(employerBands);
    expect(US_PARTNER_AUDIENCES[0].text).toMatch(employerBands);
    expect(US_PAGE_CONTENT[employer.path].answer).toContain("Other business sizes can also contact us");
    for (const text of [group.description, employer.description, US_PARTNER_AUDIENCES[0].text]) {
      expect(text).not.toMatch(/size limit|eligibility limits/);
    }
  });

  it.each(US_PARTNER_PAGES)("synchronizes partner metadata and body hero for $path", page => {
    const body = US_PARTNER_PAGE_CONTENT[page.path];
    expect(body.heading).toBe(page.heading);
    expect(body.intro).toBe(page.intro);
    expect(US_PAGE_CONTENT[page.path].heading).toBe(page.heading);
    expect(US_PAGE_CONTENT[page.path].intro).toBe(page.intro);
    const card = US_PARTNER_GROUPS.flatMap(group => group.items)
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
    for (const group of US_PARTNER_GROUPS.slice(1)) {
      expect(JSON.stringify(group)).not.toMatch(/1[–-]19|20[–-]200/);
    }
  });

  it("omits the unverified audience count and universal attacks on insurance", () => {
    const copy = JSON.stringify({
      pages: US_PAGE_CONTENT,
      metadata: US_PARTNER_PAGES,
      groups: US_PARTNER_GROUPS,
      audiences: US_PARTNER_AUDIENCES,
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
    const employer = JSON.stringify(US_PARTNER_PAGE_CONTENT["/us/partners/businesses-organizations/employers"]);
    for (const phrase of ["0% to 100%", "operational confirmation", "Keep employee health data out", "Licensed dentists", "review and approve", "supported dental X-ray", "not individually dentist-reviewed", "Vermont, Utah and Washington"]) {
      expect(employer).toContain(phrase);
    }
  });
});
