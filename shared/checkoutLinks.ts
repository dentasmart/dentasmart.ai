/** Subscription-team contract. Never build checkout URLs from visitor input. */
export const CHECKOUT_LINKS = Object.freeze({
  quick_checkup: "https://subscription.dentasmart.ai/checkout?plan=quick_checkup",
  second_review: "https://subscription.dentasmart.ai/checkout?plan=second_review",
  insights_individual_yearly: "https://subscription.dentasmart.ai/checkout?plan=insights_individual_yearly",
  insights_family_yearly: "https://subscription.dentasmart.ai/checkout?plan=insights_family_yearly",
  benefits_individual_monthly: "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_monthly",
  benefits_individual_yearly: "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_yearly",
  benefits_family_monthly: "https://subscription.dentasmart.ai/checkout?plan=benefits_family_monthly",
  benefits_family_yearly: "https://subscription.dentasmart.ai/checkout?plan=benefits_family_yearly",
} as const);

export type CheckoutPlan = keyof typeof CHECKOUT_LINKS;

export function getCheckoutLink(plan: unknown): string | undefined {
  return typeof plan === "string" && Object.prototype.hasOwnProperty.call(CHECKOUT_LINKS, plan)
    ? CHECKOUT_LINKS[plan as CheckoutPlan]
    : undefined;
}

/** Both selections must be explicit and valid; missing selections never buy a plan. */
export function getBenefitsCheckoutLink(plan: unknown, billing: unknown): string | undefined {
  if ((plan !== "individual" && plan !== "family") ||
      (billing !== "monthly" && billing !== "yearly")) return undefined;
  return getCheckoutLink(`benefits_${plan}_${billing}`);
}
