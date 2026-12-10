import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  getUsPage,
  isUsBenefitsPath,
  US_APP_ONLY_OFFERS,
  US_BENEFIT_NAME,
  US_BENEFIT_OFFERS,
  US_BENEFITS_LOGIN_URL,
  US_CORE_FAQS,
  US_DIGITAL_BENEFITS,
  US_EXCLUDED_STATES,
  US_PAGES,
  US_PLAN_DISCLOSURE,
  US_PLAN_ELIGIBILITY,
  US_PLAN_SAVINGS,
  US_PLAN_SAVINGS_QUALIFIER,
} from "../shared/usBenefits";
import { staticRoutes } from "../shared/routes";
import { formatPageTitle } from "../shared/pageTitle";
import { resolveStaticSchemaMarkup } from "../shared/schemaOwnership";
import { brand } from "../shared/facts";

const database = vi.hoisted(() => ({
  getDb: vi.fn().mockResolvedValue(null),
  listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }),
  getBlogPostBySlug: vi.fn().mockResolvedValue(null),
}));
vi.mock("./db", () => ({ getDb: database.getDb }));
vi.mock("./blogDb", () => ({
  listBlogPosts: database.listBlogPosts,
  getBlogPostBySlug: database.getBlogPostBySlug,
}));

import { getNotFoundMeta, getStaticMetaSnapshot, injectMetaTags, resolveMetaTags } from "./metaTags";
import { isKnownRouteSync, isKnownRouteWithBlogLookup } from "./knownRoutes";
import { resolveSSRContent } from "./ssrContent";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const EXPECTED_PATHS = [
  "/us",
  "/us/benefit-plan",
  "/us/pricing",
  "/us/find-a-dentist",
  "/us/how-it-works",
  "/us/faqs",
  "/us/download",
  "/us/dental-discount-plan-vs-insurance",
  "/us/affordable-dental-care",
  "/us/join",
  "/us/partners",
  "/us/partners/businesses-organizations",
  "/us/partners/brokers-consultants",
  "/us/partners/dentists-dsos",
  "/us/compare-dental-costs",
  "/us/partners/businesses-organizations/employers",
  "/us/partners/businesses-organizations/self-funded-employers",
  "/us/partners/businesses-organizations/associations",
  "/us/partners/businesses-organizations/unions",
  "/us/partners/brokers-consultants/brokers",
  "/us/partners/brokers-consultants/consultants",
  "/us/partners/dentists-dsos/dental-clinics",
  "/us/partners/dentists-dsos/dsos",
];
const TEMPLATE = '<html><head><title>__PAGE_TITLE__</title><meta name="description" content="__PAGE_DESCRIPTION__" /><meta property="og:url" content="__PAGE_CANONICAL__" /><link rel="canonical" href="__PAGE_CANONICAL__" /></head><body></body></html>';
const escaped = (value: string) => value
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

/** Match the existing prerender literal extraction without running a build or importing its side effects. */
function readPrerenderMetadata(): Record<string, { title: string; description: string; canonical?: string }> {
  const text = source("server/metaTags.ts");
  const marker = "const staticMeta: Record<string, MetaInfo> = {";
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) throw new Error("Missing literal staticMeta marker");
  const start = markerIndex + marker.length - 1;
  let depth = 0;
  for (let index = start; index < text.length; index++) {
    if (text[index] === "{") depth++;
    else if (text[index] === "}" && --depth === 0) {
      return new Function(`return (${text.slice(start, index + 1)})`)();
    }
  }
  throw new Error("Unterminated staticMeta literal");
}

describe("isolated source-controlled U.S. routes", () => {
  it("keeps the finalized twenty-three owners synchronized without a blanket U.S. route", () => {
    expect(US_PAGES.map((page) => page.path)).toEqual(EXPECTED_PATHS);
    const app = source("client/src/App.tsx");
    expect(app).toContain('const UsExperience = lazy(() => import("./pages/us/UsExperience"))');
    const clientRoutes = [...app.matchAll(/<Route path="([^"]+)" component=\{UsExperience\} \/>/g)].map((match) => match[1]);
    expect(clientRoutes).toEqual(EXPECTED_PATHS);
    for (const path of EXPECTED_PATHS) {
      expect(app.indexOf(`<Route path="${path}" component={UsExperience} />`)).toBeLessThan(app.indexOf("{/* Catch-all 404 */}"));
    }
    expect(app).not.toMatch(/<Route[^>]+path="\/us[^"\n]*[*:]/);
    const registered = staticRoutes.filter((route) => isUsBenefitsPath(route.path));
    expect(registered.map((route) => route.path)).toEqual(EXPECTED_PATHS);
    for (const route of registered) {
      expect(route.inSitemap).not.toBe(false);
      expect(route.type).toBe(route.path === "/us/dental-discount-plan-vs-insurance" ? "Comparison" : "Single Page");
      expect(route.path).not.toMatch(/[:*]/);
    }
  });

  it("suppresses only the three legacy overlays at the U.S. boundary and leaves consent intact", () => {
    const app = source("client/src/App.tsx");
    expect(app).toContain("const isUsRoute = isUsBenefitsPath(location)");
    expect(app).toContain("{!isPrivateEmailRoute && !isUsRoute && (");
    const overlayBlock = app.slice(app.indexOf("{!isPrivateEmailRoute && !isUsRoute && ("), app.indexOf("function App()"));
    for (const component of ["StickyDownloadBanner", "ExitIntentPopup", "ScrollProgressCTA"]) {
      expect(overlayBlock).toContain(`<${component} />`);
    }
    expect(overlayBlock).not.toContain("ConsentManager");
    expect(app).toContain("<ConsentManager />\n          <AppContent />");
    for (const path of ["/us", "/us/", "/us/pricing/?ref=preview", "/us/unknown"]) expect(isUsBenefitsPath(path)).toBe(true);
    for (const path of ["/", "/pricing/", "/usa", "/users", "/business", "/email/unsubscribe/token"]) expect(isUsBenefitsPath(path)).toBe(false);
  });

  it.each(EXPECTED_PATHS)("recognizes only the exact U.S. owner %s, with trailing-slash/query variants", async (path) => {
    const blogLookup = vi.fn().mockResolvedValue({ slugs: new Set(), authoritative: true });
    for (const variant of [path, `${path}/`, `${path}/?source=preview`]) {
      expect(isKnownRouteSync(variant)).toBe(true);
      expect(await isKnownRouteWithBlogLookup(variant, blogLookup)).toBe(true);
      expect(getUsPage(variant)?.path).toBe(path);
    }
    expect(blogLookup).not.toHaveBeenCalled();
  });

  it.each(["/us/nonexistent/", "/us/benefit-plan/extra", "/us/pricing-other", "/us/benefits", "/us/join/extra", "/us/join-other", "/US/pricing"])("does not turn unknown route %s into a valid page", async (path) => {
    const blogLookup = vi.fn().mockResolvedValue({ slugs: new Set(), authoritative: true });
    expect(isKnownRouteSync(path)).toBe(false);
    expect(await isKnownRouteWithBlogLookup(path, blogLookup)).toBe(false);
    expect(getUsPage(path)).toBeUndefined();
    expect(await resolveMetaTags(path)).toBeNull();
    expect(await resolveSSRContent(path)).toBeNull();
    expect(blogLookup).not.toHaveBeenCalled();
    const notFoundHtml = injectMetaTags(TEMPLATE, getNotFoundMeta());
    expect(notFoundHtml).toContain('name="robots" content="noindex, follow"');
    expect(notFoundHtml).not.toContain('rel="canonical"');
    expect(notFoundHtml).not.toContain('property="og:url"');
  });
});

describe("U.S. metadata and crawlable source contract", () => {
  it("keeps exactly twenty-three literal U.S. prerender entries with apex trailing-slash canonicals", () => {
    const literal = readPrerenderMetadata();
    expect(Object.keys(literal).filter(isUsBenefitsPath)).toEqual(EXPECTED_PATHS.map((path) => `${path}/`));
    expect(Object.keys(getStaticMetaSnapshot()).filter(isUsBenefitsPath)).toEqual(EXPECTED_PATHS);
    // The unchanged build script ignores meta.canonical and concatenates this literal key.
    expect(source("scripts/prerender.mjs")).toContain("const canonical = `${BASE_URL}${routePath}`;");
    for (const page of US_PAGES) {
      const key = `${page.path}/`;
      expect(literal[key]).toEqual({ title: page.title, description: page.description, canonical: `https://dentasmart.ai${key}` });
      expect(`https://dentasmart.ai${key}`).toBe(literal[key].canonical);
    }
  });

  it.each(US_PAGES)("mirrors initial/runtime/client metadata and shared title formatting for $path", async (page) => {
    const meta = await resolveMetaTags(`${page.path}/?source=preview#details`);
    expect(meta).toEqual({ title: page.title, description: page.description, canonical: `https://dentasmart.ai${page.path}/` });
    expect(getStaticMetaSnapshot()[page.path]).toEqual(meta);
    const html = injectMetaTags(TEMPLATE, meta!);
    expect(html).toContain(`<title>${escaped(formatPageTitle(page.title))}</title>`);
    expect(html).toContain(`href="https://dentasmart.ai${page.path}/"`);
    expect(html).toContain(`content="https://dentasmart.ai${page.path}/"`);
    expect(html).toContain(`content="${escaped(page.description)}"`);
    expect(html).not.toContain("__PAGE_");
  });

  it.each(US_PAGES)("mirrors shared heading, intro and factual disclosures for $path without generated offers", async (page) => {
    const content = await resolveSSRContent(`${page.path}/?preview=1`);
    expect(content?.html).toContain(`<h1>${escaped(page.heading)}</h1>`);
    expect(content?.html.match(/<h1\b/g)).toHaveLength(1);
    expect(content?.html).toContain(escaped(page.intro));
    expect(content?.html).toContain('href="/us/faqs/"');
    if (page.path === "/us/join") expect(content?.html).toContain(US_PLAN_ELIGIBILITY);
    if (page.path === "/us/faqs") {
      expect(content?.html).toContain("Vermont, Utah and Washington");
      expect(content?.html).toContain("discount plan, not insurance");
    }
    expect(content?.html).not.toMatch(/staging(?:[- ]preview)?|checkout is not connected|payment.{0,30}(?:blocked|disabled)|Check my ZIP|data-us-payment-state/i);
    expect(content?.html).not.toMatch(/<form\b|<input\b|create-saas-account|application\/ld\+json|priceCurrency|InStock|dentists found|you qualify|enroll now|buy now/i);
    const schemas = resolveStaticSchemaMarkup(page.path, {
      title: page.title,
      description: page.description,
      canonical: `https://dentasmart.ai${page.path}/`,
    });
    expect(schemas.some((schema) => schema["@type"] === "WebPage")).toBe(true);
    expect(JSON.stringify(schemas)).not.toMatch(/"@type":"(?:Offer|Product|SoftwareApplication|HowTo)"|"offers"|"priceCurrency"|"availability"/);
  });

  it("uses every approved FAQ on the U.S. FAQ owner", async () => {
    const html = (await resolveSSRContent("/us/faqs/"))!.html;
    for (const faq of US_CORE_FAQS) {
      expect(html).toContain(escaped(faq.question));
      expect(html).toContain(escaped(faq.answer));
    }
  });

  it("pairs the approved savings range with its immediate variability and direct-payment qualifier", async () => {
    const html = (await resolveSSRContent("/us/benefit-plan/"))!.html;
    expect(html).toContain(`${US_PLAN_SAVINGS} ${US_PLAN_SAVINGS_QUALIFIER}`);
    for (const benefit of US_DIGITAL_BENEFITS) expect(html).toContain(escaped(benefit));
  });

  it("never queries DB or blog services for known or unknown U.S. content", async () => {
    vi.clearAllMocks();
    for (const path of [...EXPECTED_PATHS, "/us/not-real/"]) {
      await resolveMetaTags(path);
      await resolveSSRContent(path);
      await isKnownRouteWithBlogLookup(path);
    }
    expect(database.getDb).not.toHaveBeenCalled();
    expect(database.listBlogPosts).not.toHaveBeenCalled();
    expect(database.getBlogPostBySlug).not.toHaveBeenCalled();
  });
});

describe("web-first U.S. plan choice and shared-login navigation", () => {
  it("owns the exact approved Join metadata without changing a global page", async () => {
    const page = getUsPage("/us/join")!;
    expect(await resolveMetaTags("/us/join/?preview=1#review")).toEqual({
      title: page.title,
      description: page.description,
      canonical: "https://dentasmart.ai/us/join/",
    });
    expect(page.title).toContain(US_BENEFIT_NAME);
    expect(page.description).not.toMatch(/staging|not connected|disabled/i);
  });

  it("renders plan choices and continues to the existing shared login without claiming purchase success", async () => {
    const html = (await resolveSSRContent("/us/join/"))?.html;
    expect(html).toBeDefined();
    expect(html).toContain(`<a href="/us/pricing/">Explore Dental Benefits Plan</a>`);
    expect(html).not.toContain(US_BENEFITS_LOGIN_URL);
    expect(html).toContain("Individual or Family, then Monthly or Yearly");
    expect(html).toContain("membership agreement, billing and cancellation terms before purchase");
    expect(html).not.toMatch(/<form\b|<input\b|<button\b[^>]*disabled|data-us-payment-state|create-saas-account|apps\.apple\.com|play\.google\.com|payment.success|membership.activated|purchase (?:complete|verified)/i);
    expect(html).toContain(US_PLAN_DISCLOSURE);
    expect(html).toContain(US_PLAN_ELIGIBILITY);
  });

  it("keeps Benefit pricing acquisition web-first instead of diverting to an app store", async () => {
    for (const path of ["/us/benefit-plan/", "/us/pricing/"]) {
      const html = (await resolveSSRContent(path))!.html;
      if (path !== "/us/pricing/") expect(html).toContain(`<a href="/us/pricing/">Explore Dental Benefits Plan</a>`);
      if (path === "/us/pricing/") expect(html).toContain(`<a href="${escaped(US_BENEFITS_LOGIN_URL)}">Buy Benefits Plan</a>`);
      else expect(html).not.toContain(US_BENEFITS_LOGIN_URL);
      expect(html).not.toMatch(/apps\.apple\.com|play\.google\.com|create-saas-account/);
      expect(html).not.toMatch(/staging|checkout is not connected|data-us-payment-state/i);
    }
  });

  it("uses exactly three ordered process steps in the Join source content", async () => {
    const html = (await resolveSSRContent("/us/join/"))!.html;
    const processLists = [...html.matchAll(/<ol\b[^>]*>([\s\S]*?)<\/ol>/g)];
    expect(processLists).toHaveLength(1);
    for (const list of processLists) expect(list[1].match(/<li\b/g)).toHaveLength(3);
  });

  it.each(EXPECTED_PATHS)("keeps the core website brand in U.S. initial content for %s", async (path) => {
    const html = (await resolveSSRContent(path))?.html;
    expect(html).toContain(brand.productName);
    if (path.replace(/\/+$/, "") === "/us") {
      expect(html).toContain("<p>DentaSmart · Dental Benefits Plan</p>");
      expect(html).not.toContain("DentaSmart · United States");
    } else {
      expect(html).toContain(brand.tagline);
    }
  });
});

describe("U.S. price, family and geography boundaries", () => {
  it("retains the exact Benefit Plan name and four approved payment variants", () => {
    expect(US_BENEFIT_NAME).toBe("DentaSmart Benefits Plan");
    expect(US_BENEFIT_OFFERS.map(({ id, price, cadence }) => ({ id, price, cadence }))).toEqual([
      { id: "individual-monthly", price: "$15", cadence: "/month" },
      { id: "individual-annual", price: "$150", cadence: "/year" },
      { id: "family-monthly", price: "$30", cadence: "/month" },
      { id: "family-annual", price: "$300", cadence: "/year" },
    ]);
    for (const offer of US_BENEFIT_OFFERS.filter((offer) => offer.cadence === "/month")) {
      expect(offer.commitment).toBe("Annual plan: 12 monthly payments");
      expect(offer.total).toBe(`$${Number(offer.price.slice(1)) * 12} over 12 months`);
    }
    for (const offer of US_BENEFIT_OFFERS.filter((offer) => offer.label === "Family")) {
      expect(offer.members).toBe("Up to four total people, including the account holder");
    }
    expect(JSON.stringify(US_BENEFIT_OFFERS)).not.toMatch(/19\.99|12\.50|\$25|free trial|cancel.anytime|USD|InStock/i);
  });

  it("keeps full price commitments together and links availability once per pricing section", async () => {
    for (const path of ["/us/benefit-plan/", "/us/pricing/", "/us/join/"]) {
      const html = (await resolveSSRContent(path))!.html;
      for (const offer of US_BENEFIT_OFFERS) {
        const heading = `<h3>${offer.label}: ${offer.price}${offer.cadence}</h3>`;
        expect(html).toContain(heading);
        const section = html.slice(html.indexOf(heading)).split("</section>")[0];
        expect(section).toContain(offer.commitment);
        expect(section).toContain(offer.total);
        expect(section).toContain(offer.members);
        expect(section).not.toContain(US_PLAN_ELIGIBILITY);
      }
      expect(html).toContain(`${US_PLAN_DISCLOSURE}. Treatment is paid separately.`);
      expect(html).toContain('<a href="/us/faqs/">Read availability and membership FAQs</a>');
    }
  });

  it("keeps app-only names/prices/working destinations separate from discounted-provider membership", async () => {
    expect(US_APP_ONLY_OFFERS.map(({ name, price, href }) => ({ name, price, href }))).toEqual([
      { name: "Free Quick Check", price: "$0", href: "/download/" },
      { name: "Full Quick Check", price: "$19.99", href: "/pricing/#quick-check" },
      { name: "Treatment Plan Review", price: "$29.99", href: "/pricing/#treatment-plan-review" },
      { name: "Complete Care Individual", price: "$74.99", href: "/pricing/#complete-care" },
      { name: "Complete Care Family", price: "$149.99", href: "/pricing/?plan=family#complete-care" },
    ]);
    const html = (await resolveSSRContent("/us/pricing/"))!.html;
    expect(html).toContain("Standalone Personal AI Dentist, available globally.");
    for (const offer of US_APP_ONLY_OFFERS) {
      expect(html).toContain(`${offer.name}: ${offer.price}`);
      expect(html).toContain(`href="${offer.href}"`);
    }
    for (const offer of US_APP_ONLY_OFFERS.filter((offer) => offer.name.startsWith("Complete Care"))) {
      expect(offer.detail).toContain("No discounted-provider network");
    }
    expect(US_CORE_FAQS.find((faq) => faq.question === "How many people are included in Family?")?.answer).toContain("Complete Care Family add-on does not apply");
  });

  it("retains the source-document state exclusions in the relevant eligibility FAQ without offering a ZIP check", async () => {
    expect([...US_EXCLUDED_STATES].sort()).toEqual(["UT", "VT", "WA"]);
    const html = (await resolveSSRContent("/us/faqs/"))!.html;
    expect(html).toContain("Vermont, Utah and Washington");
    expect(html).not.toMatch(/Check my ZIP|<input\b|<form\b|you qualify|eligibility verified/i);
  });

  it("retains representative unprefixed metadata, route owners and app-only pricing content", async () => {
    for (const path of ["/", "/pricing", "/download", "/compare/dentasmart-vs-dental-insurance", "/privacy-policy", "/terms-of-service"]) {
      expect(isKnownRouteSync(path)).toBe(true);
      expect(await resolveMetaTags(path)).not.toBeNull();
      expect((await resolveSSRContent(path))?.html).not.toContain("Staging preview");
    }
    const pricing = (await resolveSSRContent("/pricing/"))!.html;
    for (const price of ["$19.99", "$29.99", "$74.99", "$149.99"]) expect(pricing).toContain(price);
    expect(pricing).not.toContain(US_BENEFIT_NAME);
  });
});

describe("assembled U.S. client acceptance contracts", () => {
  it("mirrors route-specific metadata after client navigation", () => {
    const page = source("client/src/pages/us/UsExperience.tsx");
    expect(page).toContain('import SEO from "@/components/SEO"');
    expect(page).toContain('<SEO title={page.title} description={page.description} canonical={`https://dentasmart.ai${page.path}/`} textMetadataOwner="us" />');
  });

  it("removes only unmanaged text-metadata duplicates inside the U.S. route component", () => {
    const page = source("client/src/pages/us/UsExperience.tsx");
    expect(page).toContain("useLayoutEffect(() => {");
    expect(page).toContain("if (!page) return;");
    for (const selector of ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]', 'meta[name="twitter:title"]', 'meta[name="twitter:description"]']) {
      expect(page).toContain(selector);
    }
    expect(page).toContain('if (element.getAttribute("data-dentasmart-text-owner") !== "us") element.remove();');
    expect(page).toContain("}, [page?.path]);");
    expect(source("client/src/components/SEO.tsx")).not.toContain("unmanaged SSR duplicates");
    const seo = source("client/src/components/SEO.tsx");
    expect(seo).toContain('textMetadataOwner?: "us"');
    expect(seo.match(/data-dentasmart-text-owner=\{textMetadataOwner\}/g)).toHaveLength(5);
  });

  it("keeps the explicit region choice independent of router context and eligibility", () => {
    const selector = source("client/src/components/us/RegionSelector.tsx");
    expect(selector).not.toContain("useLocation");
    expect(selector).toContain("onChange=");
    expect(selector).not.toMatch(/localStorage|sessionStorage|document\.cookie|fetch\(|geolocation/);
    expect(source("client/src/components/Footer.tsx")).toContain('data-region-selector="global-footer"');
  });

  it("covers requested provider, travel, treatment and cancellation topics without unverified promises", () => {
    expect(US_CORE_FAQS.length).toBe(23);
    for (const fragment of ["paperwork", "nearby", "change dentists", "specialist", "outside-network", "network membership start", "virtual card", "already underway", "orthodontic", "family relationships", "traveling", "cancel", "renew"]) {
      expect(US_CORE_FAQS.some((faq) => faq.question.toLowerCase().includes(fragment))).toBe(true);
    }
    const cancellation = US_CORE_FAQS.find((faq) => faq.question === "How do I cancel, and can I get a refund?")!.answer;
    expect(cancellation).toContain("whichever is later");
    expect(cancellation).toContain("applicable processing fee");
    expect(cancellation).toContain("Florida/Oklahoma");
    expect(cancellation).toContain("exact request method");
    expect(source("client/src/pages/us/UsExperience.tsx")).not.toContain('“Does this specific dentist currently participate in the Nationwide');
  });
});
