import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DATA_VERSION, INSURANCE_PLANS, INSURANCE_RESEARCH, PROCEDURES, RESEARCH_SOURCE_REGISTER, SOURCE_REGISTER, UNPRICED_INSURANCE_CANDIDATES } from "../shared/dentalCalculator/data";
import { createDefaultScenario } from "../shared/dentalCalculator/defaults";
import { calculateScenario } from "../shared/dentalCalculator/scenarios";
import frozenPlans from "../shared/dentalCalculator/fixtures/insurance-historical-seeds.json";
import frozenSources from "../shared/dentalCalculator/fixtures/sources-historical-seeds.json";
import frozenProcedures from "../shared/dentalCalculator/fixtures/procedures-historical-seeds.json";

const sourceIds = new Set(SOURCE_REGISTER.map(s => s.id));
const canonicalIds = new Set(RESEARCH_SOURCE_REGISTER.map(s => s.id));
const plan = (id: string) => INSURANCE_PLANS.find(p => p.id === id)!;
const evidence = (id: string) => INSURANCE_RESEARCH.curatedPlans.find(p => p.id === id)!;
const localFile = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");
const visit = (object: unknown, callback: (key: string, value: unknown) => void): void => {
  if (Array.isArray(object)) { for (const value of object) visit(value, callback); return; }
  if (!object || typeof object !== "object") return;
  for (const [key, value] of Object.entries(object)) { callback(key, value); visit(value, callback); }
};

describe("dental calculator scoped public research", () => {
  it("preserves every frozen fixture byte and the independent eight-plan premium core", () => {
    const hashes = {
      "insurance-historical-seeds.json": "2c5384a4cde1157aa3a0b9bd96f193386c02a3fb7181fd01b493716e1159987f",
      "procedures-historical-seeds.json": "4b7918f6684590c5d45e55374204e4c0cae5e1371a68611d9d7cd931891a17dc",
      "sources-historical-seeds.json": "776dfcaa276bc8ae4e6376e904c80006408d52e22eaf6d68f2d379c1a2ba9f44",
    };
    for (const [name, expected] of Object.entries(hashes)) {
      const bytes = readFileSync(new URL(`../shared/dentalCalculator/fixtures/${name}`, import.meta.url));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(expected);
    }
    expect(INSURANCE_RESEARCH.fixtureIntegrity).toEqual(hashes);
    expect(frozenPlans).toHaveLength(8);
    for (const p of frozenPlans) {
      expect(plan(p.id)).toMatchObject({ id: p.id, monthly: p.monthly, familyMonthly: null, seedVerifiedDate: "2026-10-27", seedStatus: "historicalExample" });
      expect(plan(p.id).verificationDate).toBe("2026-12-07");
    }
    expect(DATA_VERSION).toBe(INSURANCE_RESEARCH.dataVersion);
    expect(PROCEDURES).toHaveLength(15);
  });

  it("has ten unique priced illustrations, exactly two separately identified CA additions", () => {
    expect(INSURANCE_PLANS).toHaveLength(10);
    expect(new Set(INSURANCE_PLANS.map(p => p.id)).size).toBe(10);
    expect(INSURANCE_PLANS.filter(p => !frozenPlans.some(f => f.id === p.id)).map(p => p.id)).toEqual(["delta_basic_ca", "humana_complete_ca"]);
    expect(plan("delta_basic_ca")).toMatchObject({ monthly: 32.75, preventive: 1, basic: 0.5, major: 0, cap: 1000, waitBasic: 6, familyMonthly: null });
    expect(plan("humana_complete_ca")).toMatchObject({ monthly: 59.99, preventive: 1, basic: 0.8, major: 0.5, cap: 1250, familyMonthly: null });
    expect(plan("humana_complete_ca").stages?.map(s => s.cap)).toEqual([1250, 1500]);
    for (const p of INSURANCE_PLANS) {
      expect(p.monthly).toBeGreaterThan(0);
      expect(p.market).toBe("retail"); expect(p.availability).toBe("unmatched");
      expect(p.familyMonthly).toBeNull(); expect(p.sourceIds?.length).toBeGreaterThan(0);
      for (const key of ["deductible", "preventive", "basic", "major", "cap", "allowed", "waitBasic", "waitMajor"] as const) expect(Number.isFinite(p[key])).toBe(true);
      expect(evidence(p.id).localQuoteVerified).toBe(false);
      expect(evidence(p.id).canRankAsVerifiedLocalOffer).toBe(false);
    }
  });

  it("keeps six named unpriced candidates as null-bearing metadata, never engine plans", () => {
    expect(UNPRICED_INSURANCE_CANDIDATES).toHaveLength(6);
    expect(new Set(UNPRICED_INSURANCE_CANDIDATES.map(p => p.id)).size).toBe(6);
    for (const candidate of UNPRICED_INSURANCE_CANDIDATES) {
      expect(candidate.engineConfig.name).toBeTruthy();
      expect(candidate.engineConfig.monthly).toBeNull(); expect(candidate.engineConfig.familyMonthly).toBeNull();
      expect(candidate.engineConfig.familyEstimate).toBe(false);
      expect(candidate.canRankAsPricedIllustration).toBe(false); expect(candidate.localQuoteVerified).toBe(false);
      expect(INSURANCE_PLANS.some(p => p.id === candidate.id)).toBe(false);
    }
    const unknown = UNPRICED_INSURANCE_CANDIDATES.find(p => p.id === "cigna_3000_100_candidate")!;
    expect(unknown.engineConfig.basic).toBeNull(); expect(unknown.engineConfig.major).toBeNull(); expect(unknown.engineConfig.cap).toBeNull();
    expect(INSURANCE_RESEARCH.counts).toMatchObject({ seeded_count: 8, added_priced_count: 2, unpriced_count: 6, unique_plan_design_count: 16, local_quotes_verified_count: 0 });
  });

  it("retains prior sources and adds exactly 47 scoped canonical source records", () => {
    expect(RESEARCH_SOURCE_REGISTER).toHaveLength(47);
    const expectedTotal = frozenSources.length + frozenPlans.length + 2 + 47;
    expect(SOURCE_REGISTER).toHaveLength(expectedTotal); expect(sourceIds.size).toBe(expectedTotal);
    expect(SOURCE_REGISTER.filter(s => s.id.startsWith("historical:"))).toHaveLength(frozenSources.length);
    expect(SOURCE_REGISTER.filter(s => s.id.startsWith("insurance:"))).toHaveLength(8);
    expect(sourceIds.has("product:approved")).toBe(true); expect(sourceIds.has("fees:historical")).toBe(true);
    const keys = ["id", "title", "publisher", "url", "checkedDate", "status", "scope", "fields", "assumptions"].sort();
    for (const s of RESEARCH_SOURCE_REGISTER) {
      expect(Object.keys(s).sort()).toEqual(keys); expect(s.id).toMatch(/^[a-z_]+:[\w-]+$/);
      expect(s.url).toMatch(/^https:\/\//); expect(s.checkedDate).toBe("2026-12-07");
      expect(s.scope.length).toBeGreaterThan(5); expect(s.status).not.toBe("verifiedQuote");
      expect(s.assumptions.join(" ")).toMatch(/not current premium verification/);
    }
    expect(RESEARCH_SOURCE_REGISTER.find(s => s.id === "aetna:aetna-consumer-comparison-blocked")).toMatchObject({ status: "missing", fields: [] });
    expect(RESEARCH_SOURCE_REGISTER.find(s => s.id === "delta:delta-s4")!.assumptions.join(" ")).toMatch(/rejectedDifferentDesignAndYear/);
    expect(RESEARCH_SOURCE_REGISTER.find(s => s.id === "renaissance:official-plans-loading")).toMatchObject({ status: "missing", fields: [] });
    for (const p of INSURANCE_PLANS) {
      for (const id of p.sourceIds ?? []) expect(sourceIds.has(id)).toBe(true);
      for (const variant of Object.values(p.byState ?? {})) for (const id of variant.sourceIds ?? []) expect(sourceIds.has(id)).toBe(true);
    }
    visit(INSURANCE_RESEARCH, (key, value) => {
      if (["sourceRecordIds", "sourceIds", "sourceRecordId", "sourceId", "frequencySourceRecordIds"].includes(key)) {
        for (const id of Array.isArray(value) ? value : [value]) expect(canonicalIds.has(id as string)).toBe(true);
      }
    });
  });

  it("scopes CA additions without asserting local quote availability or ranking", () => {
    for (const id of ["delta_basic_ca", "humana_complete_ca"]) {
      expect(plan(id)).toMatchObject({ supportedStates: ["CA"], referenceState: "CA", availability: "unmatched", seedStatus: "sourcedExample" });
    }
    for (const state of ["CA", "NY"]) {
      const scenario = createDefaultScenario(); scenario.state = state;
      const result = calculateScenario(scenario);
      for (const id of ["delta_basic_ca", "humana_complete_ca"]) {
        const row = result.rows.find(r => r.id === `insurance:${id}`)!;
        expect(row.rankingEligible).toBe(false);
        expect(row.years[0].availability).toBe(state === "CA" ? "unmatched" : "ineligible");
        if (state !== "CA") expect(row.years[0].memberCost).toBeNull();
      }
      expect(result.rows.filter(r => r.kind === "insurance").every(r => !r.rankingEligible)).toBe(true);
    }
  });

  it("applies supported public corrections without leaking CA-only exclusions nationally", () => {
    expect(plan("ameritas_lite").categories?.D7140).toBe("major");
    expect(plan("ameritas_lite").familyDeductible).toBeNull(); expect(plan("guardian_starter").familyDeductible).toBeNull();
    expect(plan("aetna").implantCoverageStatus).toBe("verifiedExcluded");
    expect(plan("guardian_starter").implantCoverageStatus).toBe("verifiedExcluded");
    expect(plan("guardian_starter").excludedCodes).toEqual(["D3330", "D4341", "D4910"]);
    for (const id of ["humana_preventive", "humana_bright"]) {
      const p = plan(id);
      expect(p.implantCoverageStatus).toBe("unverified");
      expect(p.byState?.CA.implantCoverageStatus).toBe("verifiedExcluded");
      expect(p.byState?.NY.implantCoverageStatus).toBe("unverified");
      expect(p.byState?.NY.sourceIds?.every(id => sourceIds.has(id))).toBe(true);
    }
    expect(plan("cigna").implantCoverageStatus).toBe("unverified");
    expect(plan("delta").implantCoverageStatus).toBe("unverified");
    expect(plan("renaissance").implantCoverageStatus).toBe("unverified");
  });

  it("implements exact Humana CA month exceptions while retaining unsupported contract terms as cautions", () => {
    expect(evidence("humana_bright").waitingPeriods.basic).toMatchObject({ value: 90, unit: "days" });
    const complete = evidence("humana_complete_ca");
    expect("procedureWaitingPeriods" in complete && complete.procedureWaitingPeriods).toMatchObject({ D4341: { value: 0, unit: "months" }, D4910: { value: 0, unit: "months" } });
    expect(plan("humana_complete_ca").categories).toMatchObject({ D4341: "major", D4910: "major" });
    expect(plan("humana_complete_ca").fieldAssumptions?.join(" ")).toContain("engine applies the documented zero-month waits");
    expect(plan("humana_complete_ca").procedureWaitMonths).toEqual({ D4341: 0, D4910: 0 });
    expect((plan("humana_bright") as unknown as Record<string, unknown>).waitBasicDays).toBeUndefined();
    expect(INSURANCE_RESEARCH.procedureData.procedureEvidence.find(p => p.id === "D2392")!.fees.ci8.status).not.toBe("verifiedExactSchedule");
    expect(INSURANCE_RESEARCH.procedureData.codingConflicts).toHaveLength(1);
  });

  it("overlays truthful public procedure labels and fee-specific cautions without changing any fee", () => {
    const labels: Record<string, string> = {
      D0120: "Periodic exam (established patient)", D6056: "Prefabricated abutment (abutment-supported path)",
      D6065: "Implant-supported ceramic crown (no separate abutment)", D2750: "PFM crown (high noble metal)",
      D3330: "Molar root canal (excludes final restoration)", D4341: "Deep cleaning (4+ teeth per quadrant)",
    };
    for (const original of frozenProcedures) {
      const p = PROCEDURES.find(p => p.id === original.id)!;
      for (const column of ["cash", "pos", "ci8", "ci3"] as const) expect(p[column]).toBe(original[column]);
      expect(p.seedVerifiedDate).toBe("2026-10-27");
      expect(p.publicFeeCaution).toMatch(/national proposal dollars are owner-supplied historical illustrations/);
      expect(p.publicFeeCaution).toMatch(/not a full licensed CDT descriptor audit/);
      expect(p.sourceIds.length).toBeGreaterThan(0);
      for (const id of p.sourceIds) expect(sourceIds.has(id)).toBe(true);
      if (labels[p.id]) expect(p.name).toBe(labels[p.id]);
      if (p.implant) expect(p.publicFeeCaution).toContain("All implant dollar amounts in every column are illustrative");
    }
    expect(PROCEDURES.find(p => p.id === "D2392")!.publicFeeCaution).toMatch(/CI-8 amount is unverified/);
    expect(PROCEDURES.find(p => p.id === "D6065")!.publicFeeCaution).toMatch(/basket needs clinician\/coder confirmation/);
  });

  it("publishes neither private absolute paths nor raw input/package indexes", () => {
    const report = localFile("../docs/dental-calculator/Insurance_and_Fee_Source_Register.md");
    for (const content of [JSON.stringify(INSURANCE_RESEARCH), JSON.stringify(INSURANCE_PLANS), JSON.stringify(SOURCE_REGISTER), report]) {
      expect(content).not.toMatch(/\/home\/|\/tmp\/|file:\/\/|[A-Z]:\\\\|Master_Prompt|underlyingResearchPath|underlyingReportPath|inputFilesRead|readOnlyIndependentPackages/);
    }
    visit(INSURANCE_RESEARCH, (key) => expect(key.toLowerCase()).not.toContain("path"));
    for (const assumption of Object.values(INSURANCE_RESEARCH.globalModelAssumptions)) {
      if ("authority" in assumption) expect(assumption.authority).toMatch(/^Insurance and Fee Source Register/);
    }
    expect(report).toContain("zero verified local quotes");
    expect(report).toContain("engine applies their exact zero-month wait exceptions only to this California design");
  });
});
