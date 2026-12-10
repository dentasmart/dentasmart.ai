import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolveStaticSchemaMarkup } from "../shared/schemaOwnership";

const source = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");
const surfaces = [
  "client/src/components/BenefitsCarousel.tsx",
  "client/src/components/StructuredData.tsx",
  "client/src/components/us/calculator/common.tsx",
  "client/src/lib/dentalCalculator/pdf.ts",
  ...["Answers", "BestAiDentalApps", "ComparePage", "DentaSmartVsChatGPT", "Download", "Employers", "FAQs", "Features", "FreeAiTeethScanner", "Home", "HowItWorks", "InstantScan", "Pricing", "Stories", "VsDentalCom", "VsDentistryOne"].map(name => `client/src/pages/${name}.tsx`),
  "client/src/pages/governance/GovernancePage.tsx",
  "client/src/pages/us/UsExperience.tsx",
  "shared/schemaOwnership.ts",
  "shared/usBenefits.ts",
  "shared/usPageContent.ts",
  "shared/usPartnerPages.ts",
  "server/ssrContent.ts",
];

describe("Dr. Din Personal AI Dentist positioning", () => {
  it.each(surfaces)("explains the role, availability and permitted context on %s", file => {
    const text = source(file);
    expect(text).toContain("Personal AI Dentist");
    expect(text).toContain("24/7");
    expect(text).toMatch(/dentistry\s+knowledge/i);
    expect(text).toMatch(/(?:available|permitted|selected profile|records you)/i);
    expect(text).toMatch(/(?:dental|saved|oral.health) history/i);
    expect(text).toMatch(/reports/i);
    expect(text).not.toMatch(/(?:trained|retrained) on (?:your|the patient|private)/i);
  });

  it("keeps conversational AI replies separate from licensed-dentist report approval", () => {
    const us = source("shared/usPageContent.ts");
    expect(us).toContain("Dr. Din replies are AI-generated and not individually dentist-reviewed.");
    expect(us).toContain("Every AI-generated report is reviewed and approved by licensed dentists before delivery.");
    const global = source("client/src/pages/Features.tsx");
    expect(global).toMatch(/Individual chat replies are AI-generated and are not individually reviewed by a dentist/);
    expect(global).toContain("Dr. Din cannot examine you or provide hands-on care.");
  });

  it("keeps documented access limits and separate family records", () => {
    const copy = source("shared/usPageContent.ts") + source("client/src/pages/FAQs.tsx") + source("client/src/pages/Stories.tsx");
    expect(copy).toMatch(/10 (?:free )?messages/i);
    expect(copy).toMatch(/30 days/);
    expect(copy).toMatch(/active (?:subscription|membership)/i);
    expect(copy).toMatch(/(?:separate profiles|records separate|separate records|person's records|family profile)/i);
    expect(copy).not.toMatch(/(?:unlimited free|free unlimited) (?:Dr\. Din|chat|messages)/i);
  });

  it("synchronizes schema prose without changing three-step ownership or offer structure", () => {
    const schemas = resolveStaticSchemaMarkup("/how-it-works/", { title: "How DentaSmart Works", description: "Existing product journey", canonical: "https://dentasmart.ai/how-it-works/" });
    const howTo = schemas.find(item => item["@type"] === "HowTo");
    const steps = howTo?.step as Array<Record<string, unknown>>;
    expect(steps).toHaveLength(3);
    expect(steps.map(step => step.position)).toEqual([1, 2, 3]);
    expect(steps[2].text).toContain("Personal AI Dentist, available 24/7");
    expect(steps[2].text).toContain("Individual chat answers are AI-generated and are not individually reviewed by dentists.");
  });

  it("preserves Benefits Plan conversion and both mobile platforms", () => {
    const us = source("client/src/pages/us/UsExperience.tsx");
    expect(us).toContain("Explore Dental Benefits Plan");
    expect(us).toContain('href="/us/pricing/"');
    expect(source("client/src/components/us/UsNavigation.tsx")).toContain("Explore Dental Benefits Plan");
    expect(source("client/src/components/us/UsNavigation.tsx")).not.toContain("US_BENEFITS_LOGIN_URL");
    expect(source("shared/schemaOwnership.ts")).toContain('operatingSystem: "iOS, Android"');
  });

  it("centers only the U.S. logo lockups and preserves their exact tagline", () => {
    const css = source("client/src/pages/us/us-experience.css");
    expect(css).toMatch(/\.us-experience \.us-brand \{[^}]*align-items: center/);
    expect(css).toMatch(/\.us-experience \.us-footer-brand > \.us-footer-tagline \{[^}]*width: 168px; text-align: center/);
    for (const file of ["client/src/components/us/UsNavigation.tsx", "client/src/components/us/UsFooter.tsx"]) {
      expect(source(file)).toContain("Better Teeth. Lower Costs");
      expect(source(file)).not.toContain("Better Teeth. Lower Costs.");
    }
  });
});
