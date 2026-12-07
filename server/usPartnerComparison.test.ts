import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { US_PAGE_CONTENT, US_PARTNER_AUDIENCES } from "../shared/usPageContent";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const partners = ["/us/partners", "/us/partners/businesses-organizations", "/us/partners/brokers-consultants", "/us/partners/dentists-dsos"];

describe("U.S. partner and comparison expansion", () => {
  it("maps the four supplied audiences without duplicating consumer owners", () => {
    expect(US_PARTNER_AUDIENCES.map(x => x.href)).toEqual([
      "/us/partners/businesses-organizations/", "/us/partners/brokers-consultants/", "/us/partners/dentists-dsos/", "/us/benefit-plan/",
    ]);
    expect(US_PARTNER_AUDIENCES.map(x => x.title)).toEqual(["Businesses & organizations", "Brokers & consultants", "Dentists & DSOs", "Individuals & families"]);
    expect(US_PAGE_CONTENT["/us/partners/individuals-families"]).toBeUndefined();
  });
  it.each(partners)("has three steps, five FAQs and a real local discussion anchor for %s", async path => {
    const copy=US_PAGE_CONTENT[path];
    expect(copy.steps).toHaveLength(3);
    expect(copy.faqs).toHaveLength(5);
    expect(copy.primaryCta).toBe("Discuss a partnership");
    expect(copy.primaryHref).toBe("#partner-discussion");
    const html=(await resolveSSRContent(path))!.html;
    expect(html).toContain('id="partner-discussion"');
    expect(html).toContain('href="mailto:support@dentasmart.ai?subject=DentaSmart%20partnership%20discussion"');
    expect(html).toContain("Opens your email app only");
    expect(html).toContain("Do not email patient names, records, images or health information");
    expect(html).not.toMatch(/<form|<input|Willamette|Eric|testimonial|commission rate|revenue share of/i);
    expect(html).toContain("Vermont, Utah and Washington");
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
    expect(ui).toContain('id="partner-discussion"');
    expect(ui).not.toMatch(/chatgpt\.site|<iframe|type="email"|\.useMutation\(|fetch\(/);
  });
  it("gives the comparison a static method, no fabricated interactive result", async () => {
    const html=(await resolveSSRContent("/us/compare-dental-costs/"))!.html;
    for (const text of ["Enable JavaScript", "full annual premiums", "patient treatment estimate", "confirmed participating-office", "same people and care", "No self-funded claim forecast", "not included", "does not verify enrollment eligibility"]) expect(html).toContain(text);
    expect(html).not.toMatch(/<input|<form|recommended winner|AI savings rate/i);
    const copy=US_PAGE_CONTENT["/us/compare-dental-costs"];
    expect(copy.steps).toHaveLength(3);
    expect(copy.faqs).toHaveLength(5);
    expect(copy.primaryHref).toBe("#cost-calculator");
  });
});
