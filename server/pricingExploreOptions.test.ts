import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { US_APP_ONLY_OFFERS } from "../shared/usBenefits";

const route = vi.hoisted(() => ({ search: "" }));
vi.mock("wouter", () => ({
  useSearch: () => route.search,
  useLocation: () => ["/pricing/", vi.fn()],
  Link: ({ href, children, ...props }: any) => createElement("a", { href, ...props }, children),
}));
vi.mock("@/components/Navigation", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/SEO", () => ({ default: () => null }));
vi.mock("@/components/DownloadSection", () => ({ DownloadSection: () => null }));
vi.mock("@/components/ExternalSources", () => ({ default: () => null }));
vi.mock("@/components/QuickAnswerBlock", () => ({ default: () => null }));
vi.mock("@/components/FAQSchema", () => ({ default: () => null }));
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import Pricing from "../client/src/pages/Pricing";
import { resolveSSRContent } from "./ssrContent";
const source = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

function completeCare(search: string) {
  route.search = search;
  const html = renderToStaticMarkup(createElement(Pricing));
  return html.slice(html.indexOf('id="complete-care"'));
}

describe("pricing exploration order and Complete Care selection", () => {
  it("keeps the colorful plan treatment scoped to U.S. pricing with explicit readable colors and focus", () => {
    const css = source("client/src/pages/us/us-experience.css");
    expect(css).toContain(".us-experience .us-pricing-hero .us-pricing-choice-featured { background: linear-gradient");
    expect(css).toContain(".us-experience #app-only .us-app-offers article:last-child { background: var(--us-ink)");
    expect(css).toContain(".us-experience #app-only .us-app-offers article:last-child p { color: #ffffff; }");
    expect(css).toContain(".us-experience #app-only .us-app-offer-cost .us-text-link:focus-visible");
  });
  it("places standalone choices immediately after the Benefits hero before explanatory sections", () => {
    const ui = source("client/src/pages/us/UsExperience.tsx");
    expect(ui).toContain('{isPricing && <StandalonePricing />}\n      <section className="us-answer-section');
    expect(ui.indexOf("{isPricing && <StandalonePricing />}")).toBeLessThan(ui.indexOf("<ThreeSteps content={content}"));
    expect(ui.match(/id="app-only"/g)).toHaveLength(1);
    const body = ui.slice(ui.indexOf("function PricingBody()"), ui.indexOf("function FindBody()"));
    expect(body).not.toContain('id="app-only"');
    expect(body).toContain('<NetworkPricingDetails />');
  });
  it("keeps fallback HTML in the same plan-first order without duplicate sections", async () => {
    const html = (await resolveSSRContent("/us/pricing/"))!.html;
    for (const id of ["benefit-membership", "app-only", "compare-inclusions", "network-benefits"]) {
      expect(html.match(new RegExp(`id="${id}"`, "g"))).toHaveLength(1);
    }
    expect(html.indexOf('id="benefit-membership"')).toBeLessThan(html.indexOf('id="app-only"'));
    expect(html.indexOf('id="app-only"')).toBeLessThan(html.indexOf("Your next steps"));
    expect(html.indexOf('id="app-only"')).toBeLessThan(html.indexOf('id="compare-inclusions"'));
  });
  it("gives Family its own destination while preserving the Individual and per-case links", () => {
    expect(US_APP_ONLY_OFFERS.map(o => o.href)).toEqual([
      "/download/", "/pricing/#quick-check", "/pricing/#treatment-plan-review",
      "/pricing/#complete-care", "/pricing/?plan=family#complete-care",
    ]);
  });
  it("renders Family price, capacity and purchase action on direct Family arrival", () => {
    const html = completeCare("plan=family");
    expect(html).toContain("$149.99");
    expect(html).toContain("up to 4 total members");
    expect(html).toContain("Choose Family Plan");
    expect(html).not.toContain("Choose Individual Plan");
    expect(html).toMatch(/<a[^>]*href="https:\/\/subscription\.dentasmart\.ai\/checkout\?plan=insights_family_yearly"[^>]*rel="noreferrer"[^>]*referrerPolicy="no-referrer"/);
  });
  it.each(["", "plan=individual", "plan=unknown"])("preserves Individual as the default for %s", search => {
    route.search = search;
    const html = renderToStaticMarkup(createElement(Pricing));
    expect(html).toContain("Choose Individual Plan");
    expect(html).not.toContain("Choose Family Plan");
    for (const plan of ["quick_checkup", "second_review", "insights_individual_yearly"]) {
      expect(html).toContain(`href="https://subscription.dentasmart.ai/checkout?plan=${plan}" rel="noreferrer" referrerPolicy="no-referrer"`);
    }
  });
  it("observes query changes for SPA and browser history without changing checkout mapping", () => {
    const ui = source("client/src/pages/Pricing.tsx");
    expect(ui).toContain("const search = useSearch();");
    expect(ui).toContain("}, [search]);");
    expect(ui).toContain('href={planType === "individual" ? CHECKOUT_LINKS.insights_individual_yearly : CHECKOUT_LINKS.insights_family_yearly}');
    expect(ui).toContain('beginCheckout(planType === "individual" ? "complete_care_individual" : "complete_care_family")');
    expect(ui).toContain('referrerPolicy="no-referrer"');
  });
});
