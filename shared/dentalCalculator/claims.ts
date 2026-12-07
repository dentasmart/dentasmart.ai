import type { ClaimAudit, ClaimLedger, ClaimsResult, InsurancePlan, NetworkStatus, Procedure, ProcedureUse } from "./types";
export interface ClaimPerson { id: string; age: number; procedures: ProcedureUse[] }
export interface ClaimsAssumptions {
  network?: NetworkStatus; neededMonth?: number; waitingPeriodsFinished?: boolean;
  growthFactor?: number; expenseFactor?: number; capGrowthFactor?: number;
  allowedFeeOverrides?: Record<string,number>; deductibleAlreadyMet?: number;
  lifetimeDeductibleAlreadyMet?: number; cohortId?: string; cohortWeight?: number;
}
/** Currency rounding happens on claim lines, never on expected cohort weights. */
export const cents = (n: number): number => Math.round((n+Number.EPSILON)*100)/100;
const key = (person: string, code: string) => `${person}:${code}`;
const validMoney = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n>=0;
/**
 * year = policy year (1-based). Ledger personDeductibles/familyDeductible contain amounts MET;
 * lifetimePaid contains dollars paid per person:code, persisting across annual resets.
 * Only lifetime deductibles carry deductible ledgers across years. The caller resets annual ledgers.
 * Frequency limits are annual quantities; lifetimeLimits are lifetime insurer-payment dollar limits.
 */
export function calculateClaims(policy: InsurancePlan, people: ClaimPerson[], procedures: Procedure[], year = 1, previous?: ClaimLedger, a: ClaimsAssumptions = {}): ClaimsResult {
  const ledger: ClaimLedger = { personDeductibles: {...previous?.personDeductibles}, familyDeductible: previous?.familyDeductible ?? 0, lifetimePaid: {...previous?.lifetimePaid} };
  const result: ClaimsResult = { patientTreatment:0, insurerPaid:0, normalTotal:0, allowedTotal:0, audit:[], ledger, unpricedReasons:[] };
  const library = new Map(procedures.map(p => [p.id,p]));
  const stage = policy.stages?.[Math.min(Math.max(0,year-1),policy.stages.length-1)];
  const p: InsurancePlan = {...policy,...stage};
  const growth = a.growthFactor ?? 1, expense = a.expenseFactor ?? 1;
  if (![growth, expense, a.capGrowthFactor ?? 1, p.deductible, p.cap, p.allowed, p.preventive, p.basic, p.major].every(validMoney) || expense>1 || p.allowed>1 || [p.preventive,p.basic,p.major].some(n=>n>1)) {
    result.unpricedReasons.push("Invalid policy amounts or claim expense assumptions");
    return result;
  }
  if (p.procedureWaitMonths !== undefined && (!p.procedureWaitMonths || typeof p.procedureWaitMonths !== "object" || Array.isArray(p.procedureWaitMonths) || Object.values(p.procedureWaitMonths).some(wait => !validMoney(wait) || !Number.isInteger(wait) || wait>120))) {
    result.unpricedReasons.push("Invalid procedure waiting periods; expected whole months from 0 to 120");
    return result;
  }
  const cap = cents(p.cap*(a.capGrowthFactor ?? 1));
  const participating = a.network !== "nonparticipating";
  const familyMax = p.noFamilyDeductibleCap || p.familyDeductible === null ? Infinity : p.familyDeductible;
  const initialMet = p.lifetimeDeductible ? a.lifetimeDeductibleAlreadyMet ?? 0 : a.deductibleAlreadyMet ?? 0;
  // Initial met input applies to each modeled person; no silent claim that only one family member met it.
  if (!previous) ledger.familyDeductible = Math.min(familyMax, initialMet*people.length);
  let pediatricFamilyPaid = 0;
  for (const person of people) {
    const annualPaid = { counted:0 };
    let pediatricPaid = 0;
    const frequency: Record<string,number> = {};
    ledger.personDeductibles[person.id] ??= Math.min(p.deductible,initialMet);
    const visits = new Set<string>();
    const uses = person.procedures.map((use,index) => ({use,index})).sort((x,y) => (x.use.month ?? a.neededMonth ?? 3)-(y.use.month ?? a.neededMonth ?? 3) || x.index-y.index);
    for (const {use,index} of uses) {
      if (!validMoney(use.quantity) || !Number.isInteger(use.quantity) || use.quantity>1000 || (use.month !== undefined && (!Number.isInteger(use.month)||use.month<1||use.month>12)) || (use.normalFee !== undefined && !validMoney(use.normalFee)) || (use.benefitFee !== undefined && !validMoney(use.benefitFee))) {
        result.unpricedReasons.push(`Invalid procedure use: ${use.code}`); continue;
      }
      if (!use.quantity) continue;
      const proc = library.get(use.code);
      if (!proc) { result.unpricedReasons.push(`Unknown procedure: ${use.code}`); continue; }
      const category = use.category ?? p.categories?.[proc.id] ?? proc.category;
      if (!["preventive","basic","major"].includes(category)) { result.unpricedReasons.push(`Invalid procedure category: ${proc.id}`); continue; }
      const expenseFactor = proc.category === "preventive" ? 1 : expense;
      const unitNormal = use.normalFee ?? proc.cash;
      const override = a.allowedFeeOverrides?.[proc.id];
      if (override !== undefined && !validMoney(override)) { result.unpricedReasons.push(`Invalid allowed fee: ${proc.id}`); continue; }
      const unitAllowed = Math.min(unitNormal,override ?? unitNormal*p.allowed);
      const normal = cents(unitNormal*use.quantity*growth*expenseFactor);
      const allowed = cents(unitAllowed*use.quantity*growth*expenseFactor);
      let charged = participating ? allowed : normal;
      let deductible = 0, beforeCap = 0, insurerPaid = 0;
      let capRoom: number | null = p.noAnnualCap || (category === "preventive" && !p.preventiveCounts) ? null : Math.max(0,cents(cap-annualPaid.counted));
      const month = (year-1)*12+(use.month ?? a.neededMonth ?? 3);
      const wait = p.procedureWaitMonths?.[proc.id] ?? (category === "basic" ? p.waitBasic : category === "major" ? p.waitMajor : 0);
      const waiting = !a.waitingPeriodsFinished && month<=wait;
      const share = participating ? p[category] : category === "preventive" ? p.outPreventive ?? p.preventive : category === "basic" ? p.outBasic ?? p.basic : p.outMajor ?? p.major;
      const implantExcluded = !!proc.implant && p.implantCoverageStatus !== "verifiedIncluded";
      const explicitExcluded = !!p.excludedCodes?.includes(proc.id) || implantExcluded;
      const previouslyUsed = frequency[proc.id] ?? 0;
      frequency[proc.id] = previouslyUsed+use.quantity;
      const permitted = Math.max(0,Math.min(use.quantity,(p.frequencyLimits?.[proc.id] ?? Infinity)-previouslyUsed));
      let excluded = explicitExcluded || permitted===0;
      let excludedReason = implantExcluded ? p.implantCoverageStatus === "unverified" ? "Implant benefit unverified; assumed excluded at normal fee" : "Implant excluded in this policy design" : explicitExcluded ? "Policy exclusion" : permitted===0 ? "Annual frequency limit" : undefined;
      const lifetimeRoom = Math.max(0,(p.lifetimeLimits?.[proc.id] ?? Infinity)-(ledger.lifetimePaid[key(person.id,proc.id)] ?? 0));
      if (!lifetimeRoom) { excluded=true; excludedReason="Lifetime payment limit reached"; }
      if (p.kind === "hmo") {
        if (!p.matchedHmo || p.monthly === null) { result.unpricedReasons.push("HMO requires matching policy, premium and copay schedule"); continue; }
        const pediatric = person.age<19;
        const copay = (pediatric ? p.pediatricCopays : p.copays)?.[proc.id];
        if (copay === undefined || copay === null) { result.unpricedReasons.push(`Missing ${pediatric ? "pediatric " : ""}HMO copay: ${proc.id}; not treated as free`); continue; }
        if (!validMoney(copay) || !validMoney(p.officeFee ?? 0) || !validMoney(p.pediatricOfficeFee ?? 0)) { result.unpricedReasons.push(`Invalid HMO copay/office fee: ${proc.id}`); continue; }
        const visit = use.visitId ?? `procedure:${index}`;
        let office = 0;
        if (!visits.has(visit)) { visits.add(visit); office = pediatric ? p.pediatricOfficeFee ?? p.officeFee ?? 0 : p.officeFee ?? 0; }
        charged = explicitExcluded ? normal : cents(copay*use.quantity*growth*expenseFactor+office*growth);
        if (pediatric && !explicitExcluded) {
          charged = Math.min(charged,Math.max(0,(p.pediatricPersonOopCap ?? Infinity)-pediatricPaid),Math.max(0,(p.pediatricFamilyOopCap ?? Infinity)-pediatricFamilyPaid));
          pediatricPaid += charged; pediatricFamilyPaid += charged;
        }
        capRoom = null;
      } else if (explicitExcluded) {
        charged = p.excludedFeeRule === "allowed" && participating ? allowed : normal;
      } else if (!waiting && share>0 && permitted>0 && lifetimeRoom>0) {
        const eligibleAllowed = cents(allowed*permitted/use.quantity);
        const deductibleApplies = category !== "preventive" || p.preventiveDeductible;
        deductible = deductibleApplies ? Math.min(eligibleAllowed,Math.max(0,p.deductible-ledger.personDeductibles[person.id]),Math.max(0,familyMax-ledger.familyDeductible)) : 0;
        deductible = cents(deductible);
        ledger.personDeductibles[person.id] = cents(ledger.personDeductibles[person.id]+deductible);
        ledger.familyDeductible = cents(ledger.familyDeductible+deductible);
        beforeCap = cents(Math.max(0,eligibleAllowed-deductible)*share);
        insurerPaid = cents(Math.min(beforeCap,capRoom ?? Infinity,lifetimeRoom));
        ledger.lifetimePaid[key(person.id,proc.id)] = cents((ledger.lifetimePaid[key(person.id,proc.id)] ?? 0)+insurerPaid);
        if (!(category === "preventive" && !p.preventiveCounts)) annualPaid.counted = cents(annualPaid.counted+insurerPaid);
        if (!lifetimeRoom) { excluded = true; excludedReason = "Lifetime payment limit reached"; }
        else if (permitted<use.quantity) excludedReason = "Part of quantity exceeds annual frequency limit";
      }
      const patientBill = cents(Math.max(0,charged-insurerPaid));
      const audit: ClaimAudit = { personId:person.id,cohortId:a.cohortId ?? "household",cohortWeight:a.cohortWeight ?? 1,
        code:proc.id,name:proc.name,quantity:use.quantity,category,normal,allowed,charged,deductibleApplied:deductible,share,waiting,
        excluded,excludedReason,beforeCap,capRoom,insurerPaid,patientBill,
        remainingDeductible:Math.max(0,cents(p.deductible-ledger.personDeductibles[person.id])),
        remainingCap:p.noAnnualCap ? null : Math.max(0,cents(cap-annualPaid.counted)),
        unitNormalFee:unitNormal,unitAllowedFee:unitAllowed,expenseFactor,growthFactor:growth };
      result.audit.push(audit);
      result.patientTreatment = cents(result.patientTreatment+patientBill);
      result.insurerPaid = cents(result.insurerPaid+insurerPaid);
      result.normalTotal = cents(result.normalTotal+normal);
      result.allowedTotal = cents(result.allowedTotal+allowed);
    }
  }
  return result;
}
