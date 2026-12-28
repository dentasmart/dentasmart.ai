import { describe, expect, it } from "vitest";
import { getUsRedesignPage } from "../shared/usRedesign";
import { resolveSSRContent } from "./ssrContent";
import { resolveMetaTags } from "./metaTags";
import { isTrackingRestrictedPath } from "../shared/privacyRoutes";

const path = "/us/affordable-dental-care";
const page = getUsRedesignPage(path)!;
const html = page.html;
const headline = "No dental insurance? Know your options before you pay.";
const hero = html.match(/<section class="page-intro page-intro--split">([\s\S]*?)<\/section>/)![1];

describe("uninsured-first affordable dental care", () => {
  it("has one exact owner-approved H1 and an answer-first introduction", () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`<h1>${headline}</h1>`);
    expect(hero).toMatch(/<h1>[^<]+<\/h1><p class="lede">You can get dental care without insurance\./);
    expect(hero).not.toContain("big bill after insurance");
    expect(hero).not.toContain('class="positioning"');
  });

  it("places exactly three semantic self-pay steps immediately after the introduction", () => {
    expect(hero).toMatch(/<p class="lede">[^<]+<\/p>\s*<ol class="resource-checklist" aria-label="Three steps before you pay">/);
    const steps = hero.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/)![1];
    expect(steps.match(/<li>/g)).toHaveLength(3);
    expect(steps).toContain("Ask your dentist for an itemized cash quote.");
    expect(steps).toContain("Compare the same treatment and payment options.");
    expect(steps).toContain("membership fee plus the participating office’s member treatment price");
    expect(steps).toContain("Discuss the proposed care with your treating dentist.");
    expect(steps).toContain("alternatives, timing and payment terms");
  });

  it("keeps the existing cost calculator as the primary hero action", () => {
    const actions = hero.match(/<div class="actions">([\s\S]*?)<\/div>/)![1];
    expect(actions).toMatch(/^<a class="button button--primary" href="\/us\/compare-dental-costs\/">Compare dental costs<\/a>/);
    expect(hero).not.toMatch(/<form\b|<input\b|data-(?:analytics|tracking|conversion|pixel)\b/);
  });

  it("moves existing self-pay and assistance resources ahead of the secondary insured path without duplication", () => {
    for (const heading of ["Find self-pay care options", "Start with health centers and dental-school clinics", "Check public dental benefits in your state", "Ask for a written estimate and a manageable plan", "Compare a discount membership with your cash price"]) {
      expect(html.split(`<h2>${heading}</h2>`)).toHaveLength(2);
      expect(html.indexOf(`<h2>${heading}</h2>`)).toBeLessThan(html.indexOf("Already have dental insurance?"));
    }
    expect(html).toContain("A dental bill can be hard to fit around rent, groceries and other expenses.");
    expect(html).toContain("Can the discount reduce my insurance copay?");
    expect(html).toContain("Don’t assume the office can combine them.");
    expect(html.indexOf('class="positioning"')).toBeGreaterThan(html.indexOf("Already have dental insurance?"));
    expect(html.match(/class="positioning"/g)).toHaveLength(1);
  });

  it("retains payment, eligibility and clinical boundaries without new numeric claims in the opening", () => {
    expect(hero).toContain("A discount membership is not insurance.");
    expect(hero).toContain("You pay the dentist directly; participation and fees vary.");
    expect(hero.split("<img")[0].replace(/<[^>]*>/g, "")).not.toMatch(/\$|\d|%|90,000|guaranteed savings|save your teeth|verified enrollment/i);
    expect(html).toContain("excluding Utah, Vermont and Washington");
    expect(html).toContain("no 12-month commitment");
    expect(html).toContain("member effective date");
    expect(html).toContain("reviewed and approved by licensed dentists");
    expect(html).toContain("A quote is optional and is insufficient on its own.");
    expect(html).toContain("A review cannot give a definitive diagnosis");
    expect(html).toContain("not individually dentist-reviewed");
  });

  it("retains the separate existing illustrated review process, resource links and private navigator", () => {
    expect(html.match(/class="resource-step-number"/g)).toHaveLength(3);
    for (const asset of ["treatment-review.webp", "x-ray-analysis.webp", "dr-din.webp"]) expect(html).toContain(`/us/assets/${asset}`);
    expect(html).toContain('id="patient-decision"');
    expect(html).toContain('data-resource-navigator');
    expect(html).toContain('href="https://www.hrsa.gov/get-health-care"');
    expect(html).toContain('href="https://www.nidcr.nih.gov/health-info/finding-dental-care"');
    expect(html).toContain('href="/us/compare-dental-costs/#cost-calculator"');
    expect(html).toContain('href="https://dentasmart.ai/guides/how-to-read-dental-treatment-plan/"');
    expect(html).toContain("No request is saved on this page.");
    expect(isTrackingRestrictedPath(path + "/")).toBe(true);
  });

  it("returns exactly the route-owned HTML to the server without a fallback", async () => {
    const ssr = await resolveSSRContent(path + "/");
    expect(ssr?.html).toBe(html);
  });

  it("retains canonical, metadata intent, offer attributes and source-controlled schema", async () => {
    expect(page.title).toBe("Dental Care Without Insurance | DentaSmart");
    expect(page.description).toBe("Find dental care without insurance. Compare itemized quotes, ask about health centers and dental schools, and explore DentaSmart review and membership options.");
    expect(page.canonical).toBe("https://dentasmart.ai/us/affordable-dental-care/");
    const meta = await resolveMetaTags(path + "/");
    expect(meta).toMatchObject({ title: page.title, description: page.description, canonical: page.canonical });
    expect(page.attrs["data-offer-code"]).toBe("HOLIDAYDS025");
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(graph.map((node: { "@type": string }) => node["@type"])).toEqual(["WebPage", "BreadcrumbList"]);
    expect(graph[0].url).toBe(page.canonical);
    expect(graph[0].name).toBe(page.title);
  });
});
