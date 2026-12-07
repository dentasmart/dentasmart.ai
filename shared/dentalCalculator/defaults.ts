import type { Audience, ScenarioInputs } from "./types";
/** A fresh independent draft on every call; percentages use 0–100 units. */
export function createDefaultScenario(audience: Audience = "household"): ScenarioInputs {
  return {
    audience, country: "US", state: "CA",
    household: { family: false, members: [{ id: "member-1", age: 40, care: "routine" }], coverage: "none", employerPremiumPercent: 0, employerMembershipPercent: 0 },
    workforce: { employees: 1000, enrollmentPercent: 100, familyPercent: 30, familySize: 4, familyAges: [40,38,12,11],
      careMix: { none: 30, routine: 45, light: 15, moderate: 9, extensive: 1 },
      insuranceContributionIndividualPercent: 80, insuranceContributionFamilyPercent: 80, membershipContributionPercent: 100,
      insuranceSupportMode: "percent", insuranceIndividualMonthlyHelp: 30.4, insuranceFamilyMonthlyHelp: 91.2,
      asoMonthlyPerLife: 6, employeeMonthlyContribution: 0,
      allowanceMode: "equalBudget", customAllowance: 300, allowanceGrowthPercent: 0, eligibilityConfirmed: false },
    funding: audience === "employer" ? "insured" : "none", currentPlanId: "cigna", currentPolicyYear: 2,
    waitingPeriodsFinished: true, neededMonth: 3, policyOverrides: {}, allowedFeeOverrides: {},
    deductibleAlreadyMet: 0, lifetimeDeductibleAlreadyMet: 0,
    benefitBilling: "annual", feeSchedule: "national", benefitNetwork: "unknown", insuranceNetwork: "unknown", benefitFullFamilyQuote: null,
    growth: { premiumPercent: 5, treatmentPercent: 3, membershipPercent: 0, capPercent: 0 },
    aiWhatIf: { enabled: false, reductionPercent: 10 },
  };
}
