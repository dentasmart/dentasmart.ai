import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { getUsRedesignPage, US_REDESIGN_PAGES, US_REDESIGN_REDIRECTS } from "../shared/usRedesign";
import { isDentalCalculatorPath } from "../shared/privacyRoutes";
import { staticRoutes } from "../shared/routes";
import { injectMetaTags } from "./metaTags";

const root = process.env.QA_ROOT || process.cwd();
const source = (path: string) => readFileSync(resolve(root, path), "utf8");
describe("supplied U.S. redesign integration", () => {
  it("owns the 24 supplied routes plus two resources, two city guides and five permanent aliases", () => {
    expect(Object.keys(US_REDESIGN_PAGES)).toHaveLength(28);
    expect(Object.keys(US_REDESIGN_REDIRECTS)).toHaveLength(5);
    for (const path of Object.keys(US_REDESIGN_PAGES)) {
      expect(staticRoutes.some(route => route.path === path)).toBe(true);
      expect(getUsRedesignPage(path + "/?billing=yearly")).toBe(US_REDESIGN_PAGES[path]);
    }
    for (const path of Object.keys(US_REDESIGN_REDIRECTS)) {
      expect(staticRoutes.find(route => route.path === path)?.inSitemap).toBe(false);
    }
    expect(getUsRedesignPage("/us/missing-page/")).toBeUndefined();
  });
  it("retains supplied exact tagline and plan/billing destinations", () => {
    expect(getUsRedesignPage("/us/")?.html).toContain("Better Teeth. Lower Costs.");
    expect(getUsRedesignPage("/us/pricing/")?.html).toContain("https://subscription.dentasmart.ai/checkout?plan=insights_family_yearly");
    expect(getUsRedesignPage("/us/join/")?.html).toContain("https://subscription.dentasmart.ai/login");
  });
  it("retains every supplied title in initial title and social metadata", () => {
    const template = '<head><title>__PAGE_TITLE__</title><meta property="og:title" content="__PAGE_TITLE__" /><meta name="twitter:title" content="__PAGE_TITLE__" /></head>';
    for (const page of Object.values(US_REDESIGN_PAGES)) {
      const html = injectMetaTags(template, page);
      expect(html).toContain(`<title>${page.title}</title>`);
      expect(html).toContain(`property="og:title" content="${page.title}"`);
      expect(html).toContain(`name="twitter:title" content="${page.title}"`);
    }
    expect(source("client/src/components/SEO.tsx")).toContain('textMetadataOwner === "us" ? title : formatPageTitle(title)');
  });
  it("keeps the existing title normalization outside known U.S. pages", () => {
    const html = injectMetaTags('<head><title>__PAGE_TITLE__</title></head>', {
      title: "Team | Your Personal AI Dentist in Your Pocket",
      description: "Our team", canonical: "https://dentasmart.ai/team/",
    });
    expect(html).toContain("<title>Team | DentaSmart</title>");
  });
  it("preserves the four-step calculator and complete static plan database", () => {
    const calculator = getUsRedesignPage("/us/compare-dental-costs/")!.html;
    expect(calculator.match(/data-step="/g)).toHaveLength(4);
    for (const anchor of ["cost-calculator", "plan-finder", "ai-scenario", "treatment-costs"]) expect(calculator).toContain(`id="${anchor}"`);
    expect(existsSync(resolve(root, "client/public/us/assets/plans/catalog.json"))).toBe(true);
    expect(existsSync(resolve(root, "client/public/us/assets/plans/TX.json"))).toBe(true);
    expect(existsSync(resolve(root, "client/public/us/assets/plans/CA.json"))).toBe(true);
  });
  it("keeps calculator and entered quotes outside visitor SDK capture", () => {
    expect(isDentalCalculatorPath("/us/compare-dental-costs/")).toBe(true);
    expect(source("client/index.html")).toContain('!/^\\/us(?:\\/|$)/.test(window.location.pathname)');
    expect(source("client/src/pages/us/UsRedesignExperience.tsx")).toContain("Tracking preferences");
    expect(source("client/src/lib/origamiVisitors.ts")).toContain('/^\\/us(?:\\/|$)/.test(window.location.pathname)');
  });
  it("supports adult ages through 100 without inventing sample premiums", () => {
    const runtime = source("client/src/pages/us/redesignRuntime.js");
    const start = runtime.indexOf("const DentalCosts");
    const end = runtime.indexOf('if(typeof module', start);
    const model = vm.runInNewContext(runtime.slice(start, end) + ";DentalCosts;");
    const plan = {src: "fed", g: [{r: Array(20).fill(100)}]};
    for (const age of [18, 19, 22, 61, 99, 100]) expect(model.rate(plan, 0, model.profile(1, 0, age))).toBeNull();
    expect(model.rate(plan, 0, model.profile(1, 0, 40))).toBe(100);
    for (const childAge of [15, 16, 17, 18]) expect(model.rate(plan, 0, {...model.profile(2, 2, 40), childAge})).toBeNull();
    expect(model.rate(plan, 0, {...model.profile(2, 2, 40), childAge: 14})).toBe(100);
    expect(source("client/src/pages/us/calculatorAgeControls.ts")).toContain("age <= 100");
    expect(source("client/src/pages/us/calculatorAgeControls.ts")).toContain('childAge.max = "18"');
  });
  it("does not instantiate visitor SDKs on redesigned financial-input pages", () => {
    const bootstrap = source("client/index.html").match(/<script>\s*([\s\S]*?)<\/script>/)![1];
    for (const path of ["/us/", "/us/dental-discount-plan-vs-insurance/", "/us/compare-dental-costs/"]) {
      const window = {location: {pathname: path}};
      vm.runInNewContext(bootstrap, {window, document: {createElement: () => { throw new Error("SDK must not be loaded"); }}});
      expect(window).not.toHaveProperty("origami");
    }
  });
  it("uses the supplied lifecycle adapter without runtime eval", () => {
    const runtime = source("client/src/pages/us/redesignRuntime.js");
    expect(runtime).toContain("export function initializeRedesign(root)");
    expect(runtime).toContain("__cleanup");
    expect(runtime).not.toMatch(/\beval\s*\(|new Function\s*\(/);
    expect(source("client/src/pages/us/us-redesign.css")).toContain(".ds-us-redesign");
  });
});
