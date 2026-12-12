import type { Availability, ClaimLedger, Cohort, ComparisonResult, ComparisonRow, FeeGroup, InsurancePlan, PlanYearResult, Procedure, ScenarioCase, ScenarioInputs, SourceRecord } from "./types";
import { DATA_VERSION, INSURANCE_PLANS, PROCEDURES, PRODUCT, US_STATES } from "./data";
import { buildCareBasket } from "./careBaskets";
import { makeWeightedPopulation, normalizeCareMix } from "./population";
import { resolveMembershipPrice } from "./membership";
import { calculateClaims, cents } from "./claims";
import { recommend } from "./recommendation";
import { createDefaultScenario } from "./defaults";

type Dataset = {plans:InsurancePlan[];procedures:Procedure[];sources?:SourceRecord[];dataVersion?:string};
type Route = {id:string;name:string;kind:ComparisonRow["kind"];planId?:string;current?:boolean;app?:boolean;benefit?:boolean;budget?:boolean};
const zeroYear = (year:number,availability:Availability="eligible"): PlanYearResult => ({
  year,priced:true,availability,priceStatus:"assumption",fullInsurancePremium:0,membership:0,patientTreatment:0,insurerOrPlanPaidClaims:0,ASO:0,
  employerPremiumSupport:0,employerMembershipSupport:0,employeePlanContribution:0,careAllowanceAvailable:0,careAllowanceUsed:0,careAllowanceUnused:0,
  memberCost:0,employerCost:0,combinedCost:0,individualMemberships:0,familyMemberships:0,coveredLives:0,claimAudit:[],feeGroups:[],assumptionIds:[],sourceIds:[],notes:[],
});
function unprice(y:PlanYearResult,reason:string,availability:Availability="needsReview"): PlanYearResult {
  y.priced=false; y.availability=availability; y.notes.push(reason);
  for (const k of ["fullInsurancePremium","membership","patientTreatment","insurerOrPlanPaidClaims","ASO","employerPremiumSupport","employerMembershipSupport","employeePlanContribution","careAllowanceAvailable","careAllowanceUsed","careAllowanceUnused","memberCost","employerCost","combinedCost"] as const) y[k]=null;
  return y;
}
const bounded = (n:unknown,max:number,min=0): n is number => typeof n==="number" && Number.isFinite(n) && n>=min && n<=max;
function invalidReason(i:ScenarioInputs):string|undefined {
  try {
    if (!["household","employer"].includes(i.audience) || !["US","other"].includes(i.country) || !US_STATES.some(s=>s.code===i.state)) return "Invalid audience, country or state";
    if (!["annual","monthly"].includes(i.benefitBilling) || !["national","sample8","sample3"].includes(i.feeSchedule) || !["none","insured","selfInsured"].includes(i.funding) || !["none","workplace","selfBought"].includes(i.household.coverage)) return "Invalid scenario setting";
    if (![i.benefitNetwork,i.insuranceNetwork].every(n=>["unknown","participating","nonparticipating"].includes(n))) return "Invalid network status";
    if (!Number.isInteger(i.neededMonth)||!bounded(i.neededMonth,12,1)||!Number.isInteger(i.currentPolicyYear)||!bounded(i.currentPolicyYear,100,1)) return "Invalid policy year or treatment month";
    if (!bounded(i.deductibleAlreadyMet,1e7)||!bounded(i.lifetimeDeductibleAlreadyMet,1e7)||!Object.values(i.growth).every(n=>bounded(n,100))||!bounded(i.aiWhatIf.reductionPercent,20)) return "Invalid growth, deductible or AI sensitivity";
    if (typeof i.waitingPeriodsFinished!=="boolean" || typeof i.aiWhatIf.enabled!=="boolean" || !i.policyOverrides || !i.allowedFeeOverrides) return "Invalid policy assumptions";
    for (const override of Object.values(i.policyOverrides)) {
      if (override.stages!==undefined && (!Array.isArray(override.stages) || override.stages.length<1 || override.stages.length>5 || override.stages.some(stage=>
        !stage || !bounded(stage.cap,1e7) || !bounded(stage.basic,1) || !bounded(stage.major,1) ||
        (stage.outBasic!==undefined&&!bounded(stage.outBasic,1)) || (stage.outMajor!==undefined&&!bounded(stage.outMajor,1)) ||
        Object.keys(stage).some(key=>!["cap","basic","major","outBasic","outMajor"].includes(key))))) return "Invalid custom policy stages";
    }
    if (i.audience==="household") {
      if (!Array.isArray(i.household.members)||!i.household.members.length||i.household.members.length>20||(!i.household.family && i.household.members.length!==1)) return "Invalid household size";
      if (!bounded(i.household.employerPremiumPercent,100)||!bounded(i.household.employerMembershipPercent,100)) return "Invalid household contribution";
      if (new Set(i.household.members.map(m=>m.id)).size!==i.household.members.length) return "Member IDs must be unique";
      for (const m of i.household.members) {
        if (!Number.isInteger(m.age)||!bounded(m.age,120)||!Object.hasOwn(normalizeCareMix({none:0,routine:0,light:0,moderate:0,extensive:0}),m.care)) return "Invalid member age or care";
        if (typeof m.id!=="string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(m.id) || ["__proto__","constructor","prototype"].includes(m.id)) return "Invalid member identifier";
        if (m.customProcedures && (!Array.isArray(m.customProcedures) || m.customProcedures.length>200 || m.customProcedures.some(u=>
          !Number.isInteger(u.quantity)||!bounded(u.quantity,1000)||typeof u.code!=="string"||
          (u.month!==undefined&&(!Number.isInteger(u.month)||!bounded(u.month,12,1)))||
          (u.normalFee!==undefined&&!bounded(u.normalFee,1e7))||(u.benefitFee!==undefined&&!bounded(u.benefitFee,1e7))||
          (u.category!==undefined&&!["preventive","basic","major"].includes(u.category))))) return "Invalid custom procedure assumptions";
        if (m.futureCare && (m.futureCare.length>4||m.futureCare.some(c=>!["none","routine","light","moderate","extensive"].includes(c)))) return "Invalid future care";
      }
    } else {
      const w=i.workforce;
      makeWeightedPopulation(w);
      if (![w.insuranceContributionIndividualPercent,w.insuranceContributionFamilyPercent,w.membershipContributionPercent].every(n=>bounded(n,100)) || ![w.insuranceIndividualMonthlyHelp,w.insuranceFamilyMonthlyHelp,w.asoMonthlyPerLife,w.employeeMonthlyContribution,w.customAllowance].every(n=>bounded(n,1e7)) || !bounded(w.allowanceGrowthPercent,100)) return "Invalid workforce funding";
      if (!["percent","dollars"].includes(w.insuranceSupportMode)||!["equalBudget","custom"].includes(w.allowanceMode)||Object.values(w.careMix).some(n=>!bounded(n,1e7))) return "Invalid workforce assumptions";
    }
  } catch { return "Malformed scenario inputs"; }
}
function resolvePolicy(base:InsurancePlan,i:ScenarioInputs,route:Route,yearIndex:number):InsurancePlan {
  const state={...base,...base.byState?.[i.state]};
  const py=route.current?i.currentPolicyYear+yearIndex:yearIndex+1;
  const override=i.policyOverrides[base.id] ?? {};
  const stages=override.stages ?? state.stages;
  const stage=stages?.[Math.min(py-1,stages.length-1)];
  // Stages are already resolved here. Do not let calculateClaims reapply them over explicit scalar overrides.
  const p:InsurancePlan={...state,...stage,...override,stages:undefined};
  if (base.id==="delta" && i.state==="CA" && override.waitMajor===undefined) p.waitMajor=6;
  if (i.audience==="employer" && !route.current) {
    p.waitBasic=override.waitBasic ?? 0;p.waitMajor=override.waitMajor ?? 0;
  }
  return p;
}
/** Uses initial age mix for premiums throughout the horizon; care age advances separately. */
export function insuranceAnnualPremium(p:InsurancePlan,c:Cohort):number|null {
  if (c.tier==="individual") return p.monthly===null?null:p.monthly*12;
  if (p.familyMonthly!==null) return p.familyMonthly*12;
  if (!p.familyEstimate||p.monthly===null) return null;
  const units=c.members.reduce((sum,m,k)=>sum+(k===0||m.age>=19?1:0.5),0);
  return p.monthly*units*12;
}
function validPolicy(p:InsurancePlan):boolean {
  return [p.deductible,p.preventive,p.basic,p.major,p.cap,p.allowed,p.waitBasic,p.waitMajor].every(n=>Number.isFinite(n)&&n>=0) &&
    [p.preventive,p.basic,p.major,p.allowed,p.outPreventive??0,p.outBasic??0,p.outMajor??0].every(n=>n<=1 && n>=0) &&
    (p.familyDeductible===null || bounded(p.familyDeductible,1e7)) &&
    Object.values(p.frequencyLimits ?? {}).every(n=>Number.isInteger(n)&&bounded(n,1000)) &&
    Object.values(p.lifetimeLimits ?? {}).every(n=>bounded(n,1e9)) &&
    Object.values(p.categories ?? {}).every(c=>["preventive","basic","major"].includes(c)) &&
    (p.monthly===null || bounded(p.monthly,1e7)) && (p.familyMonthly===null || bounded(p.familyMonthly,1e7));
}
function aggregateFeeGroups(groups:FeeGroup[]):FeeGroup[] {
  const map=new Map<string,FeeGroup>();
  for (const g of groups) {
    const k=[g.code,g.normalUnitFee,g.appliedUnitFee,g.growthFactor,g.expenseFactor].join(":");
    const old=map.get(k);
    if(old){old.quantity+=g.quantity;old.normalTotal+=g.normalTotal;old.chargedTotal+=g.chargedTotal;}else map.set(k,{...g});
  }
  return Array.from(map.values());
}
/** Five independent years; weighted expected amounts are deliberately not rounded to whole cents. */
export function calculateScenario(i:ScenarioInputs,caseType:ScenarioCase="base",dataset?:Dataset):ComparisonResult {
  const plans=dataset?.plans ?? INSURANCE_PLANS, procedures=dataset?.procedures ?? PROCEDURES;
  const bad=invalidReason(i);
  // API callers normally pass normalized input; malformed direct calls get visible unknown rows, not a crash or invented valid totals.
  if (!i || typeof i!=="object" || !i.household || !i.workforce || !i.growth || !i.aiWhatIf || !i.policyOverrides || !i.allowedFeeOverrides) i=createDefaultScenario();
  const employer=i?.audience==="employer";
  const hasCurrent=employer?i.funding!=="none":i?.household?.coverage!=="none";
  const routes:Route[]=[
    {id:"baseline",name:hasCurrent ? employer&&i.funding==="selfInsured" ? "Current self-insured benefit" : "Current insurance" : "No dental plan",kind:"baseline",planId:hasCurrent?i.currentPlanId:undefined,current:hasCurrent},
    {id:"benefit",name:PRODUCT.name,kind:"benefit",benefit:true,app:true},
    {id:"app",name:"Personal AI Dentist app only",kind:"app",app:true},
    ...(hasCurrent?[{id:"current-app",name:"Current insurance + Personal AI Dentist",kind:"currentApp" as const,planId:i.currentPlanId,current:true,app:true}]:[]),
    ...(employer?[{id:"benefit-budget",name:`${PRODUCT.name} + dental care budget`,kind:"careBudget" as const,benefit:true,app:true,budget:true}]:[]),
    ...plans.map(p=>({id:`insurance:${p.id}`,name:p.name,kind:"insurance" as const,planId:p.id})),
  ];
  let cohorts:Cohort[]=[];
  if (!bad) cohorts=employer?makeWeightedPopulation(i.workforce):[{id:"household",tier:i.household.family?"family":"individual",weight:1,members:i.household.members}];
  const count={individualMemberships:0,familyMemberships:0,coveredLives:0,representativeCount:cohorts.length};
  cohorts.forEach(c=>{count[c.tier==="family"?"familyMemberships":"individualMemberships"]+=c.weight;count.coveredLives+=c.weight*c.members.length;});
  const warnings:string[]=[];
  if(bad) warnings.push(bad);
  if(i.benefitNetwork==="unknown") warnings.push("Participating-dentist fees are assumed, not a verified network match. Confirm the exact dentist and written treatment price.");
  if(i.insuranceNetwork==="unknown") warnings.push("Insurance participation is assumed, independently of the discount network; no dentist match is verified.");
  if(i.country!=="US") warnings.push("App memberships are shown in USD. U.S. treatment and insurance prices are not local estimates for your country; total care costs remain unknown.");
  if(employer&&!i.workforce.eligibilityConfirmed) warnings.push("Multi-state workforce rollout eligibility is unconfirmed; shown Benefit costs assume all modeled members are in the selected eligible state.");
  if(employer&&count.coveredLives===0) warnings.push("No enrollment: add enrollment before comparing savings or recommendations.");
  warnings.push("Historical insurance rows are illustrative October 2026 examples, not live/local/group offers. No matched-offer ranking is invented.",
    "PPO allowed fees default to 65% of normal fees; plan-specific entered fees take precedence. Extras and unmodeled policy restrictions may apply.");
  if(!employer) warnings.push("Later-year repair/major examples default to checkups unless future care is entered. Custom procedure lists apply to year one only. Family premium rating ages are held at the initial mix.");
  if(Array.isArray(i.household.members) && i.household.members.some(member=>Array.isArray(member?.customProcedures) && member.customProcedures.some(use=>/^D6[01]\d{2}$/.test(use?.code) || procedures.some(procedure=>procedure.id===use?.code&&procedure.implant)))) {
    warnings.push("Implant custom work requires a dentist/coder review and a written office quote. D6065 is an implant-supported crown with no separate D6056 abutment. D6056 is a prefabricated abutment and needs a matching abutment-supported crown; no verified fee is loaded for D6058. Procedures are independent entries with no tooth identity, so their combination is not validated. Implant fees are illustrative; laboratory charges, scans, grafts, sedation and other extras remain unknown.");
  }
  const cohortYears=new Map<string,PlanYearResult[][]>();
  const rows:ComparisonRow[]=[];
  for(const route of routes){
      const base=plans.find(p=>p.id===route.planId);
    const ledgers=new Map<string,ClaimLedger>();
    const perYear:PlanYearResult[][]=[];
    const years:PlanYearResult[]=[];
    for(let y=0;y<5;y++){
      const aggregate=zeroYear(y+1);
      aggregate.individualMemberships=count.individualMemberships;aggregate.familyMemberships=count.familyMemberships;aggregate.coveredLives=count.coveredLives;
      const priceGrowth=(1+i.growth.premiumPercent/100)**y, careGrowth=(1+i.growth.treatmentPercent/100)**y, memberGrowth=(1+i.growth.membershipPercent/100)**y;
      const factor=caseType==="aiWhatIf" && i.aiWhatIf.enabled && route.app?1-i.aiWhatIf.reductionPercent/100:1;
      const policy=base?resolvePolicy(base,i,route,y):undefined;
      const actualCurrent=!!(route.current && base && i.policyOverrides[base.id]?.verified);
      let availability:Availability=policy && !route.current ? policy.availability ?? (policy.seedStatus==="verifiedQuote"?"eligible":"unmatched") : "eligible";
      if(policy?.supportedStates&&!policy.supportedStates.includes(i.state)&&!actualCurrent) availability=route.current?"needsReview":"ineligible";
      if(route.benefit&&(i.country!=="US"||PRODUCT.excludedStates.includes(i.state))) availability="ineligible";
      aggregate.availability=availability;
      aggregate.priceStatus=policy ? actualCurrent?"verifiedQuote":policy.seedStatus : "sourcedExample";
      aggregate.sourceIds=policy?.sourceIds ?? (route.app?["product:approved","fees:historical"]:["fees:historical"]);
      if(policy) aggregate.notes.push(policy.priceBasis,policy.note,...(policy.fieldAssumptions ?? []));
      if(policy && i.policyOverrides[policy.id]?.sourceUrl) aggregate.notes.push(`Entered policy source: ${i.policyOverrides[policy.id].sourceUrl}; source date: ${i.policyOverrides[policy.id].sourceDate ?? "not supplied"}.`);
      if(policy?.seedStatus==="historicalExample") aggregate.notes.push("Historical illustrative reference; not a live/local/group offer.");
      if(policy?.referenceState&&policy.referenceState!==i.state&&!policy.byState?.[i.state]) aggregate.notes.push(`Uses a labeled ${policy.referenceState} price reference, not a ${i.state} quote.`);
      if(route.benefit) aggregate.notes.push("Discount plan, not insurance. Members pay dentists directly. No annual cap on using applicable discounts; dentist bills are additional.");
      if(route.benefit && i.benefitNetwork==="nonparticipating") aggregate.notes.push("Dentist is nonparticipating: no network discount is applied.");
      if(route.benefit && i.benefitBilling==="monthly") aggregate.notes.push("Monthly billing has no 12-month commitment. Comparisons assume 12 months of use.");
      if(route.current&&employer&&i.funding==="selfInsured") aggregate.notes.push("Self-insured: no retail premium. ASO uses covered lives. Employee contributions are capped at modeled claims plus ASO per membership; no reserves/stop-loss modeled.");
      if(policy) {
        aggregate.notes.push(`Year ${route.current?i.currentPolicyYear+y:y+1} modeled insurer cap: ${policy.noAnnualCap?"no annual dollar cap":`$${cents(policy.cap*(1+i.growth.capPercent/100)**y)} per person`}; preventive payments ${policy.preventiveCounts?"count toward":"do not count toward"} the cap.`);
        if(i.deductibleAlreadyMet>0||i.lifetimeDeductibleAlreadyMet>0) aggregate.notes.push("Entered deductible already-met amount applies to each modeled person, subject to the policy family cap; only lifetime deductible met amounts carry forward.");
      }
      aggregate.assumptionIds=["fees:historical","allowed:editable-65-percent","five-year:assumed-growth",...(caseType==="aiWhatIf"&&route.app?["ai:nonroutine-expense-sensitivity"]:[])];
      if(bad){years.push(unprice(aggregate,bad));perYear.push([]);continue;}
      if(route.planId&&!policy){years.push(unprice(aggregate,"Current policy is missing; no zero premium assumed"));perYear.push([]);continue;}
      if(policy&&!validPolicy(policy)){years.push(unprice(aggregate,"Invalid policy amounts"));perYear.push([]);continue;}
      if(availability==="ineligible"||availability==="needsReview"){years.push(unprice(aggregate,"Eligibility or exact policy requires review",availability));perYear.push([]);continue;}
      if(i.country!=="US") {
        unprice(aggregate,"U.S. treatment/insurance estimates are not valid local prices; only app membership is informational");
        if(route.id==="app") aggregate.membership=cohorts.reduce((sum,c)=>sum+(resolveMembershipPrice("app",c.tier,c.members.length).annual ?? 0)*memberGrowth*c.weight,0);
        years.push(aggregate);perYear.push([]);continue;
      }
      const individuals:PlanYearResult[]=[];
      for(const c of cohorts){
        const part=zeroYear(y+1,availability);
        let membership=0;
        if(route.app){
          const m=resolveMembershipPrice(route.benefit?"benefit":"app",c.tier,c.members.length,i.benefitBilling,i.benefitFullFamilyQuote);
          if(m.annual===null){unprice(part,m.reason!);individuals.push(part);continue;}
          membership=cents(m.annual*memberGrowth);
        }
        part.membership=membership;
        const people=c.members.map(m=>({id:m.id,age:m.age+y,procedures:buildCareBasket(employer?m.care:y===0?m.care:m.futureCare?.[y-1] ?? (["light","moderate","extensive"].includes(m.care)?"routine":m.care),m.age+y,y===0?m.customProcedures:undefined)}));
        if(policy){
          const prior=ledgers.get(c.id);
          const ledger=prior ? policy.lifetimeDeductible?prior:{personDeductibles:{},familyDeductible:0,lifetimePaid:prior.lifetimePaid}:undefined;
          const claims=calculateClaims(policy,people,procedures,route.current?i.currentPolicyYear+y:y+1,ledger,{
            network:i.insuranceNetwork,neededMonth:i.neededMonth,waitingPeriodsFinished:!!route.current&&i.waitingPeriodsFinished,
            growthFactor:careGrowth,expenseFactor:factor,capGrowthFactor:(1+i.growth.capPercent/100)**y,
            allowedFeeOverrides:i.allowedFeeOverrides[policy.id],deductibleAlreadyMet:route.current&&y===0?i.deductibleAlreadyMet:0,
            lifetimeDeductibleAlreadyMet:route.current?i.lifetimeDeductibleAlreadyMet:0,cohortId:c.id,cohortWeight:c.weight,
          });
          ledgers.set(c.id,claims.ledger);
          part.patientTreatment=claims.patientTreatment;part.insurerOrPlanPaidClaims=claims.insurerPaid;part.claimAudit=claims.audit;
          if(policy.kind==="hmo") {
            if(route.current&&employer&&i.funding==="selfInsured") unprice(part,"HMO underlying plan/provider payments are unknown; cannot estimate self-insured claims from copays");
            part.insurerOrPlanPaidClaims=null;
            part.notes.push("HMO provider/insurer payments are unknown. Patient copays and premium are modeled, not retail-minus-copay invented claims.");
          }
          part.feeGroups=claims.audit.map(a=>({code:a.code,name:a.name,quantity:a.quantity,normalUnitFee:a.unitNormalFee,appliedUnitFee:policy.kind==="hmo"?a.charged/a.quantity/careGrowth/a.expenseFactor:Math.abs(a.charged-a.normal)<0.005?a.unitNormalFee:a.unitAllowedFee,growthFactor:careGrowth,expenseFactor:a.expenseFactor,normalTotal:a.normal,chargedTotal:a.charged}));
          if(claims.unpricedReasons.length) unprice(part,claims.unpricedReasons.join("; "));
          const self=route.current&&employer&&i.funding==="selfInsured";
          const premium=self?0:insuranceAnnualPremium(policy,c);
          if(premium===null){unprice(part,"Matching family/individual premium missing; not assumed zero");}
          part.fullInsurancePremium=premium===null?null:cents(premium*priceGrowth);
          if(self){
            part.ASO=cents(i.workforce.asoMonthlyPerLife*c.members.length*12*priceGrowth);
            part.employeePlanContribution=Math.min(i.workforce.employeeMonthlyContribution*12,(part.insurerOrPlanPaidClaims ?? 0)+part.ASO);
          }else if(employer){
            const w=i.workforce;
            part.employerPremiumSupport=Math.min(part.fullInsurancePremium ?? 0,w.insuranceSupportMode==="dollars"?(c.tier==="family"?w.insuranceFamilyMonthlyHelp:w.insuranceIndividualMonthlyHelp)*12:(part.fullInsurancePremium ?? 0)*(c.tier==="family"?w.insuranceContributionFamilyPercent:w.insuranceContributionIndividualPercent)/100);
          }else if(route.current&&i.household.coverage==="workplace") part.employerPremiumSupport=(part.fullInsurancePremium ?? 0)*i.household.employerPremiumPercent/100;
        }else{
          for(const person of people) for(const use of person.procedures){
            const p=procedures.find(p=>p.id===use.code);
            if(!p||!Number.isInteger(use.quantity)||use.quantity<0||use.quantity>1000||(use.normalFee!==undefined&&!bounded(use.normalFee,1e7))||(use.benefitFee!==undefined&&!bounded(use.benefitFee,1e7))){unprice(part,"Invalid or unknown procedure fee/quantity");continue;}
            const unit=use.normalFee ?? p.cash;
            const exp=p.category==="preventive"?1:factor;
            const schedule=i.feeSchedule==="sample8"?p.ci8:i.feeSchedule==="sample3"?p.ci3:p.pos;
            // Full CI-3 only: a strictly lower normal fee, or D6000–D6199, receives 20% off normal.
            // An entered participating fee is authoritative, not a base for another discount.
            const scheduledFee=i.feeSchedule==="sample3" && (unit<schedule || /^D6[01]\d{2}$/.test(p.id))?unit*0.8:Math.min(unit,schedule);
            const applied=route.benefit&&i.benefitNetwork!=="nonparticipating"?use.benefitFee ?? scheduledFee:unit;
            const normal=cents(unit*use.quantity*careGrowth*exp), charged=cents(applied*use.quantity*careGrowth*exp);
            if(part.patientTreatment!==null) part.patientTreatment=cents(part.patientTreatment+charged);
            part.feeGroups.push({code:p.id,name:p.name,quantity:use.quantity,normalUnitFee:unit,appliedUnitFee:applied,growthFactor:careGrowth,expenseFactor:exp,normalTotal:normal,chargedTotal:charged});
          }
        }
        const sponsor=route.budget?1:employer?i.workforce.membershipContributionPercent/100:i.household.employerMembershipPercent/100;
        part.employerMembershipSupport=membership*sponsor;
        if(route.budget && part.priced){
          const baselineParts=cohortYears.get("baseline")?.[y] ?? [];
          const tier=cohorts.reduce((v,cc,j)=>{if(cc.tier===c.tier){v.total+=(baselineParts[j]?.employerCost ?? 0)*cc.weight;v.count+=cc.weight;}return v;},{total:0,count:0});
          const custom=i.funding==="none"||i.workforce.allowanceMode==="custom";
          if(!custom && baselineParts.some((bp,j)=>cohorts[j].tier===c.tier&&!bp.priced)) unprice(part,"Equal budget unavailable because current tier employer spending is unknown");
          const allowance=custom?i.workforce.customAllowance*(1+i.workforce.allowanceGrowthPercent/100)**y:Math.max(0,(tier.count?tier.total/tier.count:0)-membership);
          part.careAllowanceAvailable=allowance;part.careAllowanceUsed=Math.min(allowance,part.patientTreatment ?? 0);part.careAllowanceUnused=allowance-part.careAllowanceUsed;
        }
        if(part.priced){
          const self=!!(route.current&&employer&&i.funding==="selfInsured");
          const help=part.employerPremiumSupport!+part.employerMembershipSupport!+part.careAllowanceUsed!;
          part.employerCost=self?part.insurerOrPlanPaidClaims!+part.ASO!-part.employeePlanContribution!+part.employerMembershipSupport!+part.careAllowanceUsed!:help;
          part.memberCost=part.fullInsurancePremium!+membership+part.patientTreatment!+part.employeePlanContribution!-help;
          part.combinedCost=part.employerCost+part.memberCost;
        }
        individuals.push(part);
      }
      perYear.push(individuals);
      for(let n=0;n<cohorts.length;n++){
        const part=individuals[n],weight=cohorts[n].weight;
        for(const k of ["fullInsurancePremium","membership","patientTreatment","insurerOrPlanPaidClaims","ASO","employerPremiumSupport","employerMembershipSupport","employeePlanContribution","careAllowanceAvailable","careAllowanceUsed","careAllowanceUnused","memberCost","employerCost","combinedCost"] as const){
          if(aggregate[k]!==null) aggregate[k]=part[k]===null?null:aggregate[k]!+part[k]!*weight;
        }
        for(const note of part.notes) if(!aggregate.notes.includes(note)) aggregate.notes.push(note);
        if(!part.priced){aggregate.priced=false;aggregate.availability=part.availability;aggregate.notes.push(...part.notes);}
        aggregate.claimAudit.push(...part.claimAudit);
        aggregate.feeGroups.push(...part.feeGroups.map(g=>({...g,quantity:g.quantity*weight,normalTotal:g.normalTotal*weight,chargedTotal:g.chargedTotal*weight})));
      }
      aggregate.feeGroups=aggregateFeeGroups(aggregate.feeGroups);
      if(i.country!=="US") {
        const informationalMembership=aggregate.membership;
        unprice(aggregate,"U.S. treatment/insurance estimates are not valid local prices; only app membership is informational",route.benefit?"ineligible":"needsReview");
        if(route.id==="app") aggregate.membership=informationalMembership;
      }
      if(!aggregate.priced){aggregate.memberCost=null;aggregate.employerCost=null;aggregate.combinedCost=null;}
      years.push(aggregate);
    }
    cohortYears.set(route.id,perYear);
    rows.push({id:route.id,name:route.name,kind:route.kind,planId:route.planId,
      limitLabel:route.benefit?"No cap on discount use; treatment is additional":base?base.noAnnualCap?"No annual insurer payment cap; coverage limits still apply":`Insurer payment cap: $${base.cap} per person (stages may apply)`:"No treatment payment benefit",
      priceBasis:base?.priceBasis ?? "Approved retail membership; illustrative provider fees",
      rankingEligible:years[0].priced&&years[0].availability==="eligible"&&(count.individualMemberships+count.familyMemberships)>0,
      sourceIds:years[0].sourceIds,years});
  }
  const result:ComparisonResult={caseType,baselineId:"baseline",rows,recommendation:{optionId:"baseline",lowestCostId:null,headline:"Review assumptions",reasons:[],cautions:[],costShift:false,lowerThanExamples:0,comparableExamples:0},normalizedMix:normalizeCareMix(i.workforce.careMix),cohorts:count,warnings,dataVersion:dataset?.dataVersion ?? DATA_VERSION};
  result.recommendation=recommend(i,result);
  return result;
}
