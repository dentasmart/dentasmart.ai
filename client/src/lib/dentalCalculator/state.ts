import { z } from "zod";
import { calculateScenario, createDefaultScenario } from "@shared/dentalCalculator";
import { DATA_VERSION, INSURANCE_PLANS, PROCEDURES, US_STATES } from "@shared/dentalCalculator/data";
import type { CalculatorDocument, CalculatorSnapshot, CalculatorView, ScenarioInputs, ValidationResult } from "@shared/dentalCalculator/types";

export const MAX_JSON_BYTES = 2 * 1024 * 1024;
export const MAX_SHARE_CHARACTERS = 12_000;
export const BROWSER_SAVE_KEY = "dentasmart.calculator.explicit.v2";
export const AUTOSAVE_KEY = "dentasmart.calculator.autosave.v2";
export const SHARE_PRIVACY_CAUTION = "This link contains care and budget assumptions. It is not encrypted. Anyone with the link can read them. Do not include private records, names or confidential employer information; use a local JSON file instead.";
type Parsed = { ok: true; document: CalculatorDocument; migrationNotes: string[] } | { ok: false; errors: string[] };
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const bytes = (value: string) => new TextEncoder().encode(value).byteLength;
const finite = (min: number, max: number) => z.number().finite().min(min).max(max);
const money = finite(0, 10_000_000);
const pct = finite(0, 100);
const fraction = finite(0, 1);
const integer = (min: number, max: number) => finite(min, max).int();
const care = z.enum(["none", "routine", "light", "moderate", "extensive"]);
const category = z.enum(["preventive", "basic", "major"]);
const code = z.string().refine(value => PROCEDURES.some(p => p.id === value), "Unknown procedure code");
const plan = z.string().refine(value => INSURANCE_PLANS.some(p => p.id === value), "Unknown insurance plan ID");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, "Invalid source date");
const safeText = z.string().max(300).refine(value => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), "Control characters are not allowed");
const identifier = z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/).refine(value => !["__proto__", "prototype", "constructor"].includes(value), "Reserved identifier");
const https = z.string().max(2048).refine(value => {
  try { const url = new URL(value); return url.protocol === "https:" && !!url.hostname && !url.username && !url.password && !/[\s\\\u0000-\u001f]/.test(value); } catch { return false; }
}, "Source URL must be an absolute HTTPS URL without credentials");
const procedure = z.object({ code, quantity: integer(0, 1000), month: integer(1, 12).optional(), visitId: identifier.optional(), normalFee: money.optional(), benefitFee: money.optional(), category: category.optional() }).strict();
const member = z.object({ id: identifier, age: integer(0, 120), care, customProcedures: z.array(procedure).max(200).optional(), futureCare: z.array(care).max(4).optional() }).strict();
const byCode = <T extends z.ZodType>(schema: T) => z.record(code, schema);
const policyStage = z.object({ cap: money, basic: fraction, major: fraction, outBasic: fraction.optional(), outMajor: fraction.optional() }).strict();
const policy = z.object({
  name: safeText.optional(), monthly: money.nullable().optional(), familyMonthly: money.nullable().optional(),
  deductible: money.optional(), familyDeductible: money.nullable().optional(), preventive: fraction.optional(), basic: fraction.optional(), major: fraction.optional(),
  outPreventive: fraction.optional(), outBasic: fraction.optional(), outMajor: fraction.optional(), cap: money.optional(), noAnnualCap: z.boolean().optional(), allowed: fraction.optional(),
  waitBasic: integer(0, 120).optional(), waitMajor: integer(0, 120).optional(), preventiveCounts: z.boolean().optional(), preventiveDeductible: z.boolean().optional(), lifetimeDeductible: z.boolean().optional(), noFamilyDeductibleCap: z.boolean().optional(),
  procedureWaitMonths: byCode(integer(0, 120)).optional(),
  implantCoverageStatus: z.enum(["verifiedIncluded", "verifiedExcluded", "verifiedExcludedInHistoricalDesign", "unverified"]).optional(), familyEstimate: z.boolean().optional(), excludedFeeRule: z.enum(["normal", "allowed"]).optional(),
  categories: byCode(category).optional(), frequencyLimits: byCode(integer(0, 1000)).optional(), lifetimeLimits: byCode(money).optional(), sourceUrl: https.optional(), sourceDate: date.optional(), verified: z.boolean().optional(),
  stages: z.array(policyStage).min(1).max(5).optional(),
}).strict().superRefine((value, context) => {
  if (value.verified && (!value.sourceUrl || !value.sourceDate)) context.addIssue({ code: "custom", message: "Verified policy overrides require sourceUrl and sourceDate" });
});
const mix = z.object({ none: pct, routine: pct, light: pct, moderate: pct, extensive: pct }).strict();
const schema = z.object({
  audience: z.enum(["household", "employer"]), country: z.enum(["US", "other"]), state: z.string().refine(value => US_STATES.some(state => state.code === value), "Unknown US state code"),
  household: z.object({ family: z.boolean(), members: z.array(member).min(1).max(20).refine(members => new Set(members.map(m => m.id)).size === members.length, "Member IDs must be unique"), coverage: z.enum(["none", "workplace", "selfBought"]), employerPremiumPercent: pct, employerMembershipPercent: pct }).strict().refine(value => value.family || value.members.length === 1, "An individual membership must contain exactly one person"),
  workforce: z.object({ employees: integer(0, 1_000_000), enrollmentPercent: pct, familyPercent: pct, familySize: integer(2, 20), familyAges: z.array(integer(0, 120)).min(2).max(20), careMix: mix,
    insuranceContributionIndividualPercent: pct, insuranceContributionFamilyPercent: pct, membershipContributionPercent: pct, insuranceSupportMode: z.enum(["percent", "dollars"]), insuranceIndividualMonthlyHelp: money, insuranceFamilyMonthlyHelp: money,
    asoMonthlyPerLife: money, employeeMonthlyContribution: money, allowanceMode: z.enum(["equalBudget", "custom"]), customAllowance: money, allowanceGrowthPercent: pct, eligibilityConfirmed: z.boolean(),
  }).strict().refine(value => value.familyAges.length === value.familySize, "Family ages must match family size"),
  funding: z.enum(["none", "insured", "selfInsured"]), currentPlanId: plan, currentPolicyYear: integer(1, 100), waitingPeriodsFinished: z.boolean(), neededMonth: integer(1, 12),
  policyOverrides: z.record(plan, policy), allowedFeeOverrides: z.record(plan, byCode(money)), deductibleAlreadyMet: money, lifetimeDeductibleAlreadyMet: money,
  benefitBilling: z.enum(["annual", "monthly"]), feeSchedule: z.enum(["national", "sample8", "sample3"]), benefitNetwork: z.enum(["unknown", "participating", "nonparticipating"]), insuranceNetwork: z.enum(["unknown", "participating", "nonparticipating"]),
  benefitFullFamilyQuote: z.object({ annual: money.positive(), sourceUrl: https, sourceDate: date }).strict().nullable(),
  growth: z.object({ premiumPercent: pct, treatmentPercent: pct, membershipPercent: pct, capPercent: pct }).strict(), aiWhatIf: z.object({ enabled: z.boolean(), reductionPercent: integer(0, 20) }).strict(),
}).strict();
const optionId = z.string().refine(value => ["baseline", "benefit", "app", "current-app", "benefit-budget", "custom-hmo"].includes(value) || (value.startsWith("insurance:") && INSURANCE_PLANS.some(p => `insurance:${p.id}` === value)), "Unknown selected option ID");
const viewSchema = z.object({ screen: z.enum(["answers", "comparison"]), selectedOptionId: optionId, perspective: z.enum(["member", "employer", "combined"]) }).strict();
const defaultView: CalculatorView = { screen: "answers", selectedOptionId: "benefit", perspective: "member" };

/** Inspect before cloning/merging: no prototype setters, accessors, cycles, exotic objects or hidden keys. */
function inspect(raw: unknown): string | null {
  const seen = new Set<object>(); let nodes = 0;
  function walk(value: unknown, depth: number): void {
    if (++nodes > 150_000 || depth > 24) throw new Error("Scenario is too complex");
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Numbers must be finite");
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return;
    if (typeof value !== "object") throw new Error("Only JSON values are allowed");
    if (seen.has(value)) throw new Error("Cyclic or repeated object references are not supported");
    seen.add(value);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null && !Array.isArray(value)) throw new Error("Non-plain objects are not allowed");
    if (Array.isArray(value) && prototype !== Array.prototype) throw new Error("Non-plain arrays are not allowed");
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || ["__proto__", "prototype", "constructor"].includes(key)) throw new Error("Dangerous object key rejected");
      if (Array.isArray(value) && key === "length") continue;
      if (Array.isArray(value) && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length)) throw new Error("Unknown array property rejected");
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if (!descriptor.enumerable || !Object.hasOwn(descriptor, "value")) throw new Error("Accessors and hidden fields are not allowed");
      walk(descriptor.value, depth + 1);
    }
  }
  try { walk(raw, 0); if (bytes(JSON.stringify(raw)) > MAX_JSON_BYTES) return "Scenario exceeds the 2 MB limit"; return null; } catch (error) { return error instanceof Error ? error.message : "Invalid scenario"; }
}
function merge(base: unknown, input: unknown): unknown {
  if (!object(base) || !object(input)) return input;
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(input)) result[key] = Object.hasOwn(base, key) ? merge(base[key], value) : value;
  return result;
}
function issues(error: z.ZodError): string[] { return error.issues.map(issue => `${issue.path.join(".") || "scenario"}: ${issue.message}`).slice(0, 30); }
const legacyKeys = new Set(["audience", "country", "state", "family", "familySize", "familyAges", "members", "age", "care", "careLevel", "coverage", "funding", "currentPlanId", "planId", "currentPlan", "benefitBilling", "billing", "feeSchedule", "benefitNetwork", "insuranceNetwork", "waitingPeriodsFinished", "currentPolicyYear", "neededMonth", "policyOverrides", "allowedFeeOverrides", "benefitFullFamilyQuote", "growth", "workforce", "aiWhatIf", "deductibleAlreadyMet", "lifetimeDeductibleAlreadyMet", "household", "employerPremiumPercent", "employerMembershipPercent", "employerMonthlyHelp", "employerHelp", "employerPremiumHelp", "employerPremiumDollars", "fullMonthlyPremium", "monthlyPremium", "premiumSupportMode", "aiImportance", "aiWeight", "aiSavingsPercent", "aiEnabled", "benefitFamilyUnlimited", "unlimitedFamily", "appIndividualPrice", "appFamilyPrice", "benefitIndividualPrice", "benefitFamilyPrice", "monthlyEquivalent"]);
const legacyOnly = Array.from(legacyKeys).filter(key => !Object.hasOwn(schema.shape, key));
function migrate(raw: Record<string, unknown>): { value: Record<string, unknown>; notes: string[]; errors: string[] } {
  const errors = Object.keys(raw).filter(key => !legacyKeys.has(key)).map(key => `Unknown legacy field: ${key}`);
  const value: Record<string, unknown> = {}; const notes: string[] = ["Migrated legacy inputs to version 2; review coverage, contributions and eligibility before relying on this comparison."];
  for (const key of Object.keys(schema.shape)) if (Object.hasOwn(raw, key)) value[key] = raw[key];
  const audience = raw.audience === "employer" ? "employer" : "household";
  const defaults = createDefaultScenario(audience);
  const household: Record<string, unknown> = object(raw.household) ? { ...raw.household } : { ...defaults.household };
  if (Object.hasOwn(raw, "family")) household.family = raw.family;
  if (Object.hasOwn(raw, "members")) household.members = raw.members;
  if (!Object.hasOwn(raw, "members") && !object(raw.household) && ["age", "care", "careLevel", "familySize", "familyAges"].some(key => Object.hasOwn(raw, key))) {
    const count = raw.family === true ? raw.familySize ?? (Array.isArray(raw.familyAges) ? raw.familyAges.length : 4) : 1;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > 20) errors.push("Legacy family size must be an integer from 1 to 20");
    else {
      const ages = raw.familyAges;
      if (ages !== undefined && (!Array.isArray(ages) || ages.length !== count)) errors.push("Legacy family ages must match family size");
      household.members = Array.from({ length: count }, (_, i) => ({ id: `member-${i + 1}`, age: Array.isArray(ages) ? ages[i] : i === 0 ? raw.age ?? 40 : 38, care: raw.care ?? raw.careLevel ?? "routine" }));
    }
  }
  for (const key of ["coverage", "employerPremiumPercent", "employerMembershipPercent"]) if (Object.hasOwn(raw, key)) household[key] = raw[key];
  value.household = household;
  if (Object.hasOwn(raw, "planId") || Object.hasOwn(raw, "currentPlan")) value.currentPlanId = raw.planId ?? raw.currentPlan;
  if (Object.hasOwn(raw, "billing")) value.benefitBilling = raw.billing;
  const dollarKeys = ["employerMonthlyHelp", "employerHelp", "employerPremiumHelp", "employerPremiumDollars"].filter(key => Object.hasOwn(raw, key));
  if (dollarKeys.length > 1) errors.push("Multiple legacy dollar-support fields are ambiguous");
  if (dollarKeys.length) {
    const help = raw[dollarKeys[0]];
    if (typeof help !== "number" || !Number.isFinite(help) || help < 0 || help > 100_000_000) errors.push("Legacy monthly employer help must be a finite nonnegative dollar amount");
    else {
      const selected = value.currentPlanId ?? defaults.currentPlanId;
      const candidate = object(raw.policyOverrides) ? raw.policyOverrides[String(selected)] : undefined;
      const overrides: Record<string, unknown> = object(candidate) ? candidate : {};
      const isFamily = household.family === true;
      const premium = raw.fullMonthlyPremium ?? raw.monthlyPremium ?? (isFamily ? overrides.familyMonthly : overrides.monthly);
      // Do not infer a full premium from a different era's retail example or estimate family premiums.
      if (typeof premium === "number" && Number.isFinite(premium) && premium > 0 && premium <= 100_000_000) {
        household.employerPremiumPercent = Math.min(100, Math.max(0, help / premium * 100));
        notes.push(`Converted legacy monthly employer help of $${help} using the supplied full monthly premium of $${premium}; percentage precision preserved.`);
      } else {
        household.employerPremiumPercent = 0;
        notes.push("REVIEW REQUIRED: legacy dollar employer help had no valid full premium. No subsidy was inferred; re-enter the employer contribution.");
      }
    }
  }
  for (const key of ["fullMonthlyPremium", "monthlyPremium"]) if (Object.hasOwn(raw, key) && (typeof raw[key] !== "number" || !Number.isFinite(raw[key]) || (raw[key] as number) < 0 || (raw[key] as number) > 100_000_000)) errors.push(`Invalid legacy ${key}`);
  for (const key of ["aiImportance", "aiWeight", "aiSavingsPercent"]) if (Object.hasOwn(raw, key)) {
    if (typeof raw[key] !== "number" || !Number.isFinite(raw[key]) || (raw[key] as number) < 0 || (raw[key] as number) > 100) errors.push(`Invalid legacy ${key}`);
    notes.push("Old AI preference/importance was not converted to clinical savings. The base case assumes 0% AI savings.");
    if (!Object.hasOwn(raw, "aiWhatIf")) value.aiWhatIf = { enabled: false, reductionPercent: 10 };
  }
  for (const key of ["benefitFamilyUnlimited", "unlimitedFamily", "aiEnabled"]) if (Object.hasOwn(raw, key) && typeof raw[key] !== "boolean") errors.push(`Invalid legacy ${key}`);
  if (household.family === true || raw.benefitFamilyUnlimited === true || raw.unlimitedFamily === true) notes.push("REVIEW REQUIRED: Benefit family pricing covers up to four total people. Old all-family pricing is not a verified quote; a larger family needs a current full-family quote with provenance.");
  if (["appIndividualPrice", "appFamilyPrice", "benefitIndividualPrice", "benefitFamilyPrice", "monthlyEquivalent"].some(key => Object.hasOwn(raw, key))) {
    for (const key of ["appIndividualPrice", "appFamilyPrice", "benefitIndividualPrice", "benefitFamilyPrice", "monthlyEquivalent"]) if (Object.hasOwn(raw, key) && (typeof raw[key] !== "number" || !Number.isFinite(raw[key]) || (raw[key] as number) < 0)) errors.push(`Invalid legacy ${key}`);
    notes.push("Legacy standard retail prices/monthly equivalents were replaced by current product configuration. Monthly Benefit billing has no 12-month commitment; comparisons assume 12 months of use. Explicit verified full-family quotes retain their source and date.");
  }
  if (object(raw.benefitFullFamilyQuote)) notes.push("Preserved the explicitly supplied full-family quote with its source URL and date; confirm it remains valid.");
  if (Object.hasOwn(raw, "premiumSupportMode") && !["percent", "dollars"].includes(String(raw.premiumSupportMode))) errors.push("Invalid legacy premiumSupportMode");
  if (raw.premiumSupportMode === "dollars" && !dollarKeys.length) errors.push("Legacy dollar-support mode needs an explicit monthly help amount; it cannot be interpreted as a percentage");
  return { value, notes: Array.from(new Set(notes)), errors };
}
/** Partial current inputs receive complete engine defaults; malformed/unknown fields are never discarded. */
export function normalizeScenario(raw: unknown): ValidationResult {
  const problem = inspect(raw);
  if (problem) return { ok: false, errors: [problem], migrationNotes: [] };
  if (!object(raw)) return { ok: false, errors: ["Scenario must be an object"], migrationNotes: [] };
  const legacy = legacyOnly.some(key => Object.hasOwn(raw, key));
  const migrated = legacy ? migrate(raw) : { value: raw, notes: [], errors: [] };
  if (migrated.errors.length) return { ok: false, errors: migrated.errors, migrationNotes: migrated.notes };
  const defaults = createDefaultScenario(migrated.value.audience === "employer" ? "employer" : "household");
  const result = schema.safeParse(merge(defaults, migrated.value));
  return result.success ? { ok: true, scenario: result.data, errors: [], migrationNotes: migrated.notes } : { ok: false, errors: issues(result.error), migrationNotes: migrated.notes };
}
export function createDocument(scenario: ScenarioInputs, view: Partial<CalculatorView> = {}): CalculatorDocument {
  const problem = inspect(scenario) ?? inspect(view);
  if (problem) throw new Error(problem);
  const parsed = schema.safeParse(scenario); const parsedView = viewSchema.safeParse({ ...defaultView, perspective: scenario.audience === "employer" ? "employer" : "member", ...view });
  if (!parsed.success) throw new Error(issues(parsed.error).join("; "));
  if (!parsedView.success) throw new Error(issues(parsedView.error).join("; "));
  return { version: 2, dataVersion: DATA_VERSION, scenario: parsed.data, view: parsedView.data };
}
export function parseScenarioDocument(text: string): Parsed {
  if (typeof text !== "string" || bytes(text) > MAX_JSON_BYTES) return { ok: false, errors: ["JSON must be text no larger than 2 MB"] };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, errors: ["Invalid JSON file"] }; }
  const problem = inspect(raw);
  if (problem || !object(raw)) return { ok: false, errors: [problem ?? "Document must be an object"] };
  if (Object.hasOwn(raw, "version") && raw.version !== 1 && raw.version !== 2) return { ok: false, errors: ["Unsupported calculator document version"] };
  if (raw.version === 2) {
    const result = z.object({ version: z.literal(2), dataVersion: z.string().min(1).max(120), scenario: schema, view: viewSchema }).strict().safeParse(raw);
    if (!result.success) return { ok: false, errors: issues(result.error) };
    const notes = result.data.dataVersion === DATA_VERSION ? [] : [`Saved data version ${result.data.dataVersion}; calculations now use ${DATA_VERSION}. Review changed source assumptions.`];
    return { ok: true, document: { ...result.data, dataVersion: DATA_VERSION }, migrationNotes: notes };
  }
  let input: unknown = raw; let view: unknown = undefined;
  if (object(raw.state) || Object.hasOwn(raw, "scenario")) {
    const allowed = new Set(["version", "dataVersion", "state", "scenario", "view"]);
    const unknown = Object.keys(raw).filter(key => !allowed.has(key));
    if (unknown.length || (object(raw.state) && Object.hasOwn(raw, "scenario"))) return { ok: false, errors: ["Unknown or ambiguous legacy wrapper fields"] };
    input = raw.scenario ?? raw.state; view = raw.view;
  } else if (raw.version === 1) { input = { ...raw }; delete (input as Record<string, unknown>).version; }
  const normalized = normalizeScenario(input);
  if (!normalized.ok || !normalized.scenario) return { ok: false, errors: normalized.errors };
  try {
    const parsedView = view === undefined ? {} : viewSchema.parse(view);
    return { ok: true, document: createDocument(normalized.scenario, parsedView), migrationNotes: normalized.migrationNotes.length ? normalized.migrationNotes : ["Imported unversioned/legacy inputs; review the migrated defaults."] };
  } catch (error) { return { ok: false, errors: [error instanceof Error ? error.message : "Invalid view preferences"] }; }
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) { Object.freeze(value); for (const child of Object.values(value)) freeze(child); }
  return value;
}
export function makeSnapshot(document: CalculatorDocument, createdAt = new Date().toISOString()): CalculatorSnapshot {
  const problem = inspect(document);
  if (problem) throw new Error(problem);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(createdAt) || !Number.isFinite(Date.parse(createdAt))) throw new Error("Invalid snapshot date");
  const parsed = parseScenarioDocument(JSON.stringify(document));
  if (!parsed.ok) throw new Error(parsed.errors.join("; "));
  const copy = clone(parsed.document);
  const base = calculateScenario(copy.scenario, "base");
  const whatIf = copy.scenario.aiWhatIf.enabled ? calculateScenario(copy.scenario, "aiWhatIf") : null;
  return freeze({ createdAt, document: copy, base, whatIf });
}
export function exportScenarioJson(document: CalculatorDocument): string {
  const problem = inspect(document);
  if (problem) throw new Error(problem);
  const parsed = parseScenarioDocument(JSON.stringify(document));
  if (!parsed.ok) throw new Error(parsed.errors.join("; "));
  return JSON.stringify(parsed.document, null, 2);
}
function save(key: string, document: CalculatorDocument): { ok: boolean; error?: string } {
  try { globalThis.localStorage.setItem(key, exportScenarioJson(document)); return { ok: true }; }
  catch { return { ok: false, error: "Browser storage is unavailable or full. Download a scenario JSON file as a backup." }; }
}
function restore(key: string): Parsed {
  try { const text = globalThis.localStorage.getItem(key); return text === null ? { ok: false, errors: ["No saved scenario was found in this browser"] } : parseScenarioDocument(text); }
  catch { return { ok: false, errors: ["Browser storage is unavailable. Open a saved JSON file instead."] }; }
}
export const saveInBrowser = (document: CalculatorDocument) => save(BROWSER_SAVE_KEY, document);
export const restoreFromBrowser = (): Parsed => restore(BROWSER_SAVE_KEY);
export const saveAutosave = (document: CalculatorDocument) => save(AUTOSAVE_KEY, document);
export const restoreAutosave = (): Parsed => restore(AUTOSAVE_KEY);
/** Call only for an explicit Start over action, never during import, autosave or persona switching. */
export function clearBrowserScenario(): void { for (const key of [BROWSER_SAVE_KEY, AUTOSAVE_KEY]) { try { globalThis.localStorage.removeItem(key); } catch { /* Storage can be blocked; reset runtime state in the caller regardless. */ } } }
export function createShareLink(document: CalculatorDocument, baseUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "https:" || url.username || url.password || /[\s\\\u0000-\u001f]/.test(baseUrl)) return { ok: false, error: "Use an absolute HTTPS calculator URL without credentials." };
    const parsed = parseScenarioDocument(exportScenarioJson(document));
    if (!parsed.ok) return { ok: false, error: parsed.errors.join("; ") };
    const shared = clone(parsed.document);
    // Free-text identifiers and policy labels are unnecessary to reproduce the calculation.
    shared.scenario.household.members.forEach((person, i) => {
      person.id = `member-${i + 1}`;
      const visits = new Map<string, string>();
      person.customProcedures?.forEach(use => {
        if (use.visitId) { if (!visits.has(use.visitId)) visits.set(use.visitId, `visit-${visits.size + 1}`); use.visitId = visits.get(use.visitId)!; }
      });
    });
    for (const override of Object.values(shared.scenario.policyOverrides)) delete override.name;
    const sources = [shared.scenario.benefitFullFamilyQuote?.sourceUrl, ...Object.values(shared.scenario.policyOverrides).map(p => p.sourceUrl)].filter((value): value is string => !!value);
    if (sources.some(source => { const parsed = new URL(source); return !!parsed.search || !!parsed.hash; })) return { ok: false, error: "Quote/source URLs with query strings or fragments may contain private tokens. Use a local JSON download instead of a share link." };
    const fragment = `ds-calc=${encodeURIComponent(JSON.stringify(shared))}`;
    if (fragment.length + 1 > MAX_SHARE_CHARACTERS) return { ok: false, error: "This scenario is too large for a reliable share link (12,000 characters). Download and share the scenario JSON file instead." };
    // Never carry tracking, private query parameters or an old fragment into the share URL.
    url.search = ""; url.hash = fragment;
    return { ok: true, url: url.toString() };
  } catch { return { ok: false, error: "Unable to create a safe share link. Download the scenario JSON file instead." }; }
}
export function readShareFragment(fragment: string): Parsed {
  if (typeof fragment !== "string" || fragment.length > MAX_SHARE_CHARACTERS) return { ok: false, errors: ["Share link exceeds 12,000 characters. Open the scenario JSON file instead."] };
  const value = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  if (!value.startsWith("ds-calc=")) return { ok: false, errors: ["No calculator scenario in this fragment"] };
  try { return parseScenarioDocument(decodeURIComponent(value.slice(8))); } catch { return { ok: false, errors: ["Invalid share-link encoding"] }; }
}
export function downloadBlob(blob: Blob, name: string): { url: string } {
  const url = URL.createObjectURL(blob);
  try {
    const anchor = globalThis.document.createElement("a"); anchor.href = url; anchor.download = name.replace(/[\\/\u0000-\u001f]/g, "_"); anchor.rel = "noopener";
    globalThis.document.body.appendChild(anchor); anchor.click(); anchor.remove();
  } catch { /* The caller can always show the returned object URL as its manual Open/Download link. */ }
  // Caller owns URL.revokeObjectURL after the fallback link is no longer needed.
  return { url };
}
