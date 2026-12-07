import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { US_PAGE_CONTENT, US_CUSTOMER_AUDIENCES, US_PARTNER_AUDIENCES } from "../shared/usPageContent";
import { isUsCustomerPath, US_CUSTOMER_GROUPS, US_CUSTOMER_PAGES, US_PARTNER_GROUPS, US_PARTNER_PAGES } from "../shared/usPartnerPages";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const partners = ["/us/partners", "/us/partners/businesses-organizations", "/us/partners/brokers-consultants", "/us/partners/dentists-dsos", ...[...US_CUSTOMER_PAGES, ...US_PARTNER_PAGES].map(page => page.path)];

describe("U.S. partner and comparison expansion", () => {
  it("separates customers and partners while preserving all eight audience destinations", () => {
    expect([...US_CUSTOMER_AUDIENCES, ...US_PARTNER_AUDIENCES].map(x => x.href)).toEqual([
      "/us/partners/businesses-organizations/", "/us/partners/brokers-consultants/", "/us/partners/dentists-dsos/",
    ]);
    expect(US_CUSTOMER_AUDIENCES.map(x => x.title)).toEqual(["Businesses & organizations"]);
    expect(US_PARTNER_AUDIENCES.map(x => x.title)).toEqual(["Brokers & consultants", "Dentists & DSOs"]);
    expect([...US_CUSTOMER_GROUPS, ...US_PARTNER_GROUPS].flatMap(group => group.items.map(item => item.href))).toEqual([...US_CUSTOMER_PAGES, ...US_PARTNER_PAGES].map(page => `${page.path}/`));
    expect(US_CUSTOMER_PAGES).toHaveLength(4);
    expect(US_PARTNER_PAGES).toHaveLength(4);
    expect(JSON.stringify(US_PARTNER_GROUPS)).not.toContain("businesses-organizations");
    expect(JSON.stringify(US_PARTNER_GROUPS)).not.toMatch(/individuals|families|\/us\/benefit-plan\//i);
    for (const path of partners) expect(JSON.stringify(US_PAGE_CONTENT[path])).not.toMatch(/Individual and Family|Individuals and families|Individuals & families|\$15\/month|\$30\/month/i);
    expect(US_PAGE_CONTENT["/us/partners/individuals-families"]).toBeUndefined();
  });
  it.each(partners)("has three steps, five FAQs and a real local discussion anchor for %s", async path => {
    const copy=US_PAGE_CONTENT[path];
    expect(copy.steps).toHaveLength(3);
    expect(copy.faqs).toHaveLength(5);
    const customer = isUsCustomerPath(path);
    expect(copy.primaryCta).toBe(customer ? "Discuss your group’s needs" : "Discuss a partnership");
    expect(copy.primaryHref).toBe(customer ? "#business-discussion" : "#partner-discussion");
    const html=(await resolveSSRContent(path))!.html;
    expect(html).toContain(`id="${customer ? "business" : "partner"}-discussion"`);
    expect(html).toContain(`href="mailto:support@dentasmart.ai?subject=DentaSmart%20${customer ? "business%20benefits" : "partnership"}%20discussion"`);
    expect(html).toContain("Opens your email app only");
    expect(html).toContain("Do not email patient names, records, images or health information");
    expect(html).not.toMatch(/<form|<input|Willamette|Eric|testimonial|commission rate|revenue share of/i);
    expect(html).not.toMatch(/staging preview|Check my ZIP|data-us-payment-state/i);
  });
  it("preserves the clinic proposal and network distinction", () => {
    const copy=JSON.stringify(US_PAGE_CONTENT["/us/partners/dentists-dsos"]);
    for (const phrase of ["dental support organization", "proposed", "consent", "not current settings", "licensed dentist", "approve", "not individually dentist-reviewed", "different arrangements", "fee-for-service", "capitated"]) expect(copy).toContain(phrase);
    expect(copy).not.toMatch(/Willamette|HIPAA.certified|guaranteed.revenue|automatic.integration/i);
  });
  it("qualifies employer rollout and association scope", () => {
    const copy=JSON.stringify(US_PAGE_CONTENT["/us/partners/businesses-organizations"]);
    for (const phrase of ["0% to 100%", "QR code", "operational confirmation", "not confirmed arrangements for associations", "claims baseline"]) expect(copy).toContain(phrase);
  });
  it("links pricing, insurance explanation and partners to the first-party comparison", async () => {
    for (const path of ["/us/pricing", "/us/dental-discount-plan-vs-insurance", ...partners]) expect((await resolveSSRContent(path))!.html).toContain('href="/us/compare-dental-costs/"');
    const ui=source("client/src/pages/us/UsExperience.tsx");
    expect(ui).toContain('<UsCostComparison />');
    expect(ui).toContain('id={isCustomer ? "business-discussion" : "partner-discussion"}');
    expect(ui).not.toMatch(/chatgpt\.site|<iframe|type="email"|\.useMutation\(|fetch\(/);
  });
  it("gives the replacement calculator a truthful static method and local privacy summary", async () => {
    const html=(await resolveSSRContent("/us/compare-dental-costs/"))!.html;
    for (const text of ["Enable JavaScript", "full annual premiums", "patient treatment estimate", "same people and care", "dated historical examples", "self-funded paid claims plus administration", "0% AI care reduction", "Local save, autosave", "Answers are not submitted to an API", "share link contains readable scenario assumptions", "does not verify enrollment eligibility"]) expect(html).toContain(text);
    expect(html).not.toMatch(/<input|<form|recommended winner|Inputs are temporary and are not sent, saved/i);
    const copy=US_PAGE_CONTENT["/us/compare-dental-costs"];
    expect(copy.steps).toHaveLength(3);
    expect(copy.faqs).toHaveLength(5);
    expect(copy.primaryHref).toBe("#cost-calculator");
  });
});
