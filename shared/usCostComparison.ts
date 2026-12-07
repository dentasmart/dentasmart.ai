/** Local, one-year entered-input subtotals. No insurance coverage or care model. */
export const US_COST_COMPARISON_LIMITS = {
  maxAmountDollars: 100_000_000,
  maxMembershipsPerType: 100_000,
  maxContributionPercent: 100,
} as const;

/** Monthly billing is an annual commitment of 12 installments. Values are cents. */
export const US_COST_COMPARISON_ANNUAL_CENTS = {
  annual: { individual: 15_000, family: 30_000 },
  monthly: { individual: 18_000, family: 36_000 },
} as const;

export type UsCostComparisonNumber = string | number;
export type UsCostComparisonInput = {
  mode: "" | "household" | "organization";
  membershipSize: "" | "individual" | "family";
  membershipBilling: "" | "annual" | "monthly";
  geography: "unknown" | "eligible-US-excludingVTUTWA" | "excludedstate" | "nonUS";
  sameCareAndParticipatingQuote: boolean;
  annualInsurancePremium: UsCostComparisonNumber;
  insurancePatientTreatment: UsCostComparisonNumber;
  participatingTreatmentQuote: UsCostComparisonNumber;
  individualMemberships: UsCostComparisonNumber;
  familyMemberships: UsCostComparisonNumber;
  employerPremiumContributionPercent: UsCostComparisonNumber;
  employerMembershipContributionPercent: UsCostComparisonNumber;
};
export type UsCostComparisonErrors = Partial<Record<keyof UsCostComparisonInput, string>>;
export type UsCostComparisonInvalid = { ok: false; errors: UsCostComparisonErrors };
export type UsCostComparisonValidated = {
  mode: "household" | "organization";
  membershipBilling: "annual" | "monthly";
  individualMemberships: number;
  familyMemberships: number;
  annualInsurancePremiumCents: number;
  insurancePatientTreatmentCents: number;
  participatingTreatmentQuoteCents: number;
  employerPremiumBasisPoints: number;
  employerMembershipBasisPoints: number;
};
export type UsCostSubtotal = {
  annualFixedCents: number;
  memberTreatmentCents: number;
  employerCents: number;
  memberCents: number;
  combinedCents: number;
};
export type UsCostComparisonResult = {
  mode: "household" | "organization";
  membershipBilling: "annual" | "monthly";
  individualMemberships: number;
  familyMemberships: number;
  insurance: UsCostSubtotal;
  membership: UsCostSubtotal;
};
export type UsCostComparisonOutcome = UsCostComparisonInvalid | { ok: true; result: UsCostComparisonResult };

// Plain decimal input only: no blank coercion, exponent, separators, units or nonfinite values.
// Limit token length before BigInt parsing. The UI documents the amount/count bounds.
function decimal(value: UsCostComparisonNumber): { units: bigint; scale: bigint } | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  const text = String(value).trim();
  if (!text || text.length > 32 || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return { units: BigInt(`${whole || "0"}${fraction}`), scale: BigInt(`1${"0".repeat(fraction.length)}`) };
}

function amountCents(value: UsCostComparisonNumber): number | null {
  const parsed = decimal(value);
  if (!parsed || parsed.units > BigInt(US_COST_COMPARISON_LIMITS.maxAmountDollars) * parsed.scale) return null;
  // Round each entered amount once to the nearest cent; exact half cents round up.
  return Number((parsed.units * BigInt(100) + parsed.scale / BigInt(2)) / parsed.scale);
}

function count(value: UsCostComparisonNumber): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  const text = String(value).trim();
  if (!text || text.length > 32 || !/^\d+$/.test(text)) return null;
  const parsed = BigInt(text);
  return parsed <= BigInt(US_COST_COMPARISON_LIMITS.maxMembershipsPerType) ? Number(parsed) : null;
}

function contributionBasisPoints(value: UsCostComparisonNumber): number | null {
  const parsed = decimal(value);
  if (!parsed || parsed.units > BigInt(100) * parsed.scale || (parsed.units * BigInt(100)) % parsed.scale !== BigInt(0)) return null;
  return Number((parsed.units * BigInt(100)) / parsed.scale);
}

/** Validate raw UI values. Fields belonging only to the inactive mode are ignored. */
export function validateUsCostComparison(input: UsCostComparisonInput):
  UsCostComparisonInvalid | { ok: true; value: UsCostComparisonValidated } {
  const errors: UsCostComparisonErrors = {};
  if (input.mode !== "household" && input.mode !== "organization") errors.mode = "Choose household or organization.";
  if (input.membershipBilling !== "annual" && input.membershipBilling !== "monthly") errors.membershipBilling = "Choose annual payment or 12 monthly installments.";
  if (input.geography === "excludedstate") errors.geography = "The Benefit Plan is unavailable in Vermont, Utah and Washington. No Benefit subtotal can be calculated for this selection.";
  else if (input.geography === "nonUS") errors.geography = "The Benefit Plan is unavailable outside the United States. No Benefit subtotal can be calculated for this selection.";
  else if (input.geography !== "eligible-US-excludingVTUTWA") errors.geography = "Declare that everyone being compared is in the United States, excluding Vermont, Utah and Washington. This declaration does not verify eligibility.";
  if (input.sameCareAndParticipatingQuote !== true) errors.sameCareAndParticipatingQuote = "Confirm the same people and proposed care, and a confirmed participating-office treatment quote.";

  const moneyFields = ["annualInsurancePremium", "insurancePatientTreatment", "participatingTreatmentQuote"] as const;
  const amounts = moneyFields.map((field) => {
    const cents = amountCents(input[field]);
    if (cents === null) {
      const labels = {
        annualInsurancePremium: "Full annual insurance premium",
        insurancePatientTreatment: "Insurance patient treatment amount",
        participatingTreatmentQuote: "Participating-office treatment quote",
      };
      errors[field] = `${labels[field]}: enter a known amount from $0 to $100,000,000 using plain numbers. Blank is unknown; enter 0 only if confirmed.`;
    }
    return cents;
  });

  let individualMemberships = 0;
  let familyMemberships = 0;
  let employerPremiumBasisPoints = 0;
  let employerMembershipBasisPoints = 0;
  if (input.mode === "household") {
    if (input.membershipSize === "individual") individualMemberships = 1;
    else if (input.membershipSize === "family") familyMemberships = 1;
    else errors.membershipSize = "Choose one Individual or one Family membership. Family includes up to four total people, including the primary member.";
  } else if (input.mode === "organization") {
    const individual = count(input.individualMemberships);
    const family = count(input.familyMemberships);
    if (individual === null) errors.individualMemberships = "Enter a whole Individual membership count from 0 to 100,000; blank is unknown.";
    if (family === null) errors.familyMemberships = "Enter a whole Family membership count from 0 to 100,000; blank is unknown.";
    if (individual === 0 && family === 0) errors.individualMemberships = "Enter at least one membership across the two counts. Either count may be 0.";
    individualMemberships = individual ?? 0;
    familyMemberships = family ?? 0;
    const premium = contributionBasisPoints(input.employerPremiumContributionPercent);
    const membership = contributionBasisPoints(input.employerMembershipContributionPercent);
    if (premium === null) errors.employerPremiumContributionPercent = "Enter the employer premium contribution from 0% to 100%, with at most two decimal places. Blank is unknown.";
    if (membership === null) errors.employerMembershipContributionPercent = "Enter the employer membership contribution from 0% to 100%, with at most two decimal places. Blank is unknown.";
    employerPremiumBasisPoints = premium ?? 0;
    employerMembershipBasisPoints = membership ?? 0;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      mode: input.mode as UsCostComparisonValidated["mode"],
      membershipBilling: input.membershipBilling as UsCostComparisonValidated["membershipBilling"],
      individualMemberships,
      familyMemberships,
      annualInsurancePremiumCents: amounts[0]!,
      insurancePatientTreatmentCents: amounts[1]!,
      participatingTreatmentQuoteCents: amounts[2]!,
      employerPremiumBasisPoints,
      employerMembershipBasisPoints,
    },
  };
}

function subtotal(annualFixedCents: number, memberTreatmentCents: number, employerBasisPoints: number): UsCostSubtotal {
  // Round the employer's fixed-cost share to cents, then assign the exact remainder.
  const employerCents = Number((BigInt(annualFixedCents) * BigInt(employerBasisPoints) + BigInt(5_000)) / BigInt(10_000));
  return {
    annualFixedCents,
    memberTreatmentCents,
    employerCents,
    memberCents: annualFixedCents - employerCents + memberTreatmentCents,
    combinedCents: annualFixedCents + memberTreatmentCents,
  };
}

/** Always validates first; an invalid declaration or input produces errors, never a subtotal. */
export function calculateUsCostComparison(input: UsCostComparisonInput): UsCostComparisonOutcome {
  const validated = validateUsCostComparison(input);
  if (!validated.ok) return validated;
  const value = validated.value;
  const rates = US_COST_COMPARISON_ANNUAL_CENTS[value.membershipBilling];
  const annualMembershipCents = value.individualMemberships * rates.individual + value.familyMemberships * rates.family;
  return {
    ok: true,
    result: {
      mode: value.mode,
      membershipBilling: value.membershipBilling,
      individualMemberships: value.individualMemberships,
      familyMemberships: value.familyMemberships,
      insurance: subtotal(value.annualInsurancePremiumCents, value.insurancePatientTreatmentCents, value.employerPremiumBasisPoints),
      membership: subtotal(annualMembershipCents, value.participatingTreatmentQuoteCents, value.employerMembershipBasisPoints),
    },
  };
}
