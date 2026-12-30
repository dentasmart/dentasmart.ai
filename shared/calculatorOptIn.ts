export const CALCULATOR_SIGNUP_SOURCE = "US dental cost calculator";
export const CALCULATOR_CONSENT_VERSION = "calculator-email-20261219-v1";
export const CALCULATOR_CONSENT = "Yes, I want DentaSmart to email me the checklist, dental savings tips and Benefits Plan offers. I can unsubscribe at any time.";
export const RESOURCE_SIGNUP_SOURCE = "US patient resources";
export const RESOURCE_CONSENT_VERSION = "resource-email-20261229-v1";
export const RESOURCE_CONSENT = "Yes, I want DentaSmart to email me dental-care tips and relevant DentaSmart offers. I can unsubscribe at any time.";
// First-party content identifiers only, never treatment selections or health data.
export const RESOURCE_IDS = ["quote-worksheet", "estimate-questions", "plan-comparison"] as const;
export type ResourceId = typeof RESOURCE_IDS[number];
export const RESOURCE_LABELS = {
  "quote-worksheet": "Dental quote worksheet",
  "estimate-questions": "Dental estimate questions",
  "plan-comparison": "Dental plan comparison",
} as const satisfies Record<ResourceId, string>;
export const CALCULATOR_CHECKLIST = [
  "What procedure is recommended, and which tooth or teeth does it cover?",
  "Which extras are included, such as imaging, anesthesia, laboratory work and follow-up visits?",
  "What would I pay out of pocket after insurance, and which amounts still need insurer confirmation?",
  "What is the separate participating-dentist member price for exactly the same work? Can I compare it with the insurance price without assuming they combine?",
  "Can I get written, itemized estimates with expiration dates before deciding?",
] as const;
export const CALCULATOR_STATES = [
  ["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"],
] as const;
export const CALCULATOR_EXCLUDED_STATES: readonly string[] = ["UT", "VT", "WA"];
export const CALCULATOR_SAFE_ATTRIBUTION = {
  utm_source: ["facebook", "linkedin", "partner", "print", "google"],
  utm_medium: ["social", "paid_social", "newsletter", "qr", "cpc"],
  utm_campaign: ["dental_cost_comparison"],
} as const;
export const CALCULATOR_ATTRIBUTION_PAIRS = [
  ["facebook", "social"], ["facebook", "paid_social"], ["linkedin", "social"],
  ["partner", "newsletter"], ["print", "qr"], ["google", "cpc"],
] as const;
export type CalculatorAttribution = Partial<Record<keyof typeof CALCULATOR_SAFE_ATTRIBUTION, string>>;
export function safeCalculatorAttribution(value: unknown): CalculatorAttribution {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const input = value as Record<string, unknown>;
  if (input.utm_campaign !== "dental_cost_comparison" || !CALCULATOR_ATTRIBUTION_PAIRS.some(([source, medium]) => source === input.utm_source && medium === input.utm_medium)) return {};
  return { utm_source: input.utm_source as string, utm_medium: input.utm_medium as string, utm_campaign: "dental_cost_comparison" };
}
export interface CalculatorConsentRecord {
  kind: "calculator-email-consent";
  source: typeof CALCULATOR_SIGNUP_SOURCE | typeof RESOURCE_SIGNUP_SOURCE;
  resource?: ResourceId;
  state: string;
  consentWording: typeof CALCULATOR_CONSENT | typeof RESOURCE_CONSENT;
  consentVersion: typeof CALCULATOR_CONSENT_VERSION | typeof RESOURCE_CONSENT_VERSION;
  consentAt: string;
  confirmationStatus: "pending" | "confirmed";
  confirmedAt: string | null;
  suppressionStatus: "unverified" | "suppressed" | "clear";
  benefitsMarketingEligible: boolean;
  attribution: CalculatorAttribution;
}
export function calculatorMarketingReady(record: CalculatorConsentRecord): boolean {
  return record.confirmationStatus === "confirmed" && record.confirmedAt !== null && record.suppressionStatus === "clear" && record.benefitsMarketingEligible && !CALCULATOR_EXCLUDED_STATES.includes(record.state);
}
