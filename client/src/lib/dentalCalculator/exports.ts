import { buildSavingsBridge } from "@shared/dentalCalculator";
import { INSURANCE_PLANS, SOURCE_REGISTER } from "@shared/dentalCalculator/data";
import type { CalculatorSnapshot, ComparisonResult, ComparisonRow, PlanYearResult } from "@shared/dentalCalculator/types";

export const moneyText = (value: number | null | undefined): string => value == null ? "Unknown / not priced" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
export function fiveYearTotal(row: ComparisonRow | undefined, key: "memberCost" | "employerCost" | "combinedCost"): number | null {
  if (!row || row.years.length !== 5 || row.years.some(year => !year.priced || year[key] === null)) return null;
  return row.years.reduce((sum, year) => sum + year[key]!, 0);
}
export function exportSelection(snapshot: CalculatorSnapshot, result: ComparisonResult = snapshot.base) {
  const baseline = result.rows.find(row => row.id === result.baselineId);
  const selected = result.rows.find(row => row.id === snapshot.document.view.selectedOptionId) ?? result.rows.find(row => row.id === result.recommendation.optionId);
  const before = baseline?.years[0]; const after = selected?.years[0];
  const comparable = !!(before?.priced && after?.priced && after.availability === "eligible");
  const bridge = comparable && before && after ? buildSavingsBridge(before, after) : null;
  const perspective = snapshot.document.view.perspective;
  const key: "memberCost" | "employerCost" | "combinedCost" = perspective === "employer" ? "employerCost" : perspective === "combined" ? "combinedCost" : "memberCost";
  const savings = comparable && before && after && before[key] != null && after[key] != null ? before[key]! - after[key]! : null;
  const headline = savings === null ? "Check inputs before comparing savings" : Math.abs(savings) < 0.005 ? "About the same cost" : savings > 0 ? `Estimated annual savings: ${moneyText(savings)}` : `Estimated added annual cost: ${moneyText(-savings)}`;
  return { baseline, selected, before, after, bridge, savings, headline, perspective, key };
}
export const YEAR_FIELDS: { key: keyof PlanYearResult; label: string }[] = [
  { key: "fullInsurancePremium", label: "Full insurance premium" }, { key: "membership", label: "DentaSmart membership" },
  { key: "patientTreatment", label: "Patient dentist bills before employer allowance" }, { key: "insurerOrPlanPaidClaims", label: "Insurer / employer-plan payments" }, { key: "ASO", label: "ASO administration" },
  { key: "employerPremiumSupport", label: "Employer premium support" }, { key: "employerMembershipSupport", label: "Employer membership support" }, { key: "employeePlanContribution", label: "Employee plan contribution" },
  { key: "careAllowanceAvailable", label: "Care allowance available" }, { key: "careAllowanceUsed", label: "Care allowance used" }, { key: "careAllowanceUnused", label: "Care allowance unused" },
  { key: "memberCost", label: "Members / employees and families total" }, { key: "employerCost", label: "Employer total" }, { key: "combinedCost", label: "Together total" },
];
export const PAYMENT_NOTES = [
  "DentaSmart Benefits Plan is a discount membership, not insurance. Members pay participating dentists directly; membership does not pay claims. There is no cap on applicable discount use, not unlimited free treatment.",
  "App-only has no treatment-payment benefit or discount network. Current insurance + app keeps the same policy and network; the app does not change covered claims in the base case.",
  "Care allowances are modeled employer help and may arrive after the member pays. They change who pays, not total treatment expense. This model does not establish a reimbursement or tax arrangement.",
  "Before care: verify the exact network, participation, accepting-new-patient status, needed procedures, written fees, excluded extras and reimbursement timing. Unknown participation assumes a participating scenario, not a verified match.",
];
export function eligibilityNotes(snapshot: CalculatorSnapshot): string[] {
  const input = snapshot.document.scenario;
  return [
    `Geography: ${input.country === "US" ? `United States, ${input.state}` : "outside the United States"}. State selection is not a local quote or proof of eligibility.`,
    input.country !== "US" ? "US care fees and insurance estimates are not local international estimates. App membership information is in USD; local treatment totals are unknown." : ["UT", "VT", "WA"].includes(input.state) ? "DentaSmart Benefits Plan is unavailable in Utah, Vermont and Washington; this does not block app-only use." : "Benefit availability remains subject to eligible US membership and exact office participation. Utah, Vermont and Washington are excluded.",
    `Benefit network: ${input.benefitNetwork}; insurance network: ${input.insuranceNetwork}. These are independent assumptions.`,
    `Household: ${input.household.members.length} people; ${input.household.family ? "family membership" : "individual membership"}. Employer family size: ${input.workforce.familySize}. Benefit standard family pricing includes up to four total people; additional members need a verified full-family quote.`,
    `Benefit billing: ${input.benefitBilling === "monthly" ? "monthly with no 12-month commitment; comparisons assume 12 months of use" : "annual payment once per full 12-month planning year"}. App-only is annual.`,
    input.audience === "employer" ? `Employer eligibility confirmed: ${input.workforce.eligibilityConfirmed ? "yes (user declaration, not independently verified)" : "no; rollout eligibility must be reviewed"}. ${input.workforce.employees} eligible employees; ${input.workforce.enrollmentPercent}% enrollment; ${input.workforce.familyPercent}% family memberships.` : `Current coverage: ${input.household.coverage}; employer premium help ${input.household.employerPremiumPercent}%; employer membership help ${input.household.employerMembershipPercent}%.`,
    "Loaded insurance rows are sourced/historical examples unless matched to an actual verified quote. Retail examples are not live group offers, enrollment confirmation or a substitute for policy terms.",
    "Planning estimates, not guaranteed prices, medical savings, HSA/FSA eligibility or tax advice. Five years are independently modeled full planning years, not partial-calendar-year benefits.",
  ];
}
/** Quote every field and neutralize formula prefixes, including prefixes hidden after whitespace/BOM. */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "Unknown / not priced" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (typeof value !== "number" && /^[\s\uFEFF]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export function exportCsv(snapshot: CalculatorSnapshot): string {
  const rows: unknown[][] = [["record", "case", "option_id", "option_name", "year", "field", "value", "unit_or_scope", "status", "source_ids"]];
  const add = (record: string, field: string, value: unknown, opts: { result?: ComparisonResult; row?: ComparisonRow; year?: PlanYearResult; unit?: string; status?: string } = {}) => {
    rows.push([record, opts.result?.caseType ?? "metadata", opts.row?.id ?? "", opts.row?.name ?? "", opts.year?.year ?? "", field, value, opts.unit ?? "", opts.status ?? (opts.year ? `${opts.year.availability}; ${opts.year.priceStatus}; ${opts.year.priced ? "priced" : "NOT PRICED"}` : ""), opts.year?.sourceIds.join("; ") ?? opts.row?.sourceIds.join("; ") ?? ""]);
  };
  add("metadata", "documentVersion", snapshot.document.version);
  add("metadata", "dataVersion", snapshot.document.dataVersion);
  add("metadata", "engineDataVersion", snapshot.base.dataVersion);
  add("metadata", "createdAt", snapshot.createdAt);
  add("metadata", "currency", "USD");
  add("metadata", "planningPeriod", "Each result assumes 12 months of use; monthly Benefit billing has no 12-month commitment");
  add("metadata", "baseAISavingsPercent", 0);
  add("metadata", "whatIfScope", "Hypothetical nonroutine expense reduction before claims; not measured performance, fee discounts or a forecast");
  function flatten(value: unknown, path: string) {
    if (value !== null && typeof value === "object") {
      const entries = Object.entries(value);
      if (!entries.length) add("input", path, Array.isArray(value) ? "[]" : "{}");
      for (const [key, child] of entries) flatten(child, `${path}.${key}`);
    } else add("input", path, value, { unit: path.endsWith("Percent") ? "percent" : "input assumption" });
  }
  flatten(snapshot.document.scenario, "scenario"); flatten(snapshot.document.view, "view");
  eligibilityNotes(snapshot).forEach((note, index) => add("eligibility", `note.${index + 1}`, note));
  PAYMENT_NOTES.forEach((note, index) => add("payment", `note.${index + 1}`, note));
  for (const result of [snapshot.base, snapshot.whatIf].filter((value): value is ComparisonResult => value !== null)) {
    add("case", "clinicalSavingsAssumptionPercent", result.caseType === "base" ? 0 : snapshot.document.scenario.aiWhatIf.reductionPercent, { result, unit: "percent; hypothetical only when aiWhatIf" });
    const flattenCase = (value: unknown, path: string): void => {
      if (value !== null && typeof value === "object") for (const [key, child] of Object.entries(value)) flattenCase(child, `${path}.${key}`);
      else add("recommendation", path, value, { result });
    };
    flattenCase(result.recommendation, "recommendation");
    result.warnings.forEach((warning, index) => add("warning", `warning.${index + 1}`, warning, { result }));
    const selection = exportSelection(snapshot, result);
    add("selected", "selectedOptionId", selection.selected?.id ?? "Unavailable", { result });
    add("selected", "annualSavings", selection.savings, { result, unit: `USD; ${selection.perspective}` });
    if (selection.bridge) for (const [key, item] of Object.entries(selection.bridge)) {
      if (typeof item === "number") add("savings_bridge", key, item, { result, unit: "USD; starting minus option" });
      else for (const [term, value] of Object.entries(item)) add("savings_bridge", `${key}.${term}`, value, { result, unit: "USD; engine bridge; employer-help sign follows member equation" });
    }
    for (const row of result.rows) {
      add("option", "kind", row.kind, { result, row }); add("option", "limitRule", row.limitLabel, { result, row });
      add("option", "priceBasis", row.priceBasis, { result, row }); add("option", "rankingEligible", row.rankingEligible, { result, row });
      if (row.planId) {
        const policy = INSURANCE_PLANS.find(plan => plan.id === row.planId);
        if (policy) for (const field of ["cap", "deductible", "familyDeductible", "noAnnualCap", "waitBasic", "waitMajor", "procedureWaitMonths", "preventive", "basic", "major", "frequencyLimits", "lifetimeLimits", "stages", "implantCoverageStatus", "referenceState", "supportedStates", "sourceUrl", "seedVerifiedDate", "seedStatus", "familyEstimate"] as const) if (policy[field] !== undefined) add("policy_reference", field, policy[field], { result, row, unit: "Dataset policy; active overrides are in inputs and actual applied terms in claim audit" });
      }
      for (const year of row.years) {
        const context = { result, row, year };
        add("year_status", "priced", year.priced, context); add("year_status", "availability", year.availability, context); add("year_status", "priceStatus", year.priceStatus, context);
        for (const { key, label } of YEAR_FIELDS) add("year_cost", key, year[key], { ...context, unit: `USD; ${label}` });
        for (const key of ["individualMemberships", "familyMemberships", "coveredLives"] as const) add("population", key, year[key], { ...context, unit: "exact modeled count; fractional cohort weights retained" });
        year.notes.forEach((note, index) => add("year_note", `note.${index + 1}`, note, context));
        year.assumptionIds.forEach((id, index) => add("assumption", `assumptionId.${index + 1}`, id, context));
        year.feeGroups.forEach((group, index) => { for (const [key, value] of Object.entries(group)) add("procedure_quantity_fee", `feeGroups.${index}.${key}`, value, context); });
        year.claimAudit.forEach((audit, index) => { for (const [key, value] of Object.entries(audit)) add("claim_audit", `claimAudit.${index}.${key}`, value, context); });
      }
      for (const key of ["memberCost", "employerCost", "combinedCost"] as const) add("five_year_total", key, fiveYearTotal(row, key), { result, row, unit: "USD; sum of five independently priced engine years" });
    }
  }
  for (const source of SOURCE_REGISTER) for (const [key, value] of Object.entries(source)) add("source", `${source.id}.${key}`, value, { unit: "Source register; check scope, status, dates and assumptions" });
  return "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
