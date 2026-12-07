import type { PlanYearResult, SavingsBridge } from "./types";
/** Algebraic cash-flow bridge, not insurer profit. Transfers change payer totals only. */
export function buildSavingsBridge(baseline:PlanYearResult,option:PlanYearResult):SavingsBridge|null {
  const needed=(y:PlanYearResult)=>[y.combinedCost,y.memberCost,y.employerCost,y.membership,y.patientTreatment].every(v=>v!==null&&Number.isFinite(v));
  if(!baseline.priced||!option.priced||!needed(baseline)||!needed(option)) return null;
  // If either matched-HMO payment amount is unknown, decompose BOTH rows into
  // financing premiums/plan funding and patient copays, not invented provider payments.
  const copayBasis=baseline.insurerOrPlanPaidClaims===null||option.insurerOrPlanPaidClaims===null;
  const components=(y:PlanYearResult)=>({
    care:y.patientTreatment!+(copayBasis?0:y.insurerOrPlanPaidClaims!),
    // Derived from authoritative cash flows: P - claims for insured; ASO for self-insured.
    financing:y.combinedCost!-y.membership!-y.patientTreatment!-(copayBasis?0:y.insurerOrPlanPaidClaims!),
    membership:y.membership!,employerHelp:y.employerCost!,
  });
  const b=components(baseline),o=components(option);
  const term=(before:number,after:number)=>({before,after,change:before-after});
  return {financing:term(b.financing,o.financing),care:term(b.care,o.care),membership:term(b.membership,o.membership),
    employerHelp:{before:b.employerHelp,after:o.employerHelp,change:o.employerHelp-b.employerHelp},
    combinedSavings:baseline.combinedCost!-option.combinedCost!,memberSavings:baseline.memberCost!-option.memberCost!,employerSavings:baseline.employerCost!-option.employerCost!};
}
