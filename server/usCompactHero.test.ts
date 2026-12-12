import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { US_BENEFIT_OFFERS, US_BENEFITS_LOGIN_URL } from "../shared/usBenefits";

const source = readFileSync(new URL("../client/src/pages/us/UsExperience.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../client/src/pages/us/us-experience.css", import.meta.url), "utf8");

describe("compact U.S. desktop hero", () => {
  it("retains natural document flow rather than clipping hero content", () => {
    expect(css).toContain("@media (min-width: 1024px) and (max-height: 800px)");
    expect(css).toContain("100svh - 330px");
    expect(css).not.toMatch(/\.us-hero\s*\{[^}]*\b(?:height|max-height):/);
    expect(css).not.toMatch(/\.us-hero[^{}]*\{[^}]*overflow\s*:\s*(?:hidden|clip)/);
    expect(css).toContain("object-fit: contain");
  });
  it("leads with only Benefits Plan and the actual four-choice selector", () => {
    const pricing = source.slice(source.indexOf("function PricingChoices()"), source.indexOf("const appScreens"));
    expect(pricing.match(/<article/g)).toHaveLength(1);
    for (const value of ["DentaSmart Benefits Plan", "Personal AI Dentist", "Nationwide Discounted Dental Network with 90,000+ dentists", "<PriceOffers compact />", "All three digital assessments are unlimited"]) expect(pricing).toContain(value);
    expect(pricing).not.toMatch(/\$19.99|\$29.99|\$74.99|\$149.99|Start with the app|See app-only details/);
    expect(source.indexOf("{isPricing && <StandalonePricing />}" )).toBeLessThan(source.indexOf('<section className="us-answer-section'));
    expect(source).toContain('href="#app-only">Standalone Personal AI Dentist');
  });
  it("keeps monthly billing terms, illustrative total and member count visible in compact selection", () => {
    const compact = source.slice(source.indexOf("if (compact) return"), source.indexOf("return <><div className=\"us-offer-heading\""));
    for (const value of ["offer.price", "offer.cadence", "offer.commitment", "offer.total", "offer.members"]) expect(compact).toContain(value);
    expect(US_BENEFIT_OFFERS.filter(x => x.id.endsWith("monthly")).map(x => [x.price, x.commitment, x.total])).toEqual([
      ["$15", "No 12-month commitment", "$180 for 12 months of use"],
      ["$30", "No 12-month commitment", "$360 for 12 months of use"],
    ]);
    expect(source).toContain("Confirm your final selection after sign-in. Treatment is paid separately.");
    expect(US_BENEFITS_LOGIN_URL).toBe("https://subscription.dentasmart.ai/login");
  });
  it("preserves detailed benefits and free-account chat limits below the compact choices", () => {
    expect(source).toContain("<DigitalBenefits />");
    expect(source).toContain("Every AI-generated report is reviewed and approved by licensed dentists before delivery.");
    expect(source).toContain("Dr. Din replies are AI-generated and not individually dentist-reviewed.");
    expect(source).toContain("10 Dr. Din messages once per account, not each month");
    expect(source).toContain("With or without dental insurance");
  });
});
