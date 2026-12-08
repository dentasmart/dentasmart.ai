/** Underlying network dental-panel sample schedule, July 6, 2026; reviewed December 8, 2026.
 * Source provenance is retained privately. These aggregate examples are not local quotes.
 * DentaSmart membership prices, eligibility and the approved general savings range are separate.
 */
export const US_NETWORK_CARE_CATEGORIES = [
  { title: "Checkups and X-rays", detail: "Discounted fees for routine checkups, oral exams and eligible dental X-rays, including bitewing images." },
  { title: "Adult and child cleanings", detail: "Pay the applicable reduced cleaning fee each visit. Cleanings are not free or prepaid. Your dentist recommends the type and timing." },
  { title: "Fillings and extractions", detail: "Reduced fees for eligible fillings and tooth extractions. Ask for the exact fee for your tooth and procedure before treatment." },
  { title: "Crowns, root canals and dentures", detail: "Compare fees for eligible major dental work. Materials, the tooth involved and any separately billed work affect your total." },
  { title: "Participating specialists", detail: "The network includes dentists and specialists. A referral alone does not establish participation or a discount; confirm the specialist and fee." },
  { title: "Braces and cosmetic care", detail: "The underlying network offers 20% off eligible orthodontic treatment, including braces, and discounted cosmetic services such as whitening. Confirm the provider, procedure and written quote." },
] as const;

export const US_NETWORK_USE_STEPS = [
  { title: "Check the dentist and quote", text: "Before joining or booking, confirm that the specific dentist participates and ask for an itemized fee for the care you need." },
  { title: "Show your active member card", text: "After enrollment is confirmed, use your DentaSmart virtual member card. Check its effective date and tell the office you will use the discount plan before treatment." },
  { title: "Pay the office directly", text: "You pay the participating dentist the applicable reduced fee at the time of service. Keep the estimate and receipt with your dental history." },
] as const;

export const US_NETWORK_PRICING_FAQS = [
  { question: "Is there an annual limit on using the dental discounts?", answer: "The network allows visits as often as you need and does not set an annual savings limit. Every visit still has a fee. Your membership does not pay an insurance benefit or make treatment free, and your dentist determines the care you need." },
  { question: "Can I keep my dentist or change dentists?", answer: "You can use any participating dentist and change participating dentists. Confirm the specific office’s current participation and fees before each visit. A nonparticipating dentist is not required to honor the plan." },
  { question: "Does the fee include every part of a procedure?", answer: "Ask for an itemized written estimate. Exams, X-rays, materials, lab work, additional procedures or follow-up may be billed separately. A sample crown or root-canal fee is not a quote for your complete treatment." },
  { question: "Do I file a claim to receive the discount?", answer: "There is no insurance claim for the network discount. Present your active card and pay the participating office directly at the applicable fee. Confirm any office forms and payment arrangements before your visit." },
  { question: "Can I use the discount with my dental insurance?", answer: "Compare your insured estimate with the separate discount-plan fee for the same care. The two may not combine. Ask the office and insurer which route applies before choosing, and check the benefits you would give up before cancelling insurance." },
  { question: "When can I start using the network?", answer: "Included digital benefits activate after successful purchase. The documented network effective date is the first day of the purchase month, but completed enrollment and office readiness must be confirmed before care. Your card’s date does not promise reimbursement of earlier bills." },
] as const;

export const US_NETWORK_SAMPLE_FEES = [
  { procedure: "Routine checkup", standard: 79, network: 21 },
  { procedure: "Extensive oral exam", standard: 139, network: 37 },
  { procedure: "Four bitewing X-rays", standard: 95, network: 25 },
  { procedure: "Adult cleaning", standard: 138, network: 39 },
  { procedure: "Child cleaning", standard: 95, network: 28 },
  { procedure: "White filling, front tooth", standard: 222, network: 85 },
  { procedure: "Crown, porcelain fused to noble metal", standard: 1598, network: 595 },
  { procedure: "Molar root canal", standard: 1697, network: 547 },
  { procedure: "Complete upper denture", standard: 2372, network: 849 },
  { procedure: "Single-tooth extraction", standard: 276, network: 82 },
] as const;

export const US_NETWORK_SAMPLE_CAPTION = "Illustrative national dental fees, not a quote for your care";
export const US_NETWORK_SAMPLE_INTRO = "These published network examples show how a reduced fee can differ from a standard-fee benchmark. They are national figures, not the price every dentist charges or a promise of your savings.";
export const US_NETWORK_SAMPLE_METHOD = "Sample schedule dated July 6, 2026, checked December 8, 2026. The standard-fee benchmark uses national 80th-percentile usual-and-customary rates from the 2025 FAIR Health report. The sample network fee is the national average of assigned network fees. These are different aggregate benchmarks, not matched patient bills.";
export const US_NETWORK_SAMPLE_LIMIT = "Fees can change and vary by dentist, location and procedure. The dollar difference excludes membership cost and any separately billed care. Confirm participation and get your full written estimate before treatment.";
export function formatNetworkFee(amount: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);
}
