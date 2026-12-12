import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { describe, expect, it, vi } from "vitest";
import UsCostComparison from "../client/src/pages/us/UsCostComparison";
import { Results } from "../client/src/components/us/calculator/Results";
import { calculateScenario, createDefaultScenario } from "../shared/dentalCalculator";
import {
  AUTOSAVE_KEY, BROWSER_SAVE_KEY, clearBrowserScenario, createDocument, createShareLink,
  exportScenarioJson, makeSnapshot, normalizeScenario, parseScenarioDocument,
  readShareFragment, restoreAutosave, restoreFromBrowser, saveAutosave, saveInBrowser,
} from "../client/src/lib/dentalCalculator/state";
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

  it("models 12 months of Individual monthly use as $180 without a commitment", () => {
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

  it("starts on labelled default answers and exposes a separate engine-backed five-year comparison", () => {
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/us/compare-dental-costs/" }, createElement(UsCostComparison)));
    expect(html).toContain('id="cost-calculator"');
    expect(html).toContain('data-testid="dental-calculator" data-screen="answers"');
    expect(html).toContain('aria-label="Calculator steps"');
    expect(html).toContain('aria-current="step"><span>1</span> Your answers');
    expect(html).toContain('data-testid="calculator-compare"');
    expect(html).toContain('aria-live="polite" aria-atomic="true"');
    expect(html).not.toMatch(/<form\b|type="submit"/);
    const numericInputs = html.match(/<input\b[^>]*type="number"[^>]*>/g) ?? [];
    expect(numericInputs.length).toBeGreaterThan(3);
    for (const input of numericInputs) {
      const id = input.match(/\bid="([^"]+)"/)?.[1];
      expect(id).toBeTruthy();
      expect(html).toContain(`<label for="${id}">`);
    }
    expect(numericInputs.some(input => input.includes('value="40"'))).toBe(true);
    expect(html).not.toContain('data-testid="calculator-results"');
    for (const label of ["Individual / family", "Employer", "No dental plan", "Not checked", "Save scenario JSON", "Open saved JSON", "Download branded PDF", "Save in this browser", "Copy comparison link"]) expect(html).toContain(label);
    expect(html).toContain("not dental insurance");
    expect(html).toContain("not individually dentist-reviewed");

    const scenario = createDefaultScenario();
    const base = calculateScenario(scenario, "base");
    expect(base.caseType).toBe("base");
    expect(base.rows.every(row => row.years.length === 5)).toBe(true);
    const results = renderToStaticMarkup(createElement(Results, {
      scenario, base, whatIf: null,
      view: { screen: "comparison", selectedOptionId: "benefit", perspective: "member" },
      onView: () => undefined, update: () => undefined, manual: false, onAutomatic: () => undefined,
    }));
    for (const text of ['data-testid="calculator-results"', "Edit answers", "Five-year planning", "Five-year total", "Year 5", "0% AI care savings", "not confirmed available quotes", "Do not cancel coverage"]) expect(results).toContain(text);
    const selected = base.rows.find(row => row.id === "benefit")!;
    expect(results).toContain(selected.years[0].memberCost!.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }));
  });

  it("normalizes before the pure engine and invalidates derived results and share feedback on scenario edits", () => {
    const ui = source("client/src/pages/us/UsCostComparison.tsx");
    // Results are derived, not a second stale outcome state: scenario is the memo dependency.
    const calculation = ui.slice(ui.indexOf("const calculated ="), ui.indexOf("const suggestedId ="));
    expect(calculation).toMatch(/useMemo[\s\S]*?normalizeScenario\(scenario\)/);
    expect(calculation).toMatch(/if\s*\(!checked\.ok\s*\|\|\s*!checked\.scenario\)\s*return\s*\{\s*base:\s*null,\s*whatIf:\s*null/);
    expect(calculation).toMatch(/base:\s*calculateScenario\(checked\.scenario,\s*"base"\)/);
    expect(calculation).toMatch(/scenario\.aiWhatIf\.enabled\s*\?\s*calculateScenario\(checked\.scenario,\s*"aiWhatIf"\)\s*:\s*null/);
    expect(calculation).toMatch(/\},\s*\[scenario\]\)/);
    expect(ui).not.toMatch(/setOutcome|\[\s*(?:base|whatIf|calculated)\s*,[^\]]*\]\s*=\s*useState/);
    const update = ui.slice(ui.indexOf("function update("), ui.indexOf("function switchAudience("));
    expect(update).toMatch(/setScenario\(\(previous\)\s*=>\s*updater\(previous\)\)/);
    expect(update).toMatch(/setErrors\(\[\]\)/);
    expect(update).toMatch(/setShareUrl\(""\)/);
    const compare = ui.slice(ui.indexOf("function compare("), ui.indexOf("function applyDocument("));
    expect(compare).toMatch(/if\s*\(calculated\.errors\.length\s*\|\|\s*!calculated\.base\)[\s\S]*?return;/);
    expect(compare).toMatch(/screen:\s*"comparison"/);
    expect(ui).toMatch(/view\.screen\s*===\s*"comparison"\s*&&\s*calculated\.base\s*\?\s*\(\s*<Results[\s\S]*?base=\{calculated\.base\}[\s\S]*?\)\s*:\s*\(\s*<Answers/);
    expect(source("client/src/components/us/calculator/Results.tsx")).toMatch(/onClick=\{\(\)\s*=>\s*onView\(\{\s*screen:\s*"answers"\s*\}\)\}/);
    for (const component of ["Answers", "CareEditor", "PolicyEditor", "Results"]) expect(source(`client/src/components/us/calculator/${component}.tsx`)).not.toMatch(/setScenario|calculateUsCostComparison/);
    expect(source("client/src/components/us/calculator/common.tsx")).toMatch(/event\.target\.value\s*===\s*""[\s\S]*?nullable\s*\?\s*null\s*:\s*Number\.NaN/);

    const scenario = createDefaultScenario();
    const original = JSON.stringify(scenario);
    const before = calculateScenario(scenario, "base");
    expect(JSON.stringify(scenario)).toBe(original);
    const edited = { ...scenario, household: { ...scenario.household, members: scenario.household.members.map(member => ({ ...member, care: "moderate" as const })) } };
    const after = calculateScenario(edited, "base");
    expect(after.rows.find(row => row.id === "benefit")!.years[0].memberCost).not.toBe(before.rows.find(row => row.id === "benefit")!.years[0].memberCost);
    expect(normalizeScenario({ ...edited, neededMonth: NaN }).ok).toBe(false);
    const snapshot = makeSnapshot(createDocument(edited));
    expect(snapshot.base).toEqual(after);
    edited.household.members[0].age = 41;
    expect(snapshot.document.scenario.household.members[0].age).toBe(40);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(ui).toMatch(/const snapshot\s*=\s*makeSnapshot\(documentNow\(\)\)[\s\S]*?await exportPdf\(snapshot\)/);
  });

  it("allows validated local save and fragment sharing without scenario transmission, medical records or false insurance availability", () => {
    const ui = source("client/src/pages/us/UsCostComparison.tsx");
    const files = ["client/src/pages/us/UsCostComparison.tsx", "shared/usCostComparison.ts"];
    for (const directory of ["client/src/components/us/calculator", "client/src/lib/dentalCalculator", "shared/dentalCalculator"]) {
      for (const file of readdirSync(new URL(`../${directory}/`, import.meta.url)).filter(file => /\.tsx?$/.test(file))) files.push(`${directory}/${file}`);
    }
    for (const file of files) {
      const text = source(file);
      expect(text, file).not.toMatch(/XMLHttpRequest|WebSocket|EventSource|sendBeacon|trackEvent|useMutation|useQuery|document\.cookie|sessionStorage|dangerouslySetInnerHTML|<form\b|type="submit"|onSubmit|(?:from\s*|import\s*\()["'][^"']*(?:axios|trpc|analytics)[^"']*["']/);
      if (!file.endsWith("/pdf.ts")) expect(text, file).not.toMatch(/\bfetch\s*\(|navigator\.(?!clipboard\b)/);
    }
    // Branding reads are not a scenario API: only fixed same-origin public fonts/logo, no credentials/body.
    const pdf = source("client/src/lib/dentalCalculator/pdf.ts");
    expect(pdf.match(/\bfetch\s*\(/g)).toHaveLength(1);
    expect(pdf).toMatch(/fetch\(path,\s*\{\s*mode:\s*"same-origin",\s*credentials:\s*"omit",\s*redirect:\s*"error",\s*referrerPolicy:\s*"no-referrer"\s*\}\)/);
    expect(pdf).toMatch(/const STATIC_ASSETS\s*=\s*\["\/calculator-assets\/poppins-regular\.ttf",\s*"\/calculator-assets\/poppins-semibold\.ttf",\s*"\/images\/dentasmart_logo_official\.png"\]\s*as const/);
    expect(ui).toMatch(/\[autosaveEnabled,\s*setAutosaveEnabled\]\s*=\s*useState\(false\)/);
    expect(ui).toMatch(/!initialized\s*\|\|\s*!autosaveEnabled\s*\|\|\s*restoreChoices\.length\s*\|\|\s*!calculated\.base/);
    expect(ui).toContain("Your current answers have not been replaced.");
    expect(ui).toContain("Links are not encrypted.");
    expect(ui).toContain("Browser saves stay on this device; no account is created.");
    expect(ui).toMatch(/type="file"[\s\S]*?accept="\.json,application\/json"/);
    expect(ui).toMatch(/if\s*\(file\.size\s*>\s*MAX_JSON_BYTES\)[\s\S]*?return;/);
    expect(ui).toMatch(/parseScenarioDocument\(await file\.text\(\)\)[\s\S]*?if\s*\(!result\.ok\)[\s\S]*?return;[\s\S]*?applyDocument\(result\.document/);

    const scenario = createDefaultScenario();
    const document = createDocument(scenario);
    expect(parseScenarioDocument(exportScenarioJson(document))).toMatchObject({ ok: true, document });
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
    try {
      expect(BROWSER_SAVE_KEY).not.toBe(AUTOSAVE_KEY);
      expect(saveInBrowser(document).ok).toBe(true);
      const edited = createDocument({ ...scenario, neededMonth: 4 });
      expect(saveAutosave(edited).ok).toBe(true);
      expect(restoreFromBrowser()).toMatchObject({ ok: true, document });
      expect(restoreAutosave()).toMatchObject({ ok: true, document: edited });
      clearBrowserScenario();
      expect(restoreFromBrowser().ok).toBe(false);
      expect(restoreAutosave().ok).toBe(false);
      vi.stubGlobal("localStorage", { setItem: () => { throw new Error("Storage blocked"); } });
      expect(saveInBrowser(document)).toMatchObject({ ok: false, error: expect.stringContaining("JSON") });
    } finally { vi.unstubAllGlobals(); }
    const link = createShareLink(document, "https://dentasmart.ai/us/compare-dental-costs/?private=token&utm_source=old#old");
    expect(link.ok).toBe(true);
    if (!link.ok) throw new Error(link.error);
    const url = new URL(link.url);
    expect(url.search).toBe("");
    expect(url.hash).toMatch(/^#ds-calc=/);
    expect(readShareFragment(url.hash)).toMatchObject({ ok: true, document });
    expect(createShareLink(document, "http://dentasmart.ai/us/compare-dental-costs/").ok).toBe(false);
    const privateSource = createDefaultScenario();
    privateSource.policyOverrides.cigna = { sourceUrl: "https://example.org/quote?private=token" };
    expect(createShareLink(createDocument(privateSource), url.origin + url.pathname).ok).toBe(false);
    for (const field of ["diagnosis", "medicalRecords", "patientName", "email", "phone", "ssn"]) {
      expect(normalizeScenario({ ...scenario, [field]: "private" }).ok, field).toBe(false);
      expect(normalizeScenario({ ...scenario, household: { ...scenario.household, members: [{ ...scenario.household.members[0], [field]: "private" }] } }).ok, field).toBe(false);
      expect(parseScenarioDocument(JSON.stringify({ ...document, scenario: { ...scenario, [field]: "private" } })).ok, field).toBe(false);
    }
    const base = calculateScenario(scenario);
    const insurance = base.rows.filter(row => row.kind === "insurance");
    expect(insurance.length).toBeGreaterThan(0);
    expect(insurance.every(row => !row.rankingEligible && row.years.every(year => year.availability !== "eligible"))).toBe(true);
    expect(insurance.map(row => row.id)).not.toContain(base.recommendation.lowestCostId);
    const unmatched = insurance.find(row => row.years[0].priced && row.years[0].availability === "unmatched")!;
    expect(unmatched).toBeDefined();
    const html = renderToStaticMarkup(createElement(Results, { scenario, base, whatIf: null, view: { screen: "comparison", selectedOptionId: unmatched.id, perspective: "member" }, onView: () => undefined, update: () => undefined, manual: true, onAutomatic: () => undefined }));
    expect(html).toContain("Check inputs before comparing savings");
    expect(html).toContain("unmatched illustration");
    expect(html).toContain("Not an available-offer ranking");
    expect(html).toContain("matching local quote and policy details are needed");
    expect(html).not.toContain("Estimated annual savings");
    for (const state of ["UT", "VT", "WA"]) {
      const result = calculateScenario({ ...scenario, state });
      const benefit = result.rows.find(row => row.id === "benefit")!;
      expect(benefit.rankingEligible).toBe(false);
      expect(benefit.years.every(year => !year.priced && year.availability === "ineligible" && year.memberCost === null)).toBe(true);
    }
    const unknown = calculateScenario({ ...scenario, policyOverrides: { cigna: { monthly: null } } }).rows.find(row => row.id === "insurance:cigna")!;
    expect(unknown.rankingEligible).toBe(false);
    expect(unknown.years.every(year => !year.priced && year.memberCost === null)).toBe(true);
  });
});
