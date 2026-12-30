import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { getUsRedesignPage } from "../shared/usRedesign";
import { CALCULATOR_CHECKLIST, RESOURCE_CONSENT } from "../shared/calculatorOptIn";
import drafts from "../client/src/components/resourceEmailDrafts.json";

const resources = getUsRedesignPage("/us/resources")!.html;
describe("U.S. resource funnel", () => {
  it("offers three first-party downloads without an email gate", () => {
    for (const name of ["DentaSmart_Compare_Two_Dental_Quotes.pdf", "DentaSmart_Dental_Estimate_Questions.pdf", "DentaSmart_Dental_Plan_Comparison_Checklist.pdf"]) {
      expect(resources).toContain(`href="/downloads/${name}"`);
      expect(existsSync(`client/public/downloads/${name}`)).toBe(true);
      expect(readFileSync(`client/public/downloads/${name}`).subarray(0, 5).toString()).toBe("%PDF-");
    }
    expect(resources).toContain("No email signup is needed");
    expect(resources.indexOf('id="free-tools"')).toBeLessThan(resources.indexOf("data-resource-opt-in"));
  });
  it("preserves all five approved estimate questions verbatim", () => {
    for (const question of CALCULATOR_CHECKLIST) expect(resources).toContain(question);
  });
  it("uses current existing article URLs, not a second CMS or duplicate articles", () => {
    for (const url of ["/guides/how-to-read-dental-treatment-plan/", "/guides/dental-insurance-annual-maximum/", "/oral-health-hub/root-canal-no-pain-do-i-need-it/", "/oral-health-hub/dental-bridge-vs-implant/"]) expect(resources).toContain(`href="${url}"`);
    expect(resources).toContain('id="us-articles"');
  });
  it("requires separate explicit consent and keeps delivery honestly disabled", () => {
    expect(resources).toContain(RESOURCE_CONSENT);
    expect(resources).toContain('type="checkbox" required data-resource-consent');
    expect(resources).not.toContain('checked data-resource-consent');
    expect(resources).toContain('method="dialog"');
    expect(resources).toContain('type="submit" disabled');
    expect(resources).toContain("Email confirmation and delivery are not connected");
    expect(resources).not.toContain("zc.vg");
    expect(resources).not.toContain("<iframe");
  });
  it.each(["/us/resources", "/us/affordable-dental-care", "/us/treatment-plan-review", "/us/dental-discount-plan-vs-insurance", "/us/pricing", "/us/download"])("adds a page-matched next step without changing canonical on %s", route => {
    const page = getUsRedesignPage(route)!;
    expect(page.html).toContain("resource-funnel");
    expect(page.html.match(/<h1\b/g)).toHaveLength(1);
    expect(page.canonical).toBe(`https://dentasmart.ai${route}/`);
    if (route !== "/us/resources") expect(page.html).not.toContain("data-resource-opt-in");
  });
  it("gives conditional purchase help rather than detecting or asserting payment", () => {
    const page = getUsRedesignPage("/us/download")!.html;
    expect(page).toContain("This page does not check your payment or membership status.");
    expect(page).toContain("contact support before buying again");
    expect(page).toContain("iOS or Android");
    expect(page).toContain("discount plan, not insurance");
  });
  it("keeps twelve resource-matched drafts in the admin with no send controls", () => {
    expect(drafts).toHaveLength(3);
    for (const sequence of drafts) {
      expect(sequence.emails).toHaveLength(4);
      for (const email of sequence.emails) {
        expect(email.subject).toBeTruthy();
        expect(email.gate).toBeTruthy();
        expect(email.body).not.toMatch(/Internal PEACE|MiniMax|Production notes/);
      }
    }
    const admin = readFileSync("client/src/components/ResourceEmailDrafts.tsx", "utf8");
    expect(admin).toContain("No sender, schedule, campaign or automatic enrollment");
    expect(admin).not.toMatch(/fetch\(|\.mutate\(|<button/);
    expect(resources).not.toContain(drafts[0].emails[0].subject);
  });
});
