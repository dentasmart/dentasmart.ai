import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { getUsRedesignPage, US_REDESIGN_PAGES } from "../shared/usRedesign";
import { staticRoutes } from "../shared/routes";
import { resolveMetaTags, injectMetaTags } from "./metaTags";

const newPaths = ["/us/resources", "/us/treatment-plan-review"];
const decisionPaths = ["/us/affordable-dental-care", "/us/dental-discount-plan-vs-insurance", "/us/organizations"];
const template = '<head><title>__PAGE_TITLE__</title><meta name="description" content="__PAGE_DESCRIPTION__"><meta property="og:title" content="__PAGE_TITLE__"><meta name="twitter:title" content="__PAGE_TITLE__"><link rel="canonical" href="__PAGE_CANONICAL__"></head>';
describe("U.S. high-intent acquisition resources", () => {
  it.each(newPaths)("registers distinct source-controlled route %s", path => {
    const page = getUsRedesignPage(path)!;
    expect(page).toBeDefined();
    expect(staticRoutes.filter(r => r.path === path)).toHaveLength(1);
    expect(staticRoutes.find(r => r.path === path)?.inSitemap).not.toBe(false);
    expect(page.canonical).toBe(`https://dentasmart.ai${path}/`);
    expect(page.html.match(/<h1\b/g)).toHaveLength(1);
    expect(page.html).toContain('aria-label="Breadcrumb"');
    expect(page.html).toContain('data-resource-navigator');
    expect(page.html).toContain('href="https://subscription.dentasmart.ai/login"');
    expect(page.html).toContain('href="/us/download/"');
    expect(page.html).toContain('Better Teeth. Lower Costs.');
    expect(page.html).not.toMatch(/educational context|guaranteed savings|instant network access/i);
  });
  it.each(newPaths)("keeps metadata, canonical and title aligned on %s", async path => {
    const page = getUsRedesignPage(path)!;
    const meta = await resolveMetaTags(path + "/?ignored=true");
    expect(meta).toMatchObject({title:page.title, description:page.description,canonical:page.canonical});
    const html = injectMetaTags(template,meta!);
    expect(html).toContain(`<title>${page.title.replace(/&/g,"&amp;")}</title>`);
    expect(html).toContain(page.canonical);
    expect(page.title).toContain("DentaSmart");
  });
  it.each(newPaths)("adds only matching WebPage and BreadcrumbList data on %s", path => {
    const page = getUsRedesignPage(path)!;
    const match = page.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)!;
    const graph = JSON.parse(match[1]);
    expect(graph.map((x: {"@type": string}) => x["@type"])).toEqual(["WebPage","BreadcrumbList"]);
    expect(graph[0].url).toBe(page.canonical);
    expect(page.html).toContain(graph[0].name.replace(/&/g,"&amp;"));
    expect(graph).not.toHaveProperty("review");
  });
  it.each([...newPaths,...decisionPaths])("uses real readable screens and complete three-step guide on %s", path => {
    const html = getUsRedesignPage(path)!.html;
    expect(html).toContain('class="resource-step-grid"');
    expect(html.match(/class="resource-step-number"/g)).toHaveLength(3);
    for (const name of ["treatment-review.webp","x-ray-analysis.webp","dr-din.webp"]) {
      expect(html).toContain(`/us/assets/${name}`);
      expect(existsSync(`client/public/us/assets/${name}`)).toBe(true);
    }
    expect(html).toMatch(/valid mouth photo or supported (?:dental )?X-ray/);
    expect(html).toMatch(/reviewed and approved by licensed dentists/);
    expect(html).toContain("not individually dentist-reviewed");
    expect(html).toContain("member effective date");
  });
  it("keeps all established pages and exposes hub links through every U.S. shell", () => {
    expect(Object.keys(US_REDESIGN_PAGES)).toHaveLength(34);
    for (const page of Object.values(US_REDESIGN_PAGES)) {
      expect(page.html).toContain('href="/us/resources/"');
      expect(page.html).toContain('href="/us/treatment-plan-review/"');
      expect(page.html).toContain('href="https://subscription.dentasmart.ai/login"');
      expect(page.html).toContain('https://apps.apple.com/us/app/dentasmart/id6670311232');
      expect(page.html).toContain('https://play.google.com/store/apps/details?id=com.dentaSmart.app.android');
    }
  });
  it("links every new savings mention to existing sample-fees anchor and preserves exclusions", () => {
    for (const path of newPaths) {
      const html = getUsRedesignPage(path)!.html;
      expect(html).toContain('href="/us/pricing/#sample-dental-fees">save 20%–50%</a>');
      expect(html).toContain("Utah, Vermont and Washington");
      expect(html).toContain("no 12-month commitment");
      expect(html).toContain("discount plan, not insurance");
      expect(html).toContain("90,000+ dentists");
      expect(html).toContain("$29.99 per case");
    }
  });
  it("provides a real mailto fallback without pretending to save a contact request", () => {
    for (const path of [...newPaths,...decisionPaths]) {
      const html = getUsRedesignPage(path)!.html;
      expect(html).toContain('href="mailto:support@dentasmart.ai"');
      expect(html).toContain("Please do not send dental or medical records here.");
      if (path === "/us/resources") {
        expect(html).toContain("it does not save a support request.");
        expect(html).toContain("data-resource-opt-in");
        expect(html).toContain("Saving a request does not send an email");
      } else {
        expect(html).toContain("No request is saved on this page.");
        expect(html).not.toContain('type="email"');
      }
    }
  });
  it("keeps new sensitive answers out of tracking attributes and embedded state", () => {
    const html = newPaths.map(p=>getUsRedesignPage(p)!.html).join("");
    expect(html).not.toMatch(/data-(?:analytics|gtag|pixel|conversion|insurance|symptom)=/);
    expect(html).not.toContain("https://www.facebook.com/tr");
    expect(readFileSync("scripts/prerender.mjs","utf8")).toContain("regionalPage ? regionalPage.canonical");
  });
});
