import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateScenario, createDefaultScenario } from "../shared/dentalCalculator";
import { PROCEDURES } from "../shared/dentalCalculator/data";
import type { ComparisonResult, InsurancePlan, PolicyStage, Procedure, ProcedureUse, ScenarioInputs } from "../shared/dentalCalculator/types";
import frozenPlans from "../shared/dentalCalculator/fixtures/insurance-historical-seeds.json";
import frozenProcedures from "../shared/dentalCalculator/fixtures/procedures-historical-seeds.json";
import { createDocument, createShareLink, exportScenarioJson, makeSnapshot, normalizeScenario, parseScenarioDocument, readShareFragment, restoreFromBrowser, saveInBrowser } from "../client/src/lib/dentalCalculator/state";
import { exportCsv } from "../client/src/lib/dentalCalculator/exports";
import { PolicyEditor } from "../client/src/components/us/calculator/PolicyEditor";
import { MemberCare } from "../client/src/components/us/calculator/CareEditor";

// Isolated arithmetic fixtures are independent of concurrently added public research plans.
const frozenDataset = { plans: frozenPlans as InsurancePlan[], procedures: frozenProcedures as Procedure[] };
const flat = (): ScenarioInputs => {
  const scenario = createDefaultScenario();
  scenario.growth = { premiumPercent: 0, treatmentPercent: 0, membershipPercent: 0, capPercent: 0 };
  scenario.benefitNetwork = "participating";
  scenario.insuranceNetwork = "participating";
  return scenario;
};
const row = (result: ComparisonResult, id: string) => result.rows.find(item => item.id === id)!;
const customStages = (): PolicyStage[] => [
  { cap: 50, basic: 0.1, major: 0.2, outBasic: 0.05, outMajor: 0.1 },
  { cap: 75, basic: 0.3, major: 0.4, outBasic: 0.1, outMajor: 0.2 },
  { cap: 100, basic: 0.5, major: 0.6, outBasic: 0.15, outMajor: 0.3 },
  { cap: 125, basic: 0.7, major: 0.8, outBasic: 0.2, outMajor: 0.4 },
  { cap: 150, basic: 0.9, major: 1, outBasic: 0.25, outMajor: 0.5 },
];
const staged = () => {
  const scenario = flat();
  scenario.household.coverage = "selfBought";
  scenario.currentPlanId = "cigna";
  scenario.currentPolicyYear = 2;
  scenario.policyOverrides.cigna = { stages: customStages() };
  const plan: InsurancePlan = {
    ...frozenDataset.plans.find(item => item.id === "cigna")!,
    deductible: 0, familyDeductible: null, allowed: 1, preventive: 0,
    categories: { D0120: "basic", D1110: "major" },
    waitBasic: 0, waitMajor: 0,
    stages: [{ cap: 888, basic: 0.01, major: 0.02 }],
    byState: { CA: { stages: [{ cap: 999, basic: 0.11, major: 0.12 }] } },
  };
  return { scenario, dataset: { plans: [plan], procedures: frozenDataset.procedures } };
};
const customFee = (use: ProcedureUse, schedule: ScenarioInputs["feeSchedule"] = "sample3") => {
  const scenario = flat();
  scenario.feeSchedule = schedule;
  scenario.household.members[0].customProcedures = [use];
  return { scenario, result: calculateScenario(scenario, "base", frozenDataset) };
};

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("authoritative custom policy stages", () => {
  it("prices all five years using current versus new policy years, then repeats the last stage", () => {
    const { scenario, dataset } = staged();
    const before = JSON.stringify({ scenario, dataset });
    const result = calculateScenario(scenario, "base", dataset);
    const current = row(result, "baseline").years;
    const newPolicy = row(result, "insurance:cigna").years;
    expect(current.map(year => year.insurerOrPlanPaidClaims)).toEqual([75, 100, 125, 150, 150]);
    expect(newPolicy.map(year => year.insurerOrPlanPaidClaims)).toEqual([50, 75, 100, 125, 150]);
    expect(current.map(year => year.claimAudit.find(claim => claim.code === "D0120")!.share)).toEqual([0.3, 0.5, 0.7, 0.9, 0.9]);
    expect(newPolicy.map(year => year.claimAudit.find(claim => claim.code === "D1110")!.share)).toEqual([0.2, 0.4, 0.6, 0.8, 1]);
    expect(current.map(year => year.claimAudit[0].capRoom)).toEqual([75, 100, 125, 150, 150]);
    expect(row(result, "current-app").years.map(year => year.insurerOrPlanPaidClaims)).toEqual([75, 100, 125, 150, 150]);
    expect(JSON.stringify({ scenario, dataset })).toBe(before);
  });

  it("uses state-specific loaded stages when no custom stages exist", () => {
    const { scenario, dataset } = staged();
    delete scenario.policyOverrides.cigna.stages;
    const result = calculateScenario(scenario, "base", dataset);
    for (const year of row(result, "baseline").years) {
      expect(year.claimAudit[0].share).toBe(0.11);
      expect(year.claimAudit.find(claim => claim.code === "D1110")!.share).toBe(0.12);
      expect(year.claimAudit[0].capRoom).toBe(999);
      expect(year.insurerOrPlanPaidClaims).toBe(48.64);
    }
  });

  it("uses staged out-of-network shares across five new-policy years", () => {
    const { scenario, dataset } = staged();
    scenario.insuranceNetwork = "nonparticipating";
    const years = row(calculateScenario(scenario, "base", dataset), "insurance:cigna").years;
    expect(years.map(year => year.claimAudit[0].share)).toEqual([0.05, 0.1, 0.15, 0.2, 0.25]);
    expect(years.map(year => year.claimAudit.find(claim => claim.code === "D1110")!.share)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
    expect(years.map(year => year.insurerOrPlanPaidClaims)).toEqual([34.2, 68.4, 100, 125, 150]);
  });

  it("gives explicit scalar cap and shares precedence over custom stages in every year", () => {
    const { scenario, dataset } = staged();
    Object.assign(scenario.policyOverrides.cigna, { cap: 60, basic: 0.9, major: 0.9, outBasic: 0.8, outMajor: 0.7 });
    for (const network of ["participating", "nonparticipating"] as const) {
      scenario.insuranceNetwork = network;
      const result = calculateScenario(scenario, "base", dataset);
      for (const id of ["baseline", "current-app", "insurance:cigna"]) {
        for (const year of row(result, id).years) {
          expect(year.insurerOrPlanPaidClaims).toBe(60);
          expect(year.claimAudit[0].capRoom).toBe(60);
          expect(year.claimAudit[0].share).toBe(network === "participating" ? 0.9 : 0.8);
          expect(year.claimAudit.find(claim => claim.code === "D1110")!.share).toBe(network === "participating" ? 0.9 : 0.7);
        }
      }
    }
  });

  it("persists custom stages through JSON, browser save, share links and authoritative snapshots", () => {
    const scenario = flat();
    scenario.household.coverage = "selfBought";
    scenario.policyOverrides.cigna = { stages: customStages() };
    const document = createDocument(scenario);
    const parsed = parseScenarioDocument(exportScenarioJson(document));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error(parsed.errors.join("; "));
    expect(parsed.document).toEqual(document);
    expect(makeSnapshot(parsed.document).base).toEqual(calculateScenario(scenario));
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) });
    expect(saveInBrowser(document).ok).toBe(true);
    const restored = restoreFromBrowser();
    expect(restored.ok && restored.document).toEqual(document);
    const link = createShareLink(document, "https://dentasmart.ai/us/cost-comparison/");
    expect(link.ok).toBe(true);
    if (!link.ok) throw new Error(link.error);
    const shared = readShareFragment(new URL(link.url).hash);
    expect(shared.ok && shared.document.scenario.policyOverrides.cigna.stages).toEqual(customStages());
    expect(exportCsv(makeSnapshot(document))).toContain("scenario.policyOverrides.cigna.stages.4.outMajor");
  });

  it("accepts one stage, zero shares and cap, optional OON fields, and upper-bound money", () => {
    for (const stages of [[{ cap: 0, basic: 0, major: 0 }], [{ cap: 10_000_000, basic: 1, major: 1, outBasic: 0, outMajor: 1 }], customStages()]) {
      const normalized = normalizeScenario({ policyOverrides: { cigna: { stages } } });
      expect(normalized.ok).toBe(true);
      expect(normalized.scenario?.policyOverrides.cigna.stages).toEqual(stages);
    }
  });

  it.each([
    { name: "empty array", stages: [] },
    { name: "six stages", stages: Array.from({ length: 6 }, () => ({ cap: 100, basic: 0.5, major: 0.5 })) },
    { name: "object instead of array", stages: { cap: 100, basic: 0.5, major: 0.5 } },
    { name: "null stage", stages: [null] },
    { name: "missing cap", stages: [{ basic: 0.5, major: 0.5 }] },
    { name: "missing basic", stages: [{ cap: 100, major: 0.5 }] },
    { name: "missing major", stages: [{ cap: 100, basic: 0.5 }] },
    { name: "negative cap", stages: [{ cap: -1, basic: 0.5, major: 0.5 }] },
    { name: "excessive cap", stages: [{ cap: 10_000_001, basic: 0.5, major: 0.5 }] },
    { name: "percentage instead of fraction", stages: [{ cap: 100, basic: 80, major: 0.5 }] },
    { name: "negative major", stages: [{ cap: 100, basic: 0.5, major: -0.1 }] },
    { name: "string share", stages: [{ cap: 100, basic: "0.5", major: 0.5 }] },
    { name: "invalid OON basic", stages: [{ cap: 100, basic: 0.5, major: 0.5, outBasic: 1.01 }] },
    { name: "invalid OON major", stages: [{ cap: 100, basic: 0.5, major: 0.5, outMajor: -0.01 }] },
    { name: "null OON share", stages: [{ cap: 100, basic: 0.5, major: 0.5, outBasic: null }] },
    { name: "unknown field", stages: [{ cap: 100, basic: 0.5, major: 0.5, premium: 10 }] },
  ])("rejects invalid stage state and version-2 JSON: $name", ({ stages }) => {
    expect(normalizeScenario({ policyOverrides: { cigna: { stages } } }).ok).toBe(false);
    const document = createDocument(flat());
    (document.scenario.policyOverrides as Record<string, unknown>).cigna = { stages };
    expect(parseScenarioDocument(JSON.stringify(document)).ok).toBe(false);
  });

  it.each([NaN, Infinity, -Infinity])("rejects nonfinite custom-stage money %s before serialization", cap => {
    expect(normalizeScenario({ policyOverrides: { cigna: { stages: [{ cap, basic: 0.5, major: 0.5 }] } } }).ok).toBe(false);
  });

  it("fails closed on malformed stages even for direct engine calls", () => {
    const scenario = flat();
    scenario.policyOverrides.cigna = { stages: [] };
    const result = calculateScenario(scenario, "base", frozenDataset);
    expect(result.warnings).toContain("Invalid custom policy stages");
    expect(result.rows.every(item => item.years.every(year => !year.priced && year.combinedCost === null))).toBe(true);
  });

  it("displays the loaded stages plus five persisted custom stages and scalar-override controls", () => {
    const scenario = flat();
    scenario.policyOverrides.ameritas_lite = { stages: customStages(), basic: 0.95 };
    const plan = frozenDataset.plans.find(item => item.id === "ameritas_lite")!;
    const html = renderToStaticMarkup(React.createElement(PolicyEditor, { scenario, plan, current: true, update: () => undefined }));
    expect(html).toContain("Loaded policy stages");
    expect(html).toContain("Custom policy year 5+");
    expect(html).toContain("Stage 5 out-of-network major insurer share (%)");
    expect(html).toContain("Add policy-year stage");
    expect(html).toContain("Reset stages to loaded policy");
    expect(html).toContain("Clear those scalar overrides and use stage values");
    expect(html).toContain("apply across all years");
  });
});

describe("CI-3 provider-schedule exceptions only", () => {
  it("uses 80% of a normal $100 fee when CI-3 lists $125", () => {
    const { result } = customFee({ code: "D2392", quantity: 1, normalFee: 100 });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(80);
    expect(row(result, "benefit").years[0].feeGroups[0].appliedUnitFee).toBe(80);
    expect(row(result, "baseline").years[0].patientTreatment).toBe(100);
    expect(row(result, "app").years[0].patientTreatment).toBe(100);
  });

  it("does not trigger the lower-normal exception at equality", () => {
    const { result } = customFee({ code: "D2392", quantity: 1, normalFee: 125 });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(125);
  });

  it.each(["D6010", "D6056", "D6065"])("applies the CI-3 D6000–D6199 normal-fee rule independently to %s", code => {
    const { result } = customFee({ code, quantity: 1, normalFee: 3000 });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(2400);
    expect(row(result, "benefit").years[0].feeGroups[0].appliedUnitFee).toBe(2400);
  });

  it.each(["D6000", "D6199"])("covers the full CI-3 implant-code interval endpoint %s", code => {
    const scenario = flat();
    scenario.feeSchedule = "sample3";
    scenario.household.members[0].customProcedures = [{ code, quantity: 1, normalFee: 3000 }];
    const prototype = frozenDataset.procedures.find(item => item.id === "D6010")!;
    const result = calculateScenario(scenario, "base", { ...frozenDataset, procedures: [{ ...prototype, id: code, ci3: 100 }] });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(2400);
  });

  it.each(["D5999", "D6200"])("does not extend the CI-3 implant rate beyond the interval: %s", code => {
    const scenario = flat();
    scenario.feeSchedule = "sample3";
    scenario.household.members[0].customProcedures = [{ code, quantity: 1, normalFee: 3000 }];
    const prototype = frozenDataset.procedures.find(item => item.id === "D6010")!;
    const result = calculateScenario(scenario, "base", { ...frozenDataset, procedures: [{ ...prototype, id: code, ci3: 100, implant: false }] });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(100);
  });

  it.each([0, 90, 150])("uses explicit benefitFee %s without another discount or lower-normal replacement", benefitFee => {
    const { result } = customFee({ code: "D2392", quantity: 1, normalFee: 100, benefitFee });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(benefitFee);
  });

  it("also gives an explicit implant participating fee precedence", () => {
    const { result } = customFee({ code: "D6010", quantity: 1, normalFee: 3000, benefitFee: 2500 });
    expect(row(result, "benefit").years[0].patientTreatment).toBe(2500);
  });

  it.each(["national", "sample8"] as const)("does not transplant CI-3 fee rules to %s", schedule => {
    const lower = customFee({ code: "D2392", quantity: 1, normalFee: 100 }, schedule).result;
    expect(row(lower, "benefit").years[0].patientTreatment).toBe(100);
    const implant = customFee({ code: "D6010", quantity: 1, normalFee: 3000 }, schedule).result;
    expect(row(implant, "benefit").years[0].patientTreatment).toBe(1760);
  });

  it("uses the normal billed fee at nonparticipating dentists even with a custom benefitFee", () => {
    const { scenario } = customFee({ code: "D2392", quantity: 1, normalFee: 100, benefitFee: 20 });
    scenario.benefitNetwork = "nonparticipating";
    expect(row(calculateScenario(scenario, "base", frozenDataset), "benefit").years[0].patientTreatment).toBe(100);
  });

  it("keeps default national routine and major historical arithmetic unchanged", () => {
    const scenario = flat();
    const routine = calculateScenario(scenario, "base", frozenDataset);
    expect(row(routine, "baseline").years.map(year => year.patientTreatment)).toEqual([510, 510, 510, 510, 510]);
    expect(row(routine, "benefit").years.map(year => year.patientTreatment)).toEqual([233, 233, 233, 233, 233]);
    expect(row(routine, "benefit").years[0].memberCost).toBe(383);
    scenario.household.members[0].care = "moderate";
    expect(row(calculateScenario(scenario, "base", frozenDataset), "benefit").years[0].memberCost).toBe(1767);
  });
});

describe("implant coding caution without an invented treatment bundle", () => {
  it("keeps all three seeded implant codes independently available without adding a priced D6058", () => {
    for (const code of ["D6010", "D6056", "D6065"]) expect(PROCEDURES.some(item => item.id === code)).toBe(true);
    expect(PROCEDURES.some(item => item.id === "D6058")).toBe(false);
    expect(frozenDataset.procedures.find(item => item.id === "D6056")?.cash).toBe(700);
    expect(frozenDataset.procedures.find(item => item.id === "D6065")?.cash).toBe(1500);
  });

  it.each(["D6010", "D6056", "D6065"])("exports a coding/unknown-extras caution for independent custom use of %s", code => {
    const { scenario } = customFee({ code, quantity: 1 });
    const snapshot = makeSnapshot(createDocument(scenario));
    const caution = snapshot.base.warnings.find(warning => warning.startsWith("Implant custom work"));
    expect(caution).toContain("D6065 is an implant-supported crown with no separate D6056 abutment");
    expect(caution).toContain("prefabricated abutment");
    expect(caution).toContain("no verified fee is loaded for D6058");
    expect(caution).toContain("combination is not validated");
    expect(caution).toContain("extras remain unknown");
    expect(exportCsv(snapshot)).toContain(caution!);
  });

  it("accepts independent entries that may concern different teeth without asserting their combination is valid", () => {
    const scenario = flat();
    scenario.household.members[0].customProcedures = ["D6010", "D6056", "D6065"].map(code => ({ code, quantity: 1 }));
    const result = calculateScenario(scenario, "base", frozenDataset);
    expect(row(result, "baseline").years[0].patientTreatment).toBe(4400);
    expect(row(result, "baseline").years[0].priced).toBe(true);
    expect(result.warnings.join(" ")).toContain("no tooth identity");
    expect(result.warnings.join(" ")).toContain("combination is not validated");
    const parsed = parseScenarioDocument(exportScenarioJson(createDocument(scenario)));
    expect(parsed.ok && parsed.document.scenario.household.members[0].customProcedures).toEqual(scenario.household.members[0].customProcedures);
  });

  it("offers only the D6010 + D6065 direct-supported example and explains the separate-abutment limitation", () => {
    const scenario = flat();
    const html = renderToStaticMarkup(React.createElement(MemberCare, { member: scenario.household.members[0], index: 0, neededMonth: 3, onChange: () => undefined }));
    expect(html).toContain("Add implant-supported crown example (D6010 + D6065)");
    expect(html).not.toContain("Add all 3 implant components");
    expect(html).toContain("prefabricated-abutment entry");
    expect(html).toContain("D6058");
    expect(html).toContain("extras remain unknown");
    expect(html).toContain("no tooth identity");
  });

  it("does not add an implant-specific warning to a nonimplant custom list", () => {
    const { result } = customFee({ code: "D2392", quantity: 1 });
    expect(result.warnings.some(warning => warning.startsWith("Implant custom work"))).toBe(false);
  });
});
