import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { resolveMetaTags } from "./metaTags";
import { resolveSSRContent } from "./ssrContent";
import { resolveStaticSchemaMarkup } from "../shared/schemaOwnership";
import { formatPageTitle } from "../shared/pageTitle";

vi.mock("./db", () => ({ getDb: vi.fn(async () => null) }));
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn(async () => []), getBlogPostBySlug: vi.fn(async () => null) }));

const source = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const page = (name: string) => source(`client/src/pages/${name}.tsx`);
const currentScreens = [
  "dentasmart-app-xray-analysis_f7d36a9f.webp",
  "dentasmart-app-treatment-review-images_1c2cfc71.webp",
  "dentasmart-app-dr-din-report_3021ed15.webp",
  "dentasmart-app-treatment-considerations_7fcd96e2.webp",
  "dentasmart-app-risk-assessment_2facea9c.webp",
  "dentasmart-app-guided-examination_e7cce448.webp",
];

describe("December 7 global product and screenshot refresh", () => {
  it.each(["Home", "Features", "HowItWorks", "Pricing", "FAQs", "Download", "InstantScan", "FreeAiTeethScanner", "Employers"])("keeps %s positioned as a Personal AI Dentist, not an educational app", (name) => {
    const text = page(name);
    expect(text).toMatch(/Personal AI Dentist/);
    expect(text).not.toMatch(/\beducational\b|\bdiagnosis\b/i);
  });

  it("makes supported analysis, treatment details, score, and Dr. Din explicit", () => {
    const home = page("Home");
    for (const phrase of ["mouth-photo and supported X-ray analysis", "treatment considerations", "suggested timelines", "risk assessments", "Oral Health Score", "Dr. Din"])
      expect(home).toContain(phrase);
    expect(home).toContain("depending on your service and submitted information");
    expect(home).toContain("reviewed and approved by licensed dentists before delivery");
    expect(home).toContain("not individually reviewed by a dentist");
    expect(home).toContain("get urgent in-person care");
    expect(home).toContain("trouble breathing or swallowing");
    expect(home).not.toMatch(/can confirm the cause of an emergency/i);
  });

  it("requires an image for assessment, with treatment plans optional", () => {
    for (const name of ["Home", "Features", "HowItWorks", "FAQs"]) {
      expect(page(name)).toMatch(/at least one valid mouth photo or supported (dental )?X-ray/i);
      expect(page(name)).toMatch(/(plan|quote).{0,200}optional|optional.{0,50}(plan|quote)/is);
    }
    const governance = source("client/src/pages/governance/GovernancePage.tsx");
    expect(governance).toContain("not enough on its own");
    expect(governance).toMatch(/individual chat answers/i);
  });

  it("uses complete current approved screens with native full-size links, not stale mockups", () => {
    const features = page("Features");
    const carousel = source("client/src/components/BenefitsCarousel.tsx");
    const combined = features + carousel + page("Home") + source("client/src/components/HowItWorksHero.tsx");
    for (const name of currentScreens) expect(combined).toContain(name);
    for (const old of ["ai-report-sections_5245a13a", "treatment-plan-review_e384bde5", "ZDzeChpbpgMeHJVN", "ChlTSVZDNZEOfine", "QmtzzNkXnZNbJvtj", "OmKqTEPOiEaBSwig", "XlgHEMbZpBAbEXnM", "MVOEXBpESLROdzsK"])
      expect(combined).not.toContain(old);
    expect(features).toContain("href={feature.image}");
    expect(features).toContain('target="_blank"');
    expect(features).toContain("object-contain");
    expect(features).toContain("Illustrative report");
    expect(carousel).toContain("href={item.image}");
    expect(carousel).toContain("aria-expanded={expanded}");
    expect(carousel).not.toContain("blur-sm");
  });

  it("uses three steps in visible hero, metadata, SSR and home HowTo schema", async () => {
    expect(source("client/src/components/HowItWorksHero.tsx")).toContain("in 3 steps.");
    const meta = await resolveMetaTags("/how-it-works/", undefined);
    expect(meta.title).toContain("3 Steps");
    const ssr = JSON.stringify(await resolveSSRContent("/how-it-works/"));
    expect(ssr).toContain("Step 1"); expect(ssr).toContain("Step 2"); expect(ssr).toContain("Step 3");
    expect(ssr).not.toContain("Step 4");
    const howTo = resolveStaticSchemaMarkup("/how-it-works/").find(schema => schema["@type"] === "HowTo");
    expect(howTo?.step).toHaveLength(3);
  });

  const metadataPages = [
    ["Home", "/"], ["Features", "/features/"], ["HowItWorks", "/how-it-works/"],
    ["Pricing", "/pricing/"], ["FAQs", "/faqs/"], ["Download", "/download/"],
    ["InstantScan", "/instant-scan/"], ["FreeAiTeethScanner", "/free-ai-teeth-scanner/"],
    ["Employers", "/employers/"], ["Stories", "/stories/"], ["Answers", "/answers/"],
  ];
  it.each(metadataPages)("keeps %s page-local and server metadata synchronized", async (name, route) => {
    const seo = page(name).split("<SEO")[1];
    const description = seo.match(/description="([^"]+)"/)![1];
    const title = seo.match(/title="([^"]+)"/)![1];
    const meta = await resolveMetaTags(route, undefined);
    expect(meta.description).toBe(description);
    expect(formatPageTitle(meta.title)).toBe(formatPageTitle(title));
  });

  it("retains the exact requested U.S. homepage label without changing the global product scope", () => {
    expect(page("us/UsExperience")).toContain('"/us": "DentaSmart · Dental Benefits Plan"');
    expect(page("Home")).toContain('canonical="https://dentasmart.ai/"');
    for (const link of ["/privacy-policy/", "/terms-of-service/", "/sms-consent/"])
      expect(source("client/src/components/Footer.tsx")).toContain(link);
  });
});
