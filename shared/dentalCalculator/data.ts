import { US_APP_ONLY_OFFERS, US_BENEFIT_OFFERS, US_EXCLUDED_STATES } from "../usBenefits";
import insuranceSeeds from "./fixtures/insurance-historical-seeds.json";
import procedureSeeds from "./fixtures/procedures-historical-seeds.json";
import sourceSeeds from "./fixtures/sources-historical-seeds.json";
import publicResearch from "./research-public.json";
import type { CareLevel, InsurancePlan, Procedure, SourceRecord } from "./types";

const amount = (price: string) => Number(price.replace(/[^\d.]/g, ""));
const offer = (id: string) => amount(US_BENEFIT_OFFERS.find(p => p.id === id)!.price);
const appOffer = (name: string) => amount(US_APP_ONLY_OFFERS.find(p => p.name === name)!.price);
/** Commercial prices originate in the approved shared website facts. Add-on has one owner here. */
export const PRODUCT = Object.freeze({
  name: "DentaSmart Benefits Plan",
  appIndividualAnnual: appOffer("Complete Care Individual"),
  appFamilyAnnual: appOffer("Complete Care Family"),
  appAdditionalMemberAnnual: 19.99,
  benefitIndividualAnnual: offer("individual-annual"),
  benefitFamilyAnnual: offer("family-annual"),
  benefitIndividualMonthly: offer("individual-monthly"),
  benefitFamilyMonthly: offer("family-monthly"),
  includedFamilyMembers: 4,
  excludedStates: [...US_EXCLUDED_STATES] as readonly string[],
});
export const DATA_VERSION = "2026-12-07-scoped-research-v3";
/** Evidence metadata is deliberately separate from executable InsurancePlan contracts. */
export const INSURANCE_RESEARCH = publicResearch;
export const UNPRICED_INSURANCE_CANDIDATES = publicResearch.unpricedCandidates;
export const RESEARCH_SOURCE_REGISTER: SourceRecord[] = publicResearch.sourceRegister.map(s => ({
  id: s.id, title: s.title, publisher: s.publisher, url: s.url, checkedDate: s.checkedDate,
  status: s.status === "missing" ? "missing" : "sourcedExample", scope: s.scope,
  fields: [...s.fields], assumptions: [...s.assumptions],
}));

type ResearchConfig = Record<string, unknown>;
const historicalIds = new Set(insuranceSeeds.map(p => p.id));
const numeric = (c: ResearchConfig, key: string): number => {
  const value = c[key];
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Missing numeric illustration field: ${key}`);
  return value;
};
const text = (c: ResearchConfig, key: string): string => {
  if (typeof c[key] !== "string") throw new Error(`Missing illustration label: ${key}`);
  return c[key] as string;
};
/**
 * Whitelist the supported engine subset; do not cast research nulls/extra terms into a policy.
 * Unknown premium/share candidates never enter this mapper. Null excluded-major waits alone
 * use the legacy zero sentinel because the documented zero insurer share still excludes major.
 */
function illustration(record: typeof publicResearch.curatedPlans[number]): InsurancePlan {
  const c: ResearchConfig = record.engineConfig;
  const historical = historicalIds.has(record.id);
  const p: InsurancePlan = {
    id: record.id, name: text(c, "name"), short: text(c, "short"), kind: "ppo",
    monthly: numeric(c, "monthly"), familyMonthly: null, familyEstimate: c.familyEstimate === true,
    deductible: numeric(c, "deductible"), familyDeductible: c.familyDeductible === null ? null : numeric(c, "familyDeductible"),
    preventive: numeric(c, "preventive"), basic: numeric(c, "basic"), major: numeric(c, "major"),
    waitBasic: numeric(c, "waitBasic"),
    waitMajor: c.waitMajor === null && c.major === 0 ? 0 : numeric(c, "waitMajor"),
    preventiveCounts: c.preventiveCounts === true, cap: numeric(c, "cap"), allowed: numeric(c, "allowed"),
    publishedType: text(c, "publishedType"), priceBasis: text(c, "priceBasis"), note: text(c, "note"),
    sourceUrl: text(c, "sourceUrl"), seedVerifiedDate: historical ? "2026-10-27" : "2026-12-07",
    seedStatus: historical ? "historicalExample" : "sourcedExample",
    implantCoverageStatus: "unverified", market: "retail", availability: "unmatched",
    // This is source-access freshness, not an applicant premium verification date.
    verificationDate: publicResearch.evidenceRetrievalDates.UTC,
    sourceIds: [...(historical ? [`insurance:${record.id}`] : []), ...record.sourceRecordIds],
    excludedFeeRule: "normal",
    fieldAssumptions: [...record.implementationCompatibility.notes, ...(record.implementationCautions ?? []),
      "Family prices use editable household units, not a published family premium. PPO 65% allowed fees and post-cap continuation are model assumptions.",
      ...(c.waitMajor === null ? ["Major wait is not applicable because major benefits are excluded; zero is an engine sentinel, not immediate major coverage."] : [])],
  };
  for (const key of ["outPreventive", "outBasic", "outMajor"] as const) {
    if (typeof c[key] === "number") p[key] = numeric(c, key);
  }
  for (const key of ["preventiveDeductible", "lifetimeDeductible", "noFamilyDeductibleCap", "noAnnualCap"] as const) {
    if (typeof c[key] === "boolean") p[key] = c[key] as boolean;
  }
  if (c.categories && typeof c.categories === "object") {
    p.categories = {};
    for (const [code, category] of Object.entries(c.categories)) {
      if (category === "preventive" || category === "basic" || category === "major") p.categories[code] = category;
    }
  }
  if (Array.isArray(c.stages)) {
    p.stages = c.stages.map((stage: ResearchConfig) => ({
      cap: numeric(stage, "cap"), basic: numeric(stage, "basic"), major: numeric(stage, "major"),
      ...(typeof stage.outBasic === "number" ? { outBasic: numeric(stage, "outBasic") } : {}),
      ...(typeof stage.outMajor === "number" ? { outMajor: numeric(stage, "outMajor") } : {}),
    }));
  }
  if (Array.isArray(c.supportedStates)) p.supportedStates = c.supportedStates.filter((s): s is string => typeof s === "string");
  if (typeof c.referenceState === "string") p.referenceState = c.referenceState;
  if (record.id === "aetna" || record.id === "guardian_starter" || record.id === "ameritas_lite" || record.id === "delta_basic_ca" || record.id === "humana_complete_ca") {
    p.implantCoverageStatus = "verifiedExcluded";
  }
  if (record.id === "guardian_starter") p.excludedCodes = ["D3330", "D4341", "D4910"];
  if (record.id === "delta_basic_ca" || record.id === "humana_complete_ca") {
    // Restricts illustration scope; never promotes a state advertisement to eligible availability.
    p.referenceState = "CA"; p.supportedStates = ["CA"];
  }
  if (record.id === "humana_complete_ca") {
    // Exact sourced month exceptions only; categories, shares and category waits remain unchanged.
    const waits = c.procedureWaitMonths;
    if (!waits || typeof waits !== "object") throw new Error("Missing Humana Complete CA procedure month waits");
    p.procedureWaitMonths = { D4341: numeric(waits as ResearchConfig, "D4341"), D4910: numeric(waits as ResearchConfig, "D4910") };
    // Only representable calendar-year limits; tooth/quadrant/rolling intervals remain evidence-only.
    p.frequencyLimits = { D0120: 2, D1110: 2, D1120: 2, D4910: 2 };
  }
  if (record.id === "humana_preventive" || record.id === "humana_bright") {
    const ny = record.id === "humana_preventive";
    p.referenceState = "CA";
    // CA exclusions are not national defaults and must not bleed into NY or other states.
    p.implantCoverageStatus = "unverified";
    p.byState = {
      CA: { implantCoverageStatus: "verifiedExcluded", sourceIds: record.sourceRecordIds.filter(id => ny ? ["humana_preventive:H1", "humana_preventive:H3"].includes(id) : ["humana_bright:H1", "humana_bright:H2", "humana_bright:H3"].includes(id)) },
      NY: { monthly: ny ? 19.99 : 21.36, outBasic: 0.5, referenceState: "NY", implantCoverageStatus: "unverified",
        publishedType: "NY starting price", sourceUrl: "https://www.humana.com/dental-insurance/plans-in-new-york",
        priceBasis: `Historical NY advertised starting-price illustration: $${ny ? "19.99" : "21.36"}/month, not a local quote; CA-only exclusions are not inherited.`,
        sourceIds: ny ? ["insurance:humana_preventive", "humana_preventive:H2", "humana_preventive:H4"] : ["insurance:humana_bright", "humana_bright:H4"],
      },
    };
  }
  p.note += " Unmatched retail illustration, not a verified local offer. Exact day/per-code waits, alternate benefits and service history may require policy review; see Sources.";
  return p;
}
/** Ten priced illustrations only; all six candidates stay outside executable/ranking lists. */
export const INSURANCE_PLANS: InsurancePlan[] = publicResearch.curatedPlans.map(illustration);
const procedureLabels: Record<string, string> = {
  D0120: "Periodic exam (established patient)",
  D6056: "Prefabricated abutment (abutment-supported path)",
  D6065: "Implant-supported ceramic crown (no separate abutment)",
  D2750: "PFM crown (high noble metal)",
  D3330: "Molar root canal (excludes final restoration)",
  D4341: "Deep cleaning (4+ teeth per quadrant)",
};
const procedureCodeCautions: Record<string, string> = {
  D0120: "Periodic evaluation for an established patient, not every type of dental exam.",
  D6056: "Prefabricated abutment includes modification and placement; a separately placed abutment requires an abutment-supported crown pathway, subject to clinician/coder review.",
  D6065: "ADA errata states this direct implant-supported crown has no separate abutment. The historical D6010 + D6056 + D6065 basket needs clinician/coder confirmation; no automatic code or price transfer is authorized.",
  D2750: "Porcelain fused to high noble metal; material upgrades and other work may be additional.",
  D3330: "Molar endodontic therapy excludes the final restoration; a crown or other final restoration is separate.",
  D4341: "Scaling/root planing for four or more teeth per quadrant; not a full-mouth flat fee.",
};
export const PROCEDURE_FEE_EVIDENCE = publicResearch.procedureData.procedureEvidence;
/** Only public labels/cautions are overlaid. All four fee columns retain frozen arithmetic. */
export const PROCEDURES: (Procedure & { sourceIds: string[] })[] = (procedureSeeds as Procedure[]).map(p => {
  const evidence = PROCEDURE_FEE_EVIDENCE.find(e => e.id === p.id)!;
  const sourceIds = Array.from(new Set(["fees:historical", ...Object.values(evidence.fees).flatMap(f => f.sourceRecordIds), ...evidence.codeProvenance.sourceRecordIds]));
  const ci8Verified = evidence.fees.ci8.status === "verifiedExactSchedule";
  const ci3Verified = evidence.fees.ci3.status === "verifiedExactSchedule";
  const caution = [
    "Normal/cash and national proposal dollars are owner-supplied historical illustrations, not verified cash quotes or national fee entitlement.",
    ci8Verified ? "CI-8 amount matches its published provider-schedule example, subject to actual provider assignment." : "CI-8 amount is unverified/historical; D2392 is absent from the inspected CI-8 sample and implant dollars are illustrative.",
    ci3Verified ? "CI-3 amount matches its published schedule example, subject to actual provider assignment." : "CI-3 implant dollars are illustrative: the 20% discount rule does not verify the underlying normal fee.",
    ...(p.implant ? ["All implant dollar amounts in every column are illustrative; grafts, scans, sedation, lab charges and other treatment may be extra."] : []),
    procedureCodeCautions[p.id] ?? "Ordinary service label is not a full licensed CDT descriptor or proof of coverage/necessity.",
    "Public nomenclature cross-check only, not a full licensed CDT descriptor audit. Provider quote, extras and separate network participation require confirmation.",
  ];
  return { ...p, name: procedureLabels[p.id] ?? p.name, sourceIds, publicFeeCaution: caution.join(" ") };
});
export const SOURCE_REGISTER: SourceRecord[] = [
  ...sourceSeeds.map((s, i): SourceRecord => ({
    id: `historical:${i + 1}`, title: s.title, publisher: new URL(s.url).hostname,
    url: s.url, checkedDate: "2026-10-27", status: "historicalExample", scope: s.historicalScope,
    fields: [], assumptions: ["Historical reference only; not independently reverified for this implementation."],
  })),
  ...(insuranceSeeds as InsurancePlan[]).map((p): SourceRecord => ({
    id: `insurance:${p.id}`, title: p.name, publisher: new URL(p.sourceUrl).hostname,
    url: p.sourceUrl, checkedDate: p.seedVerifiedDate, status: p.seedStatus,
    scope: p.priceBasis, fields: ["historical premium", "historical benefit design"],
    assumptions: ["Illustrative October 2026 example, not a live/local/group offer.", p.note,
      "PPO allowed fees default to 65% of normal fees; this is an editable modeling assumption."],
  })),
  { id: "product:approved", title: "Approved December product facts", publisher: "DentaSmart", checkedDate: "2026-12-06", status: "sourcedExample", scope: "Approved retail memberships; not an insurance quote", fields: ["membership", "eligibility"], assumptions: ["Dentist fees are additional. Family eligibility requires confirmation."] },
  { id: "fees:historical", title: "Historical procedure budgeting examples", publisher: "Historical source packet", checkedDate: "2026-10-27", status: "historicalExample", scope: "National proposal and provider-specific sample schedules", fields: ["cash", "pos", "ci8", "ci3"], assumptions: ["Not a live quote. Exact assigned schedule/provider quote takes precedence; extras may apply.", "Implant fees and several normal fees are illustrative; no unverified specialist exception is applied."] },
  ...RESEARCH_SOURCE_REGISTER,
];
export const CARE_OPTIONS: { id: CareLevel; label: string; description: string }[] = [
  { id: "none", label: "No planned visits", description: "Plan fees only; not advice to skip routine care." },
  { id: "routine", label: "Checkups only", description: "Two exams, two age-appropriate cleanings and one four-bitewing set." },
  { id: "light", label: "A little care", description: "Checkups plus one two-surface back-tooth filling." },
  { id: "moderate", label: "Moderate care", description: "Checkups plus a molar root canal and PFM crown." },
  { id: "extensive", label: "Major care", description: "Exams, bitewings, deep cleaning, maintenance, root canal and two crowns." },
];
export const US_STATES: { code: string; name: string }[] = [
  ["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"],
].map(([code, name]) => ({ code, name }));
