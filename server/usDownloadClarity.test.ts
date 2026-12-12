import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { US_PAGE_CONTENT, US_DOWNLOAD_DETAILS } from "../shared/usPageContent";
import { getUsPage, US_PAGES } from "../shared/usBenefits";
import { app } from "../shared/facts";
vi.mock("./blogDb", () => ({ listBlogPosts: vi.fn().mockResolvedValue({ posts: [], total: 0 }) }));
import { resolveSSRContent } from "./ssrContent";
const source = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const ui = source("client/src/pages/us/UsExperience.tsx");
const c = US_PAGE_CONTENT["/us/download"];

describe("U.S. Download clarity and process visuals", () => {
  it("names the insurance versus Benefits Plan decision while making free download unconditional", () => {
    expect(c.intro).toContain("Choosing dental insurance or a Benefits Plan can be confusing.");
    expect(c.intro).toContain("iOS or Android, with no Benefits Plan required");
    expect(c.intro).not.toContain("Choosing an app or a membership");
    expect(getUsPage("/us/download/")!.intro).toBe(c.intro);
    expect(getUsPage("/us/download/")!.description).toContain("Start Free Quick Check without a Benefits Plan");
    expect(c.primaryHref).toBe("#app-stores");
  });
  it("gives exactly three download-first actions without a required purchase", () => {
    expect(c.steps.map(s => s.title)).toEqual(["Download DentaSmart", "Add a mouth photo or X-ray", "Read your reviewed report"]);
    expect(c.steps[0].text).toContain("Create your account or sign in");
    expect(c.steps[1].text).toContain("at least one valid mouth photo or supported dental X-ray");
    expect(c.steps[2].text).toContain("reviews and approves the report before delivery");
    expect(c.steps.some(s => /choose your plan|before joining/i.test(s.text))).toBe(false);
  });
  it("preserves free limits, licensed-dentist approval and the distinct AI chat", () => {
    expect(US_DOWNLOAD_DETAILS.freeIntro).toContain("free and unlimited");
    expect(US_DOWNLOAD_DETAILS.freeLimits).toContain("25% of eligible finding data");
    expect(US_DOWNLOAD_DETAILS.freeLimits).toContain("10 Dr. Din messages once per account, not each month");
    expect(c.answer).toContain("Every AI-generated report is reviewed and approved by licensed dentists before delivery");
    expect(c.faqs[2].answer).toContain("not individually dentist-reviewed");
    expect(c.faqs).toHaveLength(5);
    expect(c.payoff).toContain("compare future reports over time");
  });
  it("leads from free access to Benefits Plan without changing direct treatment payment", () => {
    expect(US_DOWNLOAD_DETAILS.membershipIntro).toContain("discount membership, not insurance");
    expect(US_DOWNLOAD_DETAILS.membershipPayment).toContain("does not pay claims or reimburse bills");
    const body = ui.slice(ui.indexOf("function DownloadBody"), ui.indexOf("const comparisonRows"));
    expect(body).toContain('href="/us/pricing/"');
    expect(body).toContain('href="/us/dental-discount-plan-vs-insurance/"');
    expect(body).not.toContain("<PlanCta");
    expect(body).toContain("Downloading the app does not enroll you");
    expect(body).not.toContain("/us/pricing/#app-only");
    expect(body).not.toContain("href={US_GLOBAL_APP_HREF}");
    expect(body).toContain("{d.freeNext}");
    expect(ui).toContain('href={isDownload ? "/us/pricing/" : content.primaryHref}');
    expect(US_DOWNLOAD_DETAILS.freeNext).toContain("unlimited digital assessments and Dr. Din");
    expect(c.payoff).toContain("Nationwide Discounted Dental Network with 90,000+ dentists");
  });
  it("uses approved complete screenshots within steps without duplicate member-card context", () => {
    expect(ui).toContain('screenKey={index === 1 ? "quick" : "report"}');
    expect(ui).toContain("<DownloadStepVisual index={index} />");
    expect(ui).toContain("iOS · Android");
    expect(ui).toContain("{!isDownload && <ContextScreens path={page.path} />}");
    expect(ui).toContain("not six required photos");
    expect(ui).toContain("not a patient’s results");
    expect(ui).toContain("StepSymbol icon={stepIcon(step.title)}");
    expect(ui).toContain("StepSymbol icon={[ClipboardList, CreditCard, CreditCard][index]}");
    const css = source("client/src/pages/us/us-experience.css");
    expect(css).toContain(".us-step-preview img");
    expect(css).toContain("object-fit: contain");
  });
  it("retains three steps on all U.S. pages and the existing urgent-care boundary", () => {
    for (const p of US_PAGES) expect(US_PAGE_CONTENT[p.path].steps).toHaveLength(3);
    expect(ui).toContain("Don’t wait on an app for urgent symptoms");
    expect(ui).toContain("do not replace an in-person dental examination");
  });
  it("initial HTML has the same Download facts and both verified store links", async () => {
    const html = (await resolveSSRContent("/us/download/"))!.html;
    for (const value of [c.intro, c.answer, c.payoff, ...Object.values(US_DOWNLOAD_DETAILS)]) expect(html).toContain(value);
    expect(html).toContain(app.iosUrl);
    expect(html).toContain(app.androidUrl);
    expect(html).toContain('id="app-stores"');
    expect(html).toContain('href="/us/pricing/">Explore Dental Benefits Plan');
    expect(html).not.toContain('href="/pricing/#treatment-plan-review"');
    expect(html).toContain('aria-label="Start Free Quick Check in three steps"');
    expect(html).not.toMatch(/Choosing an app or a membership|<form|<input/);
  });
});
