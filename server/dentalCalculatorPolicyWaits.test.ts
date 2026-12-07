import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateClaims } from "../shared/dentalCalculator/claims";
import { INSURANCE_PLANS, INSURANCE_RESEARCH, PROCEDURES } from "../shared/dentalCalculator/data";
import { createDefaultScenario } from "../shared/dentalCalculator/defaults";
import { calculateScenario } from "../shared/dentalCalculator/scenarios";
import type { InsurancePlan, ProcedureUse } from "../shared/dentalCalculator/types";
import {
  createDocument, createShareLink, exportScenarioJson, makeSnapshot, normalizeScenario,
  parseScenarioDocument, readShareFragment, restoreAutosave, restoreFromBrowser, saveAutosave, saveInBrowser,
} from "../client/src/lib/dentalCalculator/state";

const complete = () => INSURANCE_PLANS.find(plan => plan.id === "humana_complete_ca")!;
const uses = (...codes: string[]): ProcedureUse[] => codes.map(code => ({ code, quantity: 1, normalFee: 400 }));
const claim = (policy: InsurancePlan, procedures: ProcedureUse[], assumptions: Parameters<typeof calculateClaims>[5] = {}, year = 1) =>
  calculateClaims(policy, [{ id: "adult", age: 40, procedures }], PROCEDURES, year, undefined, { neededMonth: 1, waitingPeriodsFinished: false, network: "participating", ...assumptions });
const scenario = () => {
  const input = createDefaultScenario();
  input.state = "CA";
  input.household.coverage = "selfBought";
  input.currentPlanId = "humana_complete_ca";
  input.currentPolicyYear = 1;
  input.waitingPeriodsFinished = false;
  input.neededMonth = 1;
  input.insuranceNetwork = "participating";
  input.household.members[0].customProcedures = uses("D4341", "D4910", "D2750");
  return input;
};
const yearOne = (input: ReturnType<typeof scenario>, id = "insurance:humana_complete_ca") =>
  calculateScenario(input).rows.find(row => row.id === id)!.years[0];
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Humana Complete CA exact procedure month waits", () => {
  it("exposes exactly the two sourced exceptions on this CA-only unmatched illustration", () => {
    expect(complete()).toMatchObject({
      procedureWaitMonths: { D4341: 0, D4910: 0 }, categories: { D4341: "major", D4910: "major" },
      waitBasic: 6, waitMajor: 12, basic: 0.8, major: 0.5, outMajor: 0.5,
      deductible: 50, familyDeductible: 150, cap: 1250, allowed: 0.65,
      supportedStates: ["CA"], referenceState: "CA", availability: "unmatched", seedStatus: "sourcedExample",
      stages: [{ cap: 1250, major: 0.5 }, { cap: 1500, major: 0.5 }],
    });
    expect(INSURANCE_PLANS.filter(plan => plan.procedureWaitMonths !== undefined).map(plan => plan.id)).toEqual(["humana_complete_ca"]);
    const evidence = INSURANCE_RESEARCH.curatedPlans.find(plan => plan.id === "humana_complete_ca")!;
    expect("procedureWaitingPeriods" in evidence && evidence.procedureWaitingPeriods).toEqual({ D4341: { value: 0, unit: "months" }, D4910: { value: 0, unit: "months" } });
  });

  it.each(["D4341", "D4910"])("covers %s at needed month one while retaining the major share and deductible", code => {
    // Independent arithmetic: $400 * 65% = $260 allowed; ($260 - $50) * 50% = $105 paid.
    const result = claim(complete(), uses(code));
    expect(result.unpricedReasons).toEqual([]);
    expect(result.audit).toHaveLength(1);
    expect(result.audit[0]).toMatchObject({ code, category: "major", waiting: false, share: 0.5, normal: 400, allowed: 260, charged: 260, deductibleApplied: 50, beforeCap: 105, insurerPaid: 105, patientBill: 155, remainingDeductible: 0, remainingCap: 1145 });
  });

  it.each(["D2750", "D3330"])("keeps the 12-month major wait on %s", code => {
    const result = claim(complete(), uses(code));
    expect(result.audit[0]).toMatchObject({ code, category: "major", waiting: true, share: 0.5, deductibleApplied: 0, insurerPaid: 0, patientBill: 260, remainingDeductible: 50, remainingCap: 1250 });
  });

  it("does not remove the six-month basic wait", () => {
    expect(claim(complete(), uses("D2392")).audit[0]).toMatchObject({ category: "basic", waiting: true, share: 0.8, insurerPaid: 0, deductibleApplied: 0 });
  });

  it.each(["baseline", "current-app", "insurance:humana_complete_ca"])("integrates neededMonth=1 through %s without bypassing unrelated major waits", id => {
    const year = yearOne(scenario(), id);
    expect(year.priced).toBe(true);
    expect(year.claimAudit.map(({ code, category, waiting, share, deductibleApplied, insurerPaid }) => ({ code, category, waiting, share, deductibleApplied, insurerPaid }))).toEqual([
      { code: "D4341", category: "major", waiting: false, share: 0.5, deductibleApplied: 50, insurerPaid: 105 },
      { code: "D4910", category: "major", waiting: false, share: 0.5, deductibleApplied: 0, insurerPaid: 130 },
      { code: "D2750", category: "major", waiting: true, share: 0.5, deductibleApplied: 0, insurerPaid: 0 },
    ]);
    expect(year.insurerOrPlanPaidClaims).toBe(235);
    expect(year.patientTreatment).toBe(545);
  });

  it.each([1, 2])("still enforces the actual year-%s annual cap and stage", year => {
    const result = claim(complete(), uses("D4341", "D4910").map(use => ({ ...use, normalFee: 4000 })), {}, year);
    // $2,600 allowed per line. $1,275 before first cap, $1,300 before second cap.
    expect(result.audit.map(line => line.beforeCap)).toEqual([1275, 1300]);
    expect(result.audit.map(line => line.category)).toEqual(["major", "major"]);
    expect(result.audit.map(line => line.deductibleApplied)).toEqual([50, 0]);
    expect(result.audit.map(line => line.insurerPaid)).toEqual(year === 1 ? [1250, 0] : [1275, 225]);
    expect(result.insurerPaid).toBe(year === 1 ? 1250 : 1500);
    expect(result.patientTreatment).toBe(year === 1 ? 3950 : 3700);
    expect(result.audit[1].remainingCap).toBe(0);
  });

  it("preserves nonparticipating balance billing and the major OON share", () => {
    const result = claim(complete(), uses("D4341", "D4910"), { network: "nonparticipating" });
    expect(result.audit.map(line => ({ charged: line.charged, share: line.share, waiting: line.waiting, insurerPaid: line.insurerPaid, patientBill: line.patientBill }))).toEqual([
      { charged: 400, share: 0.5, waiting: false, insurerPaid: 105, patientBill: 295 },
      { charged: 400, share: 0.5, waiting: false, insurerPaid: 130, patientBill: 270 },
    ]);
    expect(result.patientTreatment).toBe(565);
  });

  it("does not turn a no-wait exception into a frequency-limit waiver", () => {
    const result = claim(complete(), [{ code: "D4910", quantity: 3, normalFee: 400 }]);
    expect(result.audit[0]).toMatchObject({ category: "major", waiting: false, allowed: 780, deductibleApplied: 50, beforeCap: 235, insurerPaid: 235, patientBill: 545, excludedReason: "Part of quantity exceeds annual frequency limit" });
  });

  it("does not bypass an explicit policy exclusion", () => {
    expect(claim({ ...complete(), excludedCodes: ["D4341"] }, uses("D4341")).audit[0]).toMatchObject({ category: "major", waiting: false, excluded: true, insurerPaid: 0, charged: 400, deductibleApplied: 0 });
  });

  it("never transplants the exceptions into another plan", () => {
    const cigna = INSURANCE_PLANS.find(plan => plan.id === "cigna")!;
    expect(cigna.procedureWaitMonths).toBeUndefined();
    expect(claim(cigna, uses("D4341", "D4910")).audit.map(line => ({ category: line.category, waiting: line.waiting, paid: line.insurerPaid }))).toEqual([
      { category: "major", waiting: true, paid: 0 }, { category: "major", waiting: true, paid: 0 },
    ]);
  });

  it.each(["NY", "TX"])("does not price the CA design or its exceptions in %s", state => {
    const input = scenario(); input.state = state;
    const result = calculateScenario(input);
    const alternative = result.rows.find(row => row.id === "insurance:humana_complete_ca")!;
    expect(alternative.rankingEligible).toBe(false);
    expect(alternative.years[0]).toMatchObject({ availability: "ineligible", priced: false, memberCost: null, insurerOrPlanPaidClaims: null, claimAudit: [] });
    expect(result.rows.find(row => row.id === "baseline")!.years[0]).toMatchObject({ availability: "needsReview", priced: false, claimAudit: [] });
  });

  it("retains Bright Plus 90-day evidence and explicitly approximate three-month input", () => {
    const bright = INSURANCE_RESEARCH.curatedPlans.find(plan => plan.id === "humana_bright")!;
    expect(bright.waitingPeriods.basic).toEqual({ value: 90, unit: "days" });
    const policy = INSURANCE_PLANS.find(plan => plan.id === "humana_bright")!;
    expect(policy.waitBasic).toBe(3);
    expect(policy.procedureWaitMonths).toBeUndefined();
    expect(policy.fieldAssumptions?.join(" ")).toContain("legacy 3-month engine input is an approximation, not an exact conversion");
    expect(claim(policy, [{ code: "D2392", quantity: 1, month: 3, normalFee: 400 }]).audit[0].waiting).toBe(true);
    expect(claim(policy, [{ code: "D2392", quantity: 1, month: 4, normalFee: 400 }]).audit[0].waiting).toBe(false);
  });
});

describe("per-code month-wait precedence and compatibility", () => {
  it("keeps absent and empty mappings identical to the original category-wait behavior", () => {
    const { procedureWaitMonths: _waits, ...original } = complete();
    const before = JSON.stringify(original);
    const absent = claim(original, uses("D4341", "D4910", "D2750", "D2392"));
    const empty = claim({ ...original, procedureWaitMonths: {} }, uses("D4341", "D4910", "D2750", "D2392"));
    expect(empty).toEqual(absent);
    expect(absent.audit.every(line => line.waiting && line.insurerPaid === 0 && line.deductibleApplied === 0)).toBe(true);
    expect(JSON.stringify(original)).toBe(before);
  });

  it.each([
    { month: 1, year: 1, waiting: true },
    { month: 2, year: 1, waiting: true },
    { month: 3, year: 1, waiting: false },
    { month: 1, year: 2, waiting: false },
  ])("uses a positive per-code wait through its final month: $year/$month", ({ month, year, waiting }) => {
    const policy = { ...complete(), procedureWaitMonths: { D4341: 2, D4910: 0 } };
    const result = claim(policy, [{ code: "D4341", quantity: 1, month, normalFee: 400 }], { neededMonth: 12 }, year);
    expect(result.audit[0]).toMatchObject({ category: "major", waiting, insurerPaid: waiting ? 0 : 105 });
  });

  it("lets explicit zero win even with a nonzero category wait", () => {
    const input = scenario(); input.policyOverrides.humana_complete_ca = { waitMajor: 120, procedureWaitMonths: { D4341: 0, D4910: 0 } };
    expect(yearOne(input).claimAudit.map(line => line.waiting)).toEqual([false, false, true]);
  });

  it("preserves waitingPeriodsFinished for both category waits and positive per-code waits", () => {
    const result = claim({ ...complete(), procedureWaitMonths: { D4341: 120, D4910: 0 } }, uses("D4341", "D4910", "D2750", "D2392"), { waitingPeriodsFinished: true });
    expect(result.audit.every(line => !line.waiting && line.insurerPaid > 0)).toBe(true);
  });

  it("applies completed waits only to current routes, not newly purchased alternatives", () => {
    const input = scenario(); input.waitingPeriodsFinished = true;
    input.policyOverrides.humana_complete_ca = { procedureWaitMonths: { D4341: 2, D4910: 0 } };
    for (const id of ["baseline", "current-app"]) expect(yearOne(input, id).claimAudit.map(line => line.waiting)).toEqual([false, false, false]);
    expect(yearOne(input).claimAudit.map(line => line.waiting)).toEqual([true, false, true]);
  });

  it("allows an explicit empty override to replace loaded exceptions without mutating the plan", () => {
    const input = scenario(); input.policyOverrides.humana_complete_ca = { procedureWaitMonths: {} };
    expect(yearOne(input).claimAudit.every(line => line.waiting && line.insurerPaid === 0)).toBe(true);
    expect(complete().procedureWaitMonths).toEqual({ D4341: 0, D4910: 0 });
  });

  it.each([-1, 0.5, 121, "0", null, NaN, Infinity])("fails closed on malformed direct-claims procedure wait %s", value => {
    const policy = { ...complete(), procedureWaitMonths: { D4341: value } } as unknown as InsurancePlan;
    const result = claim(policy, uses("D4341"));
    expect(result.audit).toEqual([]);
    expect(result.unpricedReasons).toContain("Invalid procedure waiting periods; expected whole months from 0 to 120");
  });
});

describe("strict persisted per-code wait overrides", () => {
  it("normalizes, exports, imports, saves, shares and snapshots zero/positive month overrides without loss", () => {
    const input = scenario();
    input.policyOverrides.humana_complete_ca = { procedureWaitMonths: { D4341: 0, D4910: 2, D2750: 120 } };
    const normalized = normalizeScenario(input);
    expect(normalized.ok).toBe(true);
    expect(normalized.scenario?.policyOverrides).toEqual(input.policyOverrides);
    const document = createDocument(input);
    const imported = parseScenarioDocument(exportScenarioJson(document));
    expect(imported.ok && imported.document).toEqual(document);
    if (!imported.ok) throw new Error(imported.errors.join("; "));
    const expected = calculateScenario(input);
    expect(calculateScenario(imported.document.scenario)).toEqual(expected);
    expect(yearOne(imported.document.scenario).claimAudit.map(line => line.waiting)).toEqual([false, true, true]);
    expect(makeSnapshot(imported.document, "2026-12-07T00:00:00.000Z").base).toEqual(expected);
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) });
    expect(saveInBrowser(document)).toEqual({ ok: true });
    expect(saveAutosave(document)).toEqual({ ok: true });
    const restored = restoreFromBrowser(), autosaved = restoreAutosave();
    expect(restored.ok && restored.document).toEqual(document);
    expect(autosaved.ok && autosaved.document).toEqual(document);
    const shared = createShareLink(document, "https://dentasmart.ai/us/cost-comparison/");
    expect(shared.ok).toBe(true);
    if (!shared.ok) throw new Error(shared.error);
    const fragment = readShareFragment(new URL(shared.url).hash);
    expect(fragment.ok && fragment.document.scenario.policyOverrides).toEqual(input.policyOverrides);
  });

  it.each([{}, { D4341: 0 }, { D4341: 120 }])("accepts and round-trips a supported month map %j", procedureWaitMonths => {
    const normalized = normalizeScenario({ policyOverrides: { humana_complete_ca: { procedureWaitMonths } } });
    expect(normalized.ok).toBe(true);
    expect(normalized.scenario?.policyOverrides.humana_complete_ca.procedureWaitMonths).toEqual(procedureWaitMonths);
    const input = scenario(); input.policyOverrides.humana_complete_ca = { procedureWaitMonths };
    const document = createDocument(input);
    const imported = parseScenarioDocument(exportScenarioJson(document));
    expect(imported.ok && imported.document.scenario.policyOverrides.humana_complete_ca.procedureWaitMonths).toEqual(procedureWaitMonths);
  });

  it.each([
    { D4341: -1 }, { D4341: 0.5 }, { D4341: 121 }, { D4341: "0" }, { D4341: null },
    { D99999: 0 }, null, [], 0,
  ])("rejects malformed month map without discarding it: %j", procedureWaitMonths => {
    expect(normalizeScenario({ policyOverrides: { humana_complete_ca: { procedureWaitMonths } } }).ok).toBe(false);
    const document = createDocument(scenario());
    (document.scenario.policyOverrides as Record<string, unknown>).humana_complete_ca = { procedureWaitMonths };
    expect(parseScenarioDocument(JSON.stringify(document)).ok).toBe(false);
  });

  it.each([NaN, Infinity, -Infinity])("rejects nonfinite persisted month waits %s before serialization", value => {
    expect(normalizeScenario({ policyOverrides: { humana_complete_ca: { procedureWaitMonths: { D4341: value } } } }).ok).toBe(false);
    const input = scenario(); input.policyOverrides.humana_complete_ca = { procedureWaitMonths: { D4341: value } };
    expect(() => createDocument(input)).toThrow();
  });

  it("continues rejecting unknown policy fields rather than silently dropping them", () => {
    expect(normalizeScenario({ policyOverrides: { humana_complete_ca: { procedureWaitMonths: { D4341: 0 }, procedureWaitDays: { D4910: 0 } } } }).ok).toBe(false);
  });
});
