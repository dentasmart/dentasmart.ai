import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { describe, expect, it } from "vitest";
import UsCostComparison from "../client/src/pages/us/UsCostComparison";
import {
  calculateUsCostComparison,
  validateUsCostComparison,
  US_COST_COMPARISON_LIMITS,
  type UsCostComparisonInput,
  type UsCostComparisonResult,
} from "../shared/usCostComparison";

const household = (overrides: Partial<UsCostComparisonInput> = {}): UsCostComparisonInput => ({
  mode: "household",
  membershipSize: "individual",
  membershipBilling: "annual",
  geography: "eligible-US-excludingVTUTWA",
  sameCareAndParticipatingQuote: true,
  annualInsurancePremium: "600",
  insurancePatientTreatment: "250",
  participatingTreatmentQuote: "400",
  individualMemberships: "",
  familyMemberships: "",
  employerPremiumContributionPercent: "",
  employerMembershipContributionPercent: "",
  ...overrides,
});
const organization = (overrides: Partial<UsCostComparisonInput> = {}): UsCostComparisonInput => household({
  mode: "organization",
  membershipSize: "",
  individualMemberships: "2",
  familyMemberships: "3",
  annualInsurancePremium: "12000",
  insurancePatientTreatment: "1200",
  participatingTreatmentQuote: "1500",
  employerPremiumContributionPercent: "75",
  employerMembershipContributionPercent: "50",
  ...overrides,
});
function result(input: UsCostComparisonInput): UsCostComparisonResult {
  const outcome = calculateUsCostComparison(input);
  expect(outcome.ok).toBe(true);
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.errors));
  return outcome.result;
}
function invalid(input: UsCostComparisonInput, field: keyof UsCostComparisonInput) {
  const validation = validateUsCostComparison(input);
  expect(validation.ok).toBe(false);
  if (validation.ok) throw new Error("Expected invalid input");
  expect(validation.errors[field]).toBeTruthy();
  expect(calculateUsCostComparison(input)).toEqual(validation);
  expect(calculateUsCostComparison(input)).not.toHaveProperty("result");
}
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("local one-year entered-input cost comparison", () => {
  it("adds full annual insurance premium and entered treatment to one annual Individual membership", () => {
    const value = result(household());
    expect(value.insurance.annualFixedCents).toBe(60_000);
    expect(value.insurance.memberTreatmentCents).toBe(25_000);
    expect(value.insurance.combinedCents).toBe(85_000);
    expect(value.membership.annualFixedCents).toBe(15_000);
    expect(value.membership.combinedCents).toBe(55_000);
    expect(value).not.toHaveProperty("winner");
    expect(value).not.toHaveProperty("savings");
  });

  it("annualizes all 12 Individual monthly installments to $180", () => {
    expect(result(household({ membershipBilling: "monthly" })).membership.annualFixedCents).toBe(18_000);
  });

  it("uses exactly one annual Family membership at $300 without demographic factors", () => {
    const value = result(household({ membershipSize: "family" }));
    expect(value.familyMemberships).toBe(1);
    expect(value.individualMemberships).toBe(0);
    expect(value.membership.annualFixedCents).toBe(30_000);
  });

  it("annualizes one Family monthly membership to $360", () => {
    expect(result(household({ membershipSize: "family", membershipBilling: "monthly" })).membership.annualFixedCents).toBe(36_000);
  });

  it("uses entered annual organization membership counts and separate employer contributions", () => {
    const value = result(organization());
    expect(value.individualMemberships).toBe(2);
    expect(value.familyMemberships).toBe(3);
    expect(value.membership).toEqual({ annualFixedCents: 120_000, memberTreatmentCents: 150_000, employerCents: 60_000, memberCents: 210_000, combinedCents: 270_000 });
    expect(value.insurance).toEqual({ annualFixedCents: 1_200_000, memberTreatmentCents: 120_000, employerCents: 900_000, memberCents: 420_000, combinedCents: 1_320_000 });
  });

  it("annualizes monthly organization membership counts without per-person premium multiplication", () => {
    const value = result(organization({ membershipBilling: "monthly" }));
    expect(value.membership.annualFixedCents).toBe(144_000);
    expect(value.insurance.annualFixedCents).toBe(1_200_000);
  });

  it("rounds dollar amounts exactly once to cents including decimal half-cent cases", () => {
    const value = result(household({ annualInsurancePremium: "1.005", insurancePatientTreatment: 10.075, participatingTreatmentQuote: "0.0049" }));
    expect(value.insurance.annualFixedCents).toBe(101);
    expect(value.insurance.memberTreatmentCents).toBe(1008);
    expect(value.insurance.combinedCents).toBe(1109);
    expect(value.membership.memberTreatmentCents).toBe(0);
    expect(result(household({ participatingTreatmentQuote: ".005" })).membership.memberTreatmentCents).toBe(1);
    expect(result(household({ annualInsurancePremium: "0.1", insurancePatientTreatment: "0.2" })).insurance.combinedCents).toBe(30);
  });

  it("accepts explicit numeric or string zero without treating a blank as zero", () => {
    const value = result(household({ annualInsurancePremium: 0, insurancePatientTreatment: "0", participatingTreatmentQuote: "0.00" }));
    expect(value.insurance.combinedCents).toBe(0);
    expect(value.membership.combinedCents).toBe(15_000);
  });

  it("rejects every blank or whitespace-only cost instead of assigning zero", () => {
    for (const field of ["annualInsurancePremium", "insurancePatientTreatment", "participatingTreatmentQuote"] as const) {
      for (const blank of ["", "  "]) invalid(household({ [field]: blank }), field);
    }
  });

  it("rejects negative, NaN, Infinity and nondecimal monetary input without clamping", () => {
    for (const field of ["annualInsurancePremium", "insurancePatientTreatment", "participatingTreatmentQuote"] as const) {
      for (const bad of [-1, "-0.01", Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, "NaN", "Infinity", "1e3", "0x10", "$1", "1,000", "12care", "1 2", "+1", "."]) invalid(household({ [field]: bad }), field);
    }
  });

  it("enforces the documented monetary bound before rounding", () => {
    const max = US_COST_COMPARISON_LIMITS.maxAmountDollars;
    expect(result(household({ annualInsurancePremium: max })).insurance.annualFixedCents).toBe(max * 100);
    for (const bad of [max + 1, "100000000.0001", "9".repeat(33)]) invalid(household({ annualInsurancePremium: bad }), "annualInsurancePremium");
  });

  it("blocks unknown, excluded-state, non-U.S. and forged geography declarations", () => {
    for (const geography of ["unknown", "excludedstate", "nonUS", "", "verified"] as UsCostComparisonInput["geography"][]) {
      invalid(household({ geography }), "geography");
      invalid(organization({ geography }), "geography");
    }
    expect(validateUsCostComparison(household()).ok).toBe(true);
  });

  it("requires explicit same-people, same-care and participating-quote confirmation", () => {
    invalid(household({ sameCareAndParticipatingQuote: false }), "sameCareAndParticipatingQuote");
    invalid(organization({ sameCareAndParticipatingQuote: false }), "sameCareAndParticipatingQuote");
    invalid(household({ sameCareAndParticipatingQuote: "true" as unknown as boolean }), "sameCareAndParticipatingQuote");
  });

  it("requires valid mode, billing and the household membership selection", () => {
    invalid(household({ mode: "" }), "mode");
    invalid(household({ membershipBilling: "" }), "membershipBilling");
    invalid(household({ membershipSize: "" }), "membershipSize");
    invalid(household({ membershipBilling: "weekly" as UsCostComparisonInput["membershipBilling"] }), "membershipBilling");
  });

  it("accepts zero in either organization count but requires at least one membership", () => {
    expect(result(organization({ individualMemberships: "0", familyMemberships: "1" })).membership.annualFixedCents).toBe(30_000);
    expect(result(organization({ individualMemberships: "1", familyMemberships: 0 })).membership.annualFixedCents).toBe(15_000);
    invalid(organization({ individualMemberships: 0, familyMemberships: "0" }), "individualMemberships");
  });

  it("rejects blank, fractional, negative, nonfinite or excessive organization counts", () => {
    for (const field of ["individualMemberships", "familyMemberships"] as const) {
      for (const bad of ["", " ", "1.2", -1, NaN, Infinity, "1e2", "100001", "9".repeat(33)]) invalid(organization({ [field]: bad }), field);
      expect(result(organization({ [field]: US_COST_COMPARISON_LIMITS.maxMembershipsPerType }))[field]).toBe(100_000);
    }
  });

  it("rejects blank, negative, nonfinite, over-100 or overprecision contributions separately", () => {
    for (const field of ["employerPremiumContributionPercent", "employerMembershipContributionPercent"] as const) {
      for (const bad of ["", " ", -0.01, NaN, Infinity, "100.001", "101", "1.001", "1e1", "50%", "0.000001"]) invalid(organization({ [field]: bad }), field);
    }
  });

  it("handles 0% and 100% employer shares while treatment always remains member-paid", () => {
    for (const percent of [0, 100]) {
      const value = result(organization({ employerPremiumContributionPercent: percent, employerMembershipContributionPercent: percent }));
      for (const route of [value.insurance, value.membership]) {
        expect(route.employerCents).toBe(percent === 0 ? 0 : route.annualFixedCents);
        expect(route.memberCents).toBe((percent === 0 ? route.annualFixedCents : 0) + route.memberTreatmentCents);
        expect(route.employerCents + route.memberCents).toBe(route.combinedCents);
      }
    }
  });

  it("rounds contribution cents and conserves employer plus member versus combined subtotals", () => {
    const value = result(organization({ annualInsurancePremium: "0.01", employerPremiumContributionPercent: "50", employerMembershipContributionPercent: "33.33" }));
    expect(value.insurance.employerCents).toBe(1);
    expect(value.insurance.memberCents).toBe(120_000);
    expect(value.membership.employerCents).toBe(39_996);
    for (const premium of ["0", "12.34", "33.33", "99.99", "100"]) {
      for (const membership of ["0", "50.01", "100"]) {
        const candidate = result(organization({ employerPremiumContributionPercent: premium, employerMembershipContributionPercent: membership }));
        for (const route of [candidate.insurance, candidate.membership]) {
          expect(route.employerCents + route.memberCents).toBe(route.combinedCents);
          expect(route.combinedCents).toBe(route.annualFixedCents + route.memberTreatmentCents);
          expect(Number.isSafeInteger(route.memberCents)).toBe(true);
        }
        expect(candidate.insurance.combinedCents).toBe(1_320_000);
        expect(candidate.membership.combinedCents).toBe(270_000);
      }
    }
  });

  it("ignores inactive-mode fields and keeps household full-premium combined costs", () => {
    const value = result(household({ individualMemberships: "bad", familyMemberships: NaN, employerPremiumContributionPercent: "100", employerMembershipContributionPercent: "100" }));
    expect(value.insurance.employerCents).toBe(0);
    expect(value.insurance.memberCents).toBe(85_000);
    expect(value.insurance.combinedCents).toBe(85_000);
    expect(result(organization({ membershipSize: "" })).membership.annualFixedCents).toBe(120_000);
  });

  it("keeps bounded maximum group arithmetic in safe integer cents", () => {
    const value = result(organization({ membershipBilling: "monthly", individualMemberships: 100_000, familyMemberships: 100_000, annualInsurancePremium: 100_000_000, insurancePatientTreatment: 100_000_000, participatingTreatmentQuote: 100_000_000, employerPremiumContributionPercent: "99.99", employerMembershipContributionPercent: "33.33" }));
    expect(value.membership.annualFixedCents).toBe(5_400_000_000);
    for (const route of [value.insurance, value.membership]) {
      expect(route.employerCents + route.memberCents).toBe(route.combinedCents);
      for (const cents of Object.values(route)) expect(Number.isSafeInteger(cents)).toBe(true);
    }
  });

  it("initially renders blank labelled controls and no fabricated or automatic result", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/us/compare-dental-costs/" }, createElement(UsCostComparison)));
    expect(html).toContain('id="cost-calculator" class="us-section us-wrap"');
    expect(html).toContain('aria-live="polite" aria-atomic="true"');
    expect(html).toContain('type="button"');
    expect(html).not.toMatch(/<form\b|type="submit"|\bchecked=""/);
    expect(html.match(/type="number"/g)).toHaveLength(3);
    const numericInputs = html.match(/<input\b[^>]*type="number"[^>]*>/g) ?? [];
    for (const input of numericInputs) expect(input).toContain('value=""');
    expect(html).not.toContain('id="us-calc-results-title"');
    expect(html).toContain('href="/us/join/"');
    expect(html).toContain('href="/us/partners/"');
  });

  it("uses the validated calculation API and clears stale feedback on every input edit", () => {
    const ui = source("client/src/pages/us/UsCostComparison.tsx");
    expect(ui).toContain("setOutcome(calculateUsCostComparison(input))");
    expect(ui).toMatch(/function update[\s\S]*?setInput\([\s\S]*?setOutcome\(null\)/);
    const handlers = [...ui.matchAll(/onChange=\{([^\n]*?)\}/g)];
    expect(handlers.length).toBeGreaterThan(5);
    for (const handler of handlers) expect(handler[1]).toContain("update(");
    for (const method of ["deductible", "copays", "coinsurance", "waiting periods", "benefit limits", "exclusions", "network rules", "does not independently verify", "Self-funded or mixed groups", "Employer care allowances", "not a live", "full yearly premium", "not insurance"]) expect(ui).toContain(method);
  });

  it("has no persistence, transmission, tracking, clinical fields or winner model", () => {
    const ui = source("client/src/pages/us/UsCostComparison.tsx");
    const model = source("shared/usCostComparison.ts");
    for (const text of [ui, model]) expect(text).not.toMatch(/localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest|navigator\.|URLSearchParams|sendBeacon|trackEvent|useMutation|useQuery|<form\b|type="(?:file|submit)"|onSubmit|dangerouslySetInnerHTML/);
    expect(model).not.toMatch(/winner|savings|claimsEstimate|careReduction|inflation|carrier|procedureCode/i);
    const ids = [...ui.matchAll(/numberField\("([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual(["individualMemberships", "familyMemberships", "annualInsurancePremium", "insurancePatientTreatment", "participatingTreatmentQuote", "employerPremiumContributionPercent", "employerMembershipContributionPercent"]);
  });
});
