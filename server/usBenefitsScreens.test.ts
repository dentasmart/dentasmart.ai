import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const source = read("client/src/pages/us/UsExperience.tsx");
const css = read("client/src/pages/us/us-experience.css");

describe("Approved Benefits Plan screenshots with December 12 Individual monthly selection", () => {
  it("uses four complete supplied screens with the genuine Individual monthly selector", () => {
    for (const path of [
      "dentasmart-benefits-individual-monthly-20261212_1dd4c02b.jpeg",
      "dentasmart-benefits-agreements_c6379c28.webp",
      "dentasmart-benefits-provider-search_4122e5d0.webp",
      "dentasmart-benefits-member-details_c5a48b72.webp",
    ]) expect(source).toContain(`/manus-storage/public/${path}`);
    expect(source).not.toContain("dentasmart-benefits-family-yearly_b2339186.webp");
    expect(source).toContain("Individual is $15/month. $180 illustrates 12 months of use, not a 12-month commitment.");
    expect(source).toContain("width: 738, height: 1600");
    expect(source).toContain("width: 1170, height: 2532");
    expect(source).toContain("width: 739, height: 1600");
  });
  it("uses the existing photo and current owner-approved report-navigation assets without fabricated results", () => {
    expect(source).toContain("dentasmart-app-free-quick-check_303190e3.webp");
    expect(source).toContain("dentasmart-ai-report-sections-20261208_19803ba1.webp");
    expect(source).not.toContain("dentasmart-app-ai-report-sections_5245a13a.webp");
    expect(source).toContain("width: 852, height: 1846");
    expect(source).toContain("not six required photos");
    expect(source).toContain("not a patient’s results");
    expect(source).not.toMatch(/dentasmart-benefits-(?:fee|checkout|app-store)/);
  });
  it("binds membership, provider, agreements and report views to relevant page roles", () => {
    expect(source).toContain('path === "/us/find-a-dentist" ? ["providers"]');
    expect(source).toContain('path === "/us/benefit-plan" ? ["membership", "member"]');
    expect(source).toContain('path === "/us/join" || path === "/us/faqs" ? ["agreements"]');
    expect(source).toContain('path === "/us/download" ? ["quick"]');
    expect(source).toContain('"/us/pricing": { title: "Review the membership and agreements.", screens: ["membership", "agreements"] }');
    expect(source).toContain('<ContextScreens path={page.path} />');
    const catalog = source.slice(source.indexOf("const contextScreens"), source.indexOf("function ContextScreens"));
    expect(catalog).not.toContain('"/us/compare-dental-costs"');
  });
  it("labels sample card data, nonlive directory results and web-first purchase boundaries", () => {
    expect(source).toContain("Names, numbers and dates are illustrative, not a live membership.");
    expect(source).toContain("Directory example, not live search results.");
    expect(source).toContain("Discounts vary by provider, location and procedure.");
    expect(source).toContain("An app agreement screen, not web checkout.");
    expect(source).toContain("Download the app for iOS or Android to check participating dentists before joining. Explore the Benefits Plan on U.S. pricing, then buy through DentaSmart login on the website.");
    expect(source).not.toMatch(/Cancel within 30 days for a full refund|Save -2%/);
  });
  it("keeps the full source visible and offers native keyboard-accessible full-size viewing", () => {
    expect(source).toContain('href={screen.src} target="_blank" rel="noopener noreferrer"');
    expect(source).toContain('width={screen.width} height={screen.height}');
    expect(source).toContain('loading={eager ? "eager" : "lazy"}');
    expect(source).toContain("opens a new tab");
    expect(css).toContain(".us-screen-link:focus-visible");
    expect(css).toContain("object-fit: contain");
    expect(css).toContain(".us-context-screens { grid-template-columns: 1fr;");
  });
});
