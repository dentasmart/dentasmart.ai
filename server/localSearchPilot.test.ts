import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn(async () => []), getBlogPostBySlug: vi.fn(async () => null) }));
vi.mock("./db", () => ({ getDb: vi.fn(async () => null) }));
import { getUsRedesignPage } from "../shared/usRedesign";
import { staticRoutes } from "../shared/routes";
import { resolveSSRContent } from "./ssrContent";
import { resolveMetaTags } from "./metaTags";
import { getTargetedCostGuide, renderTargetedCostGuideHtml } from "../shared/existingEstimateGuides";
import { getPilotPriceInfo, isPilotCostPath, renderPilotPriceInfo } from "../shared/localCostPilot";
import { injectSSRContent } from "./_core/vite";
const old = JSON.parse(execFileSync("git", ["show", "6028f98:shared/usRedesignPages.json"], { encoding: "utf8" }));
const current = JSON.parse(readFileSync("shared/usRedesignPages.json", "utf8"));
const cities = ["houston", "dallas"];
const costs = ["dental-crown-cost", "root-canal-cost", "dental-cleaning-cost"];
describe("December 30 local patient-resource pilot", () => {
  it.each(cities)("has one distinct source-owned route for %s, with metadata and raw content parity", async city => {
    const path = `/us/dental-care/${city}-tx`;
    const page = getUsRedesignPage(path)!;
    expect(page.html.match(/<h1\b/g)).toHaveLength(1);
    expect(page.html).toContain(`Dental care without insurance in ${city === "houston" ? "Houston" : "Dallas"}, TX: costs and options`);
    expect(page.canonical).toBe(`https://dentasmart.ai${path}/`);
    expect(staticRoutes.filter(x => x.path === path)).toHaveLength(1);
    expect((await resolveSSRContent(path))?.html).toBe(page.html);
    expect((await resolveMetaTags(path))?.title).toBe(page.title);
    expect(page.html).toContain('href="/us/compare-dental-costs/"');
    expect(page.html).toContain("Discount plan, this is not insurance.");
    expect(page.html).toContain("Utah, Vermont and Washington");
    expect(page.html).toContain("90,000+ dentists");
    expect(page.html).toContain("not DentaSmart partners");
    expect(page.html).not.toMatch(/LocalBusiness|"Dentist"|AggregateRating|data-resource-opt-in|<iframe/);
  });
  it("retains Houston financial-assistance/referral limits and municipal age/pregnancy rules", () => {
    const page = getUsRedesignPage("/us/dental-care/houston-tx")!.html;
    expect(page).toContain("established adult Harris Health patients");
    expect(page).toContain("valid financial assistance plan");
    expect(page).toContain("referral from their primary care physician");
    expect(page).toContain("90 days after delivery");
    expect(page).toContain("Oct. 29, 2024");
    expect(page).toContain("winter closure");
    expect(page).toContain("Initial urgent exam");
    expect(page).toContain("$32");
    expect(page).not.toContain("$70");
  });
  it("retains Dallas screening, referral, closed applications and source-specific fees", () => {
    const page = getUsRedesignPage("/us/dental-care/dallas-tx")!.html;
    expect(page).toContain("Adults aged 18 and older");
    expect(page).toContain("do not currently accept dental insurance");
    expect(page).toContain("a referral is required");
    expect(page).toContain("currently labeled closed");
    expect(page).toContain("service-areas/");
    expect(page).toContain("$70");
    expect(page).toContain("$131");
    expect(page).toContain("not a cleaning or treatment package");
    expect(page).not.toContain("$32");
  });
  it("changes no existing U.S. record except the three explicitly scoped links/help pages", () => {
    for (const [path, page] of Object.entries(old)) {
      if (["/us/resources", "/us/affordable-dental-care", "/us/find-a-dentist"].includes(path)) {
        expect(current[path].html).toContain((page as any).html.split("</main>")[0]);
        expect(current[path]).toEqual({ ...(page as any), html: current[path].html });
      } else expect(current[path]).toEqual(page);
    }
    expect(Object.keys(current).length).toBe(Object.keys(old).length + 8);
  });
  it.each(costs)("gives %s substantive shared method and full raw guide content", async slug => {
    const info = getPilotPriceInfo(slug)!;
    const guide = getTargetedCostGuide(slug)!;
    const html = renderTargetedCostGuideHtml(guide);
    expect(info.scenarios).toHaveLength(3);
    expect(html).toContain(renderPilotPriceInfo(slug));
    expect(html).toContain("80th-percentile benchmark from 2025");
    expect(html).toContain("July 6, 2026");
    expect(html).toContain("does not predict your savings");
    expect(html).toContain("This is not a clinician review date.");
    expect(html).toContain("/us/dental-care/houston-tx/");
    expect(html).toContain("/us/dental-care/dallas-tx/");
    for (const section of guide.sections) expect(html).toContain(section.heading);
    expect((await resolveSSRContent(`/dental-costs/${slug}/`))?.html).toBe(html);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain("quote is optional and insufficient alone");
  });
  it("keeps all nonpilot cost paths and injection byte behavior unchanged", () => {
    for (const slug of ["dental-implant-cost", "dentures-cost", "braces-cost", "dental-crown-cost-extra"]) {
      expect(getPilotPriceInfo(slug)).toBeUndefined();
      expect(isPilotCostPath(`/dental-costs/${slug}/`)).toBe(false);
      expect(renderPilotPriceInfo(slug)).toBe("");
    }
    const shell = '<head></head><div id="root"></div>';
    const unchanged = injectSSRContent(shell, "<article>Control</article>");
    expect(unchanged).toBe('<head></head><noscript><div id="ssr-content" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;"><article>Control</article></div></noscript>\n    <div id="root"></div>');
    const scoped = injectSSRContent(shell, "<article>Cost answer</article>", false, true);
    expect(scoped).toContain('<main class="pilot-cost-static"><article>Cost answer</article></main>');
    expect(scoped).not.toContain("<noscript>");
  });
  it("registers only the two exact client city owners and confines styles to their main", () => {
    const app = readFileSync("client/src/App.tsx", "utf8");
    for (const city of cities) {
      expect(app).toContain(`<Route path="/us/dental-care/${city}-tx" component={UsExperience} />`);
      expect(getUsRedesignPage(`/us/dental-care/${city}-tx`)!.html).toContain('class="local-care-pilot"');
      expect(getUsRedesignPage(`/us/dental-care/${city}-tx`)!.html).toContain(".ds-us-redesign .local-care-pilot .resource-grid");
    }
    expect(app).not.toContain('<Route path="/us/dental-care/:');
  });
  it("keeps actual app-only finder and support rather than opening ZIP search or adding an API", () => {
    const page = getUsRedesignPage("/us/find-a-dentist")!.html;
    expect(page).toContain('id="app-finder-help"');
    expect(page).toContain('href="#app-finder-help"');
    expect(page).toContain("does not perform a public ZIP search");
    expect(page).toContain("If access is unavailable");
    expect(page).toContain("mailto:support@dentasmart.ai");
    expect(page).not.toContain('name="zip"');
  });
});
