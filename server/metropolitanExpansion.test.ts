import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn(async () => []), getBlogPostBySlug: vi.fn(async () => null) }));
vi.mock("./db", () => ({ getDb: vi.fn(async () => null) }));
import { getUsRedesignPage, US_REDESIGN_PAGES } from "../shared/usRedesign";
import { staticRoutes } from "../shared/routes";
import { resolveSSRContent } from "./ssrContent";
import { resolveMetaTags } from "./metaTags";
import { getPilotPriceInfo } from "../shared/localCostPilot";
const baseline = JSON.parse(execFileSync("git", ["show", "0429bd9:shared/usRedesignPages.json"], { encoding: "utf8" }));
const cities = ["houston-tx", "dallas-tx", "new-york-ny-nj", "los-angeles-ca", "atlanta-ga", "miami-fl", "philadelphia-pa"];
const newCities = cities.slice(2);
const main = (path: string) => getUsRedesignPage(path)!.html.match(/<main\b[\s\S]*?<\/main>/)![0];
describe("owner-authorized first metropolitan expansion batch", () => {
  it.each(cities)("gives %s visible direct Pricing in intro and membership, without a forced funnel", city => {
    const html = main(`/us/dental-care/${city}`);
    const intro = html.split('</section>')[0];
    const membership = html.slice(html.indexOf('aria-labelledby="membership-title"')).split('</section>')[0];
    for (const part of [intro, membership]) {
      expect(part).toContain('href="/us/pricing/">See DentaSmart Benefits Plan pricing</a>');
      expect(part).toContain("90,000+ dentists");
      expect(part).toContain("Discount plan, this is not insurance.");
    }
    expect(html).toContain('href="/us/compare-dental-costs/"');
    expect(html).toContain('href="/us/find-a-dentist/"');
    expect(html).toContain('href="/us/dental-care/"');
    expect(html).toContain('href="/us/organizations/"');
    expect(html).not.toMatch(/<form\b|name="zip"|LocalBusiness|AggregateRating|data-resource-opt-in/);
  });
  it.each([...cities, ""])("owns exactly one route and canonical with substantive SSR for %s", async city => {
    const path = city ? `/us/dental-care/${city}` : "/us/dental-care";
    const page = getUsRedesignPage(path)!;
    expect(page.html.match(/<h1\b/g)).toHaveLength(1);
    expect(page.canonical).toBe(`https://dentasmart.ai${path}/`);
    expect(staticRoutes.filter(x => x.path === path)).toHaveLength(1);
    expect((await resolveSSRContent(path))?.html).toBe(page.html);
    expect((await resolveMetaTags(path))?.title).toBe(page.title);
    expect((await resolveMetaTags(path))?.description).toBe(page.description);
    expect(readFileSync("client/src/App.tsx", "utf8")).toContain(`<Route path="${path}" component={UsExperience} />`);
  });
  it.each(newCities)("contains independently useful source-backed local programs for %s", city => {
    const html = main(`/us/dental-care/${city}`);
    expect(html.match(/<article class="resource-card">/g)).toHaveLength(3);
    expect(html).toContain("Local sources checked");
    expect(html).toContain("not DentaSmart partners");
    expect(html).toContain("iOS and Android");
    expect(html).toContain("Utah, Vermont and Washington");
    expect(html).not.toMatch(/\$\d|guaranteed savings|clinic near you|every local dentist/);
  });
  it("preserves exact local restrictions and current closed intake", () => {
    const ny = main("/us/dental-care/new-york-ny-nj");
    expect(ny).toContain("December 21, 2026–January 1, 2027");
    expect(ny).toContain("Clifton and Little Falls residents");
    const la = main("/us/dental-care/los-angeles-ca");
    expect(la).toContain("310-206-3904");
    expect(la).toContain("registration before using the appointment system");
    expect(la).toContain("sliding-scale cash route");
    const atlanta = main("/us/dental-care/atlanta-ga");
    expect(atlanta).toContain("February 22, 2027");
    expect(atlanta).toContain("December 30 is outside its listed fall clinical season");
    expect(atlanta).toContain("This page does not establish an adult program");
    const miami = main("/us/dental-care/miami-fl");
    expect(miami).toContain("ages 2–20");
    expect(miami).toContain("Memorial Healthcare System");
    expect(miami).toContain("No Palm Beach County program");
    const philadelphia = main("/us/dental-care/philadelphia-pa");
    expect(philadelphia).toContain("Bucks or Montgomery County");
    expect(philadelphia).toContain("employment-or-veteran");
    expect(philadelphia).toContain("Pennsylvania side");
    expect(philadelphia).toContain("New Jersey, Delaware and Maryland");
  });
  it("links only seven real city guides from the state-organized hub", () => {
    const html = main("/us/dental-care");
    const linked = [...html.matchAll(/href="(\/us\/dental-care\/[^"/]+\/)"/g)].map(x => x[1]);
    expect([...new Set(linked)].sort()).toEqual(cities.map(x => `/us/dental-care/${x}/`).sort());
    for (const state of ["Texas", "California", "New York", "New Jersey", "Georgia", "Florida", "Pennsylvania", "Delaware", "Maryland"]) expect(html).toContain(`<h2>${state}</h2>`);
    expect(html).not.toContain('href="/us/dental-care/phoenix');
    for (const path of ["/us/resources", "/us/affordable-dental-care"]) expect(main(path)).toContain('href="/us/dental-care/"');
    for (const slug of ["dental-crown-cost", "root-canal-cost", "dental-cleaning-cost"]) expect(getPilotPriceInfo(slug)?.links.some(x => x.href === "/us/dental-care/")).toBe(true);
  });
  it("preserves all other U.S. page records, calculator, finder and pricing byte-for-byte", () => {
    const permitted = ["/us/resources", "/us/affordable-dental-care", "/us/dental-care/houston-tx", "/us/dental-care/dallas-tx"];
    for (const [path, page] of Object.entries(baseline)) {
      if (!permitted.includes(path)) expect(US_REDESIGN_PAGES[path]).toEqual(page);
      else expect(US_REDESIGN_PAGES[path]).toEqual({ ...(page as any), html: US_REDESIGN_PAGES[path].html });
    }
    expect(Object.keys(US_REDESIGN_PAGES)).toHaveLength(Object.keys(baseline).length + 6);
    expect(readFileSync("shared/checkoutLinks.ts", "utf8")).toBe(execFileSync("git", ["show", "0429bd9:shared/checkoutLinks.ts"], { encoding: "utf8" }));
    expect(readFileSync("client/src/App.tsx", "utf8")).not.toContain('<Route path="/us/dental-care/:');
    expect(getUsRedesignPage("/us/dental-care/not-published")).toBeUndefined();
  });
});
