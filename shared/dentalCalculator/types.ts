/** Shared calculator contracts. Monetary amounts are USD; weighted cohorts retain sub-cent precision. */
export type Audience = "household" | "employer";
export type Funding = "none" | "insured" | "selfInsured";
export type HouseholdCoverage = "none" | "workplace" | "selfBought";
export type CareLevel = "none" | "routine" | "light" | "moderate" | "extensive";
export type Category = "preventive" | "basic" | "major";
export type NetworkStatus = "unknown" | "participating" | "nonparticipating";
export type FeeSchedule = "national" | "sample8" | "sample3";
export type ScenarioCase = "base" | "aiWhatIf";
export type Availability = "eligible" | "ineligible" | "unmatched" | "needsReview";
export type PriceStatus = "verifiedQuote" | "sourcedExample" | "historicalExample" | "assumption" | "missing";
export type Perspective = "member" | "employer" | "combined";
export interface SourceRecord {
  id: string; title: string; publisher: string; url?: string;
  checkedDate: string; status: PriceStatus; scope: string;
  fields: string[]; assumptions: string[];
}
export interface PolicyStage {
  cap: number; basic: number; major: number;
  outBasic?: number; outMajor?: number;
}
export interface InsurancePlan {
  id: string; name: string; short: string; kind: "ppo" | "hmo";
  monthly: number | null; familyMonthly: number | null; familyEstimate: boolean;
  deductible: number; familyDeductible: number | null;
  preventive: number; basic: number; major: number;
  outPreventive?: number; outBasic?: number; outMajor?: number;
  waitBasic: number; waitMajor: number; preventiveCounts: boolean;
  /** Whole-month waits by procedure code (0–120); explicit zero overrides the category wait, not its benefit category. */
  procedureWaitMonths?: Record<string, number>;
  preventiveDeductible?: boolean; lifetimeDeductible?: boolean;
  noFamilyDeductibleCap?: boolean; cap: number; noAnnualCap?: boolean;
  allowed: number; categories?: Record<string, Category>; stages?: PolicyStage[];
  supportedStates?: string[]; referenceState?: string;
  byState?: Record<string, Partial<InsurancePlan>>;
  publishedType: string; priceBasis: string; note: string; sourceUrl: string;
  seedVerifiedDate: string; seedStatus: PriceStatus;
  implantCoverageStatus: "verifiedIncluded" | "verifiedExcluded" | "verifiedExcludedInHistoricalDesign" | "unverified";
  verificationDate?: string; sourceIds?: string[]; fieldAssumptions?: string[];
  availability?: Availability; market?: "retail" | "group" | "retailGroupBudget";
  excludedCodes?: string[]; excludedFeeRule?: "normal" | "allowed";
  frequencyLimits?: Record<string, number>; lifetimeLimits?: Record<string, number>;
  /** HMO is deliberately unpriced unless its premium, exact policy/state and copays match. */
  matchedHmo?: boolean; copays?: Record<string, number | null>; officeFee?: number;
  pediatricOfficeFee?: number; pediatricCopays?: Record<string, number | null>;
  pediatricPersonOopCap?: number; pediatricFamilyOopCap?: number;
}
export interface Procedure {
  id: string; name: string; category: Category;
  cash: number; pos: number; ci8: number; ci3: number;
  basis: string; seedVerifiedDate: string; seedStatus: PriceStatus;
  publicFeeCaution: string; assumed?: boolean; implant?: boolean;
}
export interface ProcedureUse {
  code: string; quantity: number; month?: number; visitId?: string;
  normalFee?: number; benefitFee?: number;
  category?: Category;
}
export interface MemberInput {
  id: string; age: number; care: CareLevel;
  customProcedures?: ProcedureUse[];
  futureCare?: CareLevel[];
}
export interface PolicyOverrides {
  name?: string; monthly?: number | null; familyMonthly?: number | null;
  deductible?: number; familyDeductible?: number | null;
  preventive?: number; basic?: number; major?: number;
  outPreventive?: number; outBasic?: number; outMajor?: number;
  cap?: number; noAnnualCap?: boolean; allowed?: number;
  waitBasic?: number; waitMajor?: number; preventiveCounts?: boolean;
  /** Replaces the loaded per-code month-wait mapping; an empty object restores category waits. */
  procedureWaitMonths?: InsurancePlan["procedureWaitMonths"];
  preventiveDeductible?: boolean; lifetimeDeductible?: boolean;
  noFamilyDeductibleCap?: boolean; implantCoverageStatus?: InsurancePlan["implantCoverageStatus"];
  familyEstimate?: boolean; excludedFeeRule?: "normal" | "allowed";
  categories?: Record<string, Category>; frequencyLimits?: Record<string, number>;
  lifetimeLimits?: Record<string, number>;
  /** One to five policy-year stages; the final stage repeats. Explicit scalar overrides take precedence. */
  stages?: PolicyStage[];
  sourceUrl?: string; sourceDate?: string; verified?: boolean;
}
export interface WorkforceInput {
  employees: number; enrollmentPercent: number; familyPercent: number;
  familySize: number; familyAges: number[];
  careMix: Record<CareLevel, number>;
  insuranceContributionIndividualPercent: number;
  insuranceContributionFamilyPercent: number;
  membershipContributionPercent: number;
  insuranceSupportMode: "percent" | "dollars";
  insuranceIndividualMonthlyHelp: number; insuranceFamilyMonthlyHelp: number;
  asoMonthlyPerLife: number; employeeMonthlyContribution: number;
  allowanceMode: "equalBudget" | "custom";
  customAllowance: number; allowanceGrowthPercent: number;
  eligibilityConfirmed: boolean;
}
export interface ScenarioInputs {
  audience: Audience; country: "US" | "other"; state: string;
  household: { family: boolean; members: MemberInput[]; coverage: HouseholdCoverage;
    employerPremiumPercent: number; employerMembershipPercent: number };
  workforce: WorkforceInput; funding: Funding;
  currentPlanId: string; currentPolicyYear: number; waitingPeriodsFinished: boolean;
  neededMonth: number; policyOverrides: Record<string, PolicyOverrides>;
  allowedFeeOverrides: Record<string, Record<string, number>>;
  deductibleAlreadyMet: number; lifetimeDeductibleAlreadyMet: number;
  benefitBilling: "annual" | "monthly"; feeSchedule: FeeSchedule;
  benefitNetwork: NetworkStatus; insuranceNetwork: NetworkStatus;
  benefitFullFamilyQuote: { annual: number; sourceUrl: string; sourceDate: string } | null;
  growth: { premiumPercent: number; treatmentPercent: number; membershipPercent: number; capPercent: number };
  aiWhatIf: { enabled: boolean; reductionPercent: number };
}
export interface Cohort {
  id: string; tier: "individual" | "family"; weight: number; members: MemberInput[];
}
export interface ClaimAudit {
  personId: string; cohortId: string; cohortWeight: number;
  code: string; name: string; quantity: number; category: Category;
  normal: number; allowed: number; charged: number;
  deductibleApplied: number; share: number; waiting: boolean;
  excluded: boolean; excludedReason?: string;
  beforeCap: number; capRoom: number | null; insurerPaid: number; patientBill: number;
  remainingDeductible: number; remainingCap: number | null;
  unitNormalFee: number; unitAllowedFee: number;
  expenseFactor: number; growthFactor: number;
}
export interface FeeGroup {
  code: string; name: string; quantity: number;
  normalUnitFee: number; appliedUnitFee: number;
  growthFactor: number; expenseFactor: number;
  normalTotal: number; chargedTotal: number;
}
export interface ClaimLedger {
  personDeductibles: Record<string, number>;
  familyDeductible: number;
  lifetimePaid: Record<string, number>;
}
export interface ClaimsResult {
  patientTreatment: number; insurerPaid: number; normalTotal: number;
  allowedTotal: number; audit: ClaimAudit[]; ledger: ClaimLedger;
  unpricedReasons: string[];
}
export interface PlanYearResult {
  year: number; priced: boolean; availability: Availability; priceStatus: PriceStatus;
  fullInsurancePremium: number | null; membership: number | null;
  patientTreatment: number | null; insurerOrPlanPaidClaims: number | null; ASO: number | null;
  employerPremiumSupport: number | null; employerMembershipSupport: number | null;
  employeePlanContribution: number | null;
  careAllowanceAvailable: number | null; careAllowanceUsed: number | null; careAllowanceUnused: number | null;
  memberCost: number | null; employerCost: number | null; combinedCost: number | null;
  individualMemberships: number; familyMemberships: number; coveredLives: number;
  claimAudit: ClaimAudit[]; feeGroups: FeeGroup[];
  assumptionIds: string[]; sourceIds: string[]; notes: string[];
}
export interface ComparisonRow {
  id: string; name: string;
  kind: "baseline" | "benefit" | "app" | "currentApp" | "careBudget" | "insurance" | "customHmo";
  planId?: string; limitLabel: string; priceBasis: string;
  rankingEligible: boolean; sourceIds: string[];
  years: PlanYearResult[];
}
export interface SavingsBridge {
  financing: { before: number; after: number; change: number };
  care: { before: number; after: number; change: number };
  membership: { before: number; after: number; change: number };
  employerHelp: { before: number; after: number; change: number };
  combinedSavings: number; memberSavings: number; employerSavings: number;
}
export interface Recommendation {
  optionId: string; lowestCostId: string | null; headline: string;
  reasons: string[]; cautions: string[]; costShift: boolean;
  lowerThanExamples: number; comparableExamples: number;
}
export interface ComparisonResult {
  caseType: ScenarioCase; baselineId: string; rows: ComparisonRow[];
  recommendation: Recommendation; normalizedMix: Record<CareLevel, number>;
  cohorts: { individualMemberships: number; familyMemberships: number; coveredLives: number; representativeCount: number };
  warnings: string[]; dataVersion: string;
}
export interface CalculatorView {
  screen: "answers" | "comparison"; selectedOptionId: string; perspective: Perspective;
}
export interface CalculatorDocument {
  version: 2; dataVersion: string; scenario: ScenarioInputs; view: CalculatorView;
}
export interface ValidationResult {
  ok: boolean; scenario?: ScenarioInputs; errors: string[]; migrationNotes: string[];
}
export interface CalculatorSnapshot {
  createdAt: string; document: CalculatorDocument;
  base: ComparisonResult; whatIf: ComparisonResult | null;
}
