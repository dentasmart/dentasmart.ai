import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (file: string) =>
  readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const pricing = source("client/src/pages/Pricing.tsx");

describe("global app marketing without obsolete Benefits promotion", () => {
  it.each(["Home", "Pricing"])("keeps %s focused on the app without a Benefits teaser or waitlist entrypoint", (page) => {
    const pageSource = source(`client/src/pages/${page}.tsx`);

    expect(pageSource).not.toMatch(/DentaSmart Benefits|Benefits Membership|coming[ -]?soon/i);
    expect(pageSource).not.toMatch(/WaitlistPopup|isWaitlistOpen|setIsWaitlistOpen|joinBenefits/);
    expect(pageSource).toContain("Free Quick Check");
    expect(pageSource).toContain("Treatment Plan Review");
    expect(pageSource).toContain("Complete Care");
  });

  it("preserves the standalone app checkout destinations and individual/family choices", () => {
    const checkoutPlans = [
      ["full_quick_check", "quick_check"],
      ["treatment_plan_review", "second_review"],
      ["complete_care_individual", "insights_individual_yearly"],
      ["complete_care_family", "insights_family_yearly"],
    ];

    for (const [eventPlan, checkoutPlan] of checkoutPlans) {
      expect(pricing).toContain(`beginCheckout("${eventPlan}", "https://subscription.dentasmart.ai/create-saas-account?plan=${checkoutPlan}")`);
    }
    expect(pricing).toContain('setPlanType("individual")');
    expect(pricing).toContain('setPlanType("family")');
    expect(pricing).toContain('<DownloadSection />');
  });
});
