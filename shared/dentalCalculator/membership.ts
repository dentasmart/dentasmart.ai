import { PRODUCT } from "./data";
export interface MembershipPrice { annual: number | null; reason?: string }
/** Quote is a full family annual amount, never a fifth-member add-on. */
export function resolveMembershipPrice(product: "app" | "benefit", tier: "individual" | "family", familyCount: number, cadence: "annual" | "monthly" = "annual", verifiedQuote?: {annual:number;sourceUrl:string;sourceDate:string} | null): MembershipPrice {
  if (!Number.isInteger(familyCount) || familyCount < 1 || familyCount > 20 || (tier === "individual" && familyCount !== 1)) return {annual:null,reason:"Invalid membership size"};
  if (product === "app") return {annual: tier === "individual" ? PRODUCT.appIndividualAnnual : PRODUCT.appFamilyAnnual+Math.max(0,familyCount-PRODUCT.includedFamilyMembers)*PRODUCT.appAdditionalMemberAnnual};
  if (tier === "family" && familyCount>PRODUCT.includedFamilyMembers) {
    if (verifiedQuote && Number.isFinite(verifiedQuote.annual) && verifiedQuote.annual>0 && /^https:\/\//.test(verifiedQuote.sourceUrl) && /^\d{4}-\d{2}-\d{2}$/.test(verifiedQuote.sourceDate)) return {annual:verifiedQuote.annual};
    return {annual:null,reason:"Quote needed for more than four members"};
  }
  return {annual: tier === "individual" ? cadence === "annual" ? PRODUCT.benefitIndividualAnnual : PRODUCT.benefitIndividualMonthly*12 : cadence === "annual" ? PRODUCT.benefitFamilyAnnual : PRODUCT.benefitFamilyMonthly*12};
}
