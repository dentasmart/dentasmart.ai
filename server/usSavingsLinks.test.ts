import { describe, expect, it } from "vitest";
import { getUsRedesignPage, US_REDESIGN_PAGES } from "../shared/usRedesign";

const target = "/us/pricing/#sample-dental-fees";
const expected = {
  "/us": 3,
  "/us/benefit-plan": 2,
  "/us/faqs": 1,
  "/us/find-a-dentist": 1,
  "/us/join": 1,
  "/us/pricing": 4,
  "/us/resources": 1,
  "/us/treatment-plan-review": 1,
};
const plainText = (html: string) => html.replace(/<[^>]*>/g, "");

describe("Benefits savings links to Pricing sample fees", () => {
  it.each(Object.entries(expected))("links every savings mention on %s", (path, count) => {
    const html = getUsRedesignPage(path)!.html;
    const mentions = plainText(html).match(/save 20%–50%/gi) ?? [];
    const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
      .filter(match => /save 20%–50%/i.test(plainText(match[2])));
    expect(mentions).toHaveLength(count);
    expect(anchors).toHaveLength(count);
    for (const anchor of anchors) {
      expect(anchor[1]).toContain(`href="${target}"`);
      expect(anchor[1]).toContain('class="text-link"');
      expect(anchor[2]).not.toContain("<a ");
    }
  });

  it("covers all 14 active mentions without unlinked savings on other pages", () => {
    let total = 0;
    for (const [path, page] of Object.entries(US_REDESIGN_PAGES)) {
      const count = (plainText(page.html).match(/save 20%–50%/gi) ?? []).length;
      expect(count).toBe(expected[path as keyof typeof expected] ?? 0);
      total += count;
    }
    expect(total).toBe(14);
  });

  it("targets the existing fee section and preserves its qualifications", () => {
    const html = getUsRedesignPage(target)!.html;
    expect(html).toContain('id="sample-dental-fees"');
    expect(html).toContain("Dental Benefits Plan · Sample fees");
    expect(html).toContain("What could you pay at the dentist?");
    expect(html).toContain("Your actual savings depend on the treatment, office and local fees");
    expect(html).toContain("This is a discount plan, not insurance");
  });
});
