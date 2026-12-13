import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { getUsRedesignPage } from "../shared/usRedesign";
import { injectMetaTags } from "./metaTags";

const root = process.env.QA_ROOT || process.cwd();
const page = getUsRedesignPage("/us/personal-ai-dentist/")!;
const features = [
  ["x-ray-analysis", "x-ray-analysis.webp"],
  ["mouth-image-analysis", "mouth-photo-analysis.webp"],
  ["oral-health-score", "oral-health-score.webp"],
  ["risk-assessments", "risks.webp"],
  ["treatment-considerations", "treatment-considerations.jpeg"],
  ["dr-din", "dr-din.webp"],
];

describe("Personal AI Dentist feature walkthrough", () => {
  it.each(features)("renders %s with an approved screenshot and feature jump", (anchor, asset) => {
    expect(page.html).toContain(`id="${anchor}"`);
    expect(page.html).toContain(`href="#${anchor}"`);
    expect(page.html).toContain(`src="/us/assets/${asset}"`);
    expect(page.html).toContain(`href="/us/assets/${asset}" data-enlarge`);
    expect(existsSync(resolve(root, "client/public/us/assets", asset))).toBe(true);
  });

  it("explains score history without fabricating a graph or clinical result", () => {
    expect(page.html).toContain("Oral Health Score graph brings completed");
    expect(page.html).toContain("Each assessment keeps its own score");
    expect(page.html).toContain("score-detail example");
    expect(page.html).toContain("not continuous monitoring or guaranteed improvement");
    expect(page.html).toContain('href="/us/assets/assessment-history.png" data-enlarge');
    expect(existsSync(resolve(root, "client/public/us/assets/assessment-history.png"))).toBe(true);
  });

  it("distinguishes contextual AI chat from dentist-reviewed and approved reports", () => {
    expect(page.html).toContain("your available dental history, analysis and reports");
    expect(page.html).toContain("available 24/7");
    expect(page.html).toContain("Chat replies are AI-generated and are not individually dentist-reviewed");
    expect(page.html).toContain("Every AI-generated report is reviewed and approved by licensed dentists before delivery");
  });

  it("keeps examples, assessed scope and treatment choices qualified", () => {
    expect(page.html).toContain("not a prediction of your findings or results");
    expect(page.html).toContain("Risks are case-specific possibilities, not predictions");
    expect(page.html).toContain("You and your treating dentist decide what care to pursue");
    expect(page.html).toContain("not an independently verified ranking");
    expect(page.html).toContain("Your dentist decides when new X-rays are needed");
  });

  it("preserves existing page sections, global pricing, account and both store destinations", () => {
    for (const anchor of ["early-detection", "second-opinion", "personal-ai-dentist-plans", "app-only"]) {
      expect(page.html).toContain(`id="${anchor}"`);
    }
    for (const url of [
      "https://dentasmart.ai/?view=app",
      "https://subscription.dentasmart.ai/login",
      "https://dentasmart.ai/pricing/?plan=family#complete-care",
      "https://apps.apple.com/us/app/dentasmart/id6670311232",
      "https://play.google.com/store/apps/details?id=com.dentaSmart.app.android",
    ]) expect(page.html).toContain(`href="${url}"`);
    expect(page.html).toContain("Get DentaSmart for iOS and Android");
    expect(page.html).toContain("90,000+ dentists");
    expect(page.html.match(/<h1>/g)).toHaveLength(1);
    expect(page.html.match(/<main /g)).toHaveLength(1);
  });

  it("preserves the supplied page title and synchronized social title", () => {
    const result = injectMetaTags('<head><title>__PAGE_TITLE__</title><meta property="og:title" content="__PAGE_TITLE__" /><meta name="twitter:title" content="__PAGE_TITLE__" /></head>', page);
    expect(page.title).toBe("Your Personal AI Dentist | DentaSmart");
    expect(result).toContain(`<title>${page.title}</title>`);
    expect(result).toContain(`property="og:title" content="${page.title}"`);
    expect(result).toContain(`name="twitter:title" content="${page.title}"`);
  });

  it("uses matching scoped styles in React and initial HTML", () => {
    const css = readFileSync(resolve(root, "client/src/pages/us/us-redesign.css"), "utf8");
    expect(readFileSync(resolve(root, "client/public/us/assets/scoped-styles.css"), "utf8")).toBe(css);
    expect(css).toContain(".ds-us-redesign .personal-ai-feature");
  });
});
