import { describe, expect, it } from "vitest";
import { buildCareBasket, buildSavingsBridge, calculateClaims, calculateScenario as engineScenario, createDefaultScenario, INSURANCE_PLANS as PUBLIC_INSURANCE_PLANS, makeWeightedPopulation, normalizeCareMix, PRODUCT, resolveMembershipPrice } from "../shared/dentalCalculator";
import type { CareLevel, ClaimLedger, ComparisonResult, InsurancePlan, Procedure, ScenarioCase, ScenarioInputs } from "../shared/dentalCalculator/types";
import frozenPlans from "../shared/dentalCalculator/fixtures/insurance-historical-seeds.json";
import frozenProcedures from "../shared/dentalCalculator/fixtures/procedures-historical-seeds.json";
// New research can add/change the public dataset without rewriting these October arithmetic fixtures.
const INSURANCE_PLANS:InsurancePlan[]=(frozenPlans as InsurancePlan[]).map(p=>({...p,availability:"unmatched",market:"retailGroupBudget"}));
const PROCEDURES:Procedure[]=frozenProcedures as Procedure[];
const dataset={plans:INSURANCE_PLANS,procedures:PROCEDURES};
const calculateScenario=(i:ScenarioInputs,c:ScenarioCase="base",d:typeof dataset=dataset)=>engineScenario(i,c,d);
const near=(actual:number|null,expected:number,precision=6)=>{expect(actual).not.toBeNull();expect(actual!).toBeCloseTo(expected,precision);};
const year=(r:ComparisonResult,id:string,y=0)=>r.rows.find(row=>row.id===id)!.years[y];
const flat=(audience:"household"|"employer"="household")=>{const i=createDefaultScenario(audience);i.growth={premiumPercent:0,treatmentPercent:0,membershipPercent:0,capPercent:0};return i;};
const current=(level:CareLevel="routine",plan="cigna")=>{const i=flat();i.household.coverage="selfBought";i.household.members[0].care=level;i.currentPlanId=plan;return i;};
const claim=(p:Partial<InsurancePlan>={},quantity=1,expenseFactor=1)=>calculateClaims({...INSURANCE_PLANS[0],...p},[{id:"p",age:40,procedures:[{code:"D2392",quantity}]}],PROCEDURES,1,undefined,{waitingPeriodsFinished:true,expenseFactor});

describe("frozen fixtures and product configuration",()=>{
  it("preserves exact eight historical numeric records and fifteen procedures",()=>{
    expect(frozenPlans).toHaveLength(8);expect(frozenProcedures).toHaveLength(15);
    // Frozen arithmetic inputs above stay independent; public scoped benefit/source corrections
    // and separate research additions must not replace any October premium identity/history.
    for(const original of frozenPlans){const p=PUBLIC_INSURANCE_PLANS.find(p=>p.id===original.id)!;expect(p).toBeDefined();for(const k of ["id","name","short","monthly","familyMonthly","familyEstimate","publishedType","priceBasis","sourceUrl","seedVerifiedDate","seedStatus"] as const)expect(p[k]).toEqual(original[k]);}
    expect(PROCEDURES).toEqual(frozenProcedures);
    expect(PRODUCT.appIndividualAnnual).toBe(74.99);expect(PRODUCT.appFamilyAnnual).toBe(149.99);expect(PRODUCT.appAdditionalMemberAnnual).toBe(19.99);
  });
  it("defaults are independent complete drafts and employer defaults match the contract",()=>{
    const a=createDefaultScenario(),b=createDefaultScenario("employer");a.household.members[0].age=1;expect(createDefaultScenario().household.members[0].age).toBe(40);
    expect(a.household.coverage).toBe("none");expect(a.state).toBe("CA");expect(a.benefitBilling).toBe("annual");expect(b.currentPlanId).toBe("cigna");expect(b.funding).toBe("insured");expect(b.workforce.careMix).toEqual({none:30,routine:45,light:15,moderate:9,extensive:1});
  });
});
describe("section 24 independent household arithmetic",()=>{
  it("1–5: routine cash, national network, annual/monthly Benefit and app totals",()=>{
    const i=flat(),r=calculateScenario(i);near(year(r,"baseline").memberCost,510);near(year(r,"benefit").patientTreatment,233);near(year(r,"benefit").memberCost,383);near(510-year(r,"benefit").memberCost!,127);near(year(r,"app").memberCost,584.99);near(year(r,"app").patientTreatment,510);
    i.benefitBilling="monthly";near(year(calculateScenario(i),"benefit").memberCost,413);
  });
  it("6–8: Cigna routine premium, workplace subsidy, current plus actual app",()=>{
    const i=current();let r=calculateScenario(i);near(year(r,"baseline").fullInsurancePremium,456);near(year(r,"baseline").patientTreatment,0);near(year(r,"current-app").memberCost,530.99);near(456-year(r,"benefit").memberCost!,73);
    i.household.coverage="workplace";i.household.employerPremiumPercent=80;r=calculateScenario(i);
    near(year(r,"baseline").employerCost,364.8);near(year(r,"baseline").memberCost,91.2);near(year(r,"benefit").memberCost!-91.2,291.8);near(year(r,"current-app").memberCost,166.19);expect(r.recommendation.optionId).toBe("baseline");
  });
  it("9: Guardian routine insurance beats Benefit without suppressing the winner",()=>{const r=calculateScenario(current("routine","guardian_starter"));near(year(r,"baseline").memberCost,204);near(year(r,"benefit").memberCost!-204,179);expect(r.recommendation.optionId).toBe("baseline");});
  it("10: no visits is fees only and uninsured zero is not a savings claim",()=>{
    const i=current("none");let r=calculateScenario(i);near(year(r,"baseline").memberCost,456);near(year(r,"benefit").memberCost,150);near(buildSavingsBridge(year(r,"baseline"),year(r,"benefit"))!.care.change,0);
    i.household.coverage="none";r=calculateScenario(i);near(year(r,"baseline").memberCost,0);near(year(r,"benefit").memberCost,150);expect(r.recommendation.optionId).toBe("baseline");expect(r.recommendation.headline).toMatch(/added spending/);
  });
  it("11: two adults and two under-13 children use actual age-specific cleaning fees",()=>{
    const i=flat();i.household.family=true;i.household.members=[40,38,12,11].map((age,k)=>({id:`p${k}`,age,care:"routine"}));let r=calculateScenario(i);
    near(year(r,"baseline").patientTreatment,1876);near(year(r,"benefit").patientTreatment,864);near(year(r,"benefit").memberCost,1164);
    i.benefitBilling="monthly";near(year(calculateScenario(i),"benefit").memberCost,1224);
  });
  it("12: six-person app is 189.97; Benefit is unknown until full verified quote",()=>{
    const i=flat();i.household.family=true;i.household.members=Array.from({length:6},(_,k)=>({id:`p${k}`,age:20+k,care:"routine"}));let r=calculateScenario(i);
    near(year(r,"app").membership,189.97);expect(year(r,"benefit").memberCost).toBeNull();expect(year(r,"benefit").membership).toBeNull();expect(r.rows.find(r=>r.id==="benefit")!.rankingEligible).toBe(false);
    i.benefitFullFamilyQuote={annual:450,sourceDate:"2026-12-06",sourceUrl:"https://example.org/verified-quote"};r=calculateScenario(i);near(year(r,"benefit").membership,450);near(year(r,"benefit").patientTreatment,1398);
  });
  it("13: current Cigna moderate exact deductible and insurer payment arithmetic",()=>{
    const r=calculateScenario(current("moderate"));const b=year(r,"baseline");near(b.feeGroups.reduce((n,g)=>n+g.normalTotal,0),3704);near(b.claimAudit.reduce((n,a)=>n+a.allowed,0),2407.6);near(b.insurerOrPlanPaidClaims,1344.55);near(b.patientTreatment,1063.05);near(b.memberCost,1519.05);near(year(r,"benefit").memberCost,1767);near(year(r,"benefit").memberCost!-b.memberCost!,247.95);
  });
  it("14: extensive Cigna caps payment, not patient costs; network fees persist",()=>{
    const r=calculateScenario(current("extensive")),b=year(r,"baseline");near(b.claimAudit.reduce((n,a)=>n+a.normal,0),6919);near(b.claimAudit.reduce((n,a)=>n+a.allowed,0),4497.35);near(b.insurerOrPlanPaidClaims,1500);near(b.patientTreatment,2997.35);near(b.memberCost,3453.35);near(year(r,"benefit").memberCost,3292);near(b.memberCost!-year(r,"benefit").memberCost!,161.35);
    expect(b.claimAudit.at(-1)!.charged).toBe(b.claimAudit.at(-1)!.allowed);
  });
  it("15: samples stay distinct; the national default is not auto-cheapest",()=>{const i=flat();for(const [schedule,bills,total]of [["national",233,383],["sample8",259,409],["sample3",202,352]] as const){i.feeSchedule=schedule;const r=calculateScenario(i);near(year(r,"benefit").patientTreatment,bills);near(year(r,"benefit").memberCost,total);}});
});
describe("section 24 claims and sensitivity arithmetic",()=>{
  it("16: a 320 filling at 65% allowed, 50 deductible and 80% share",()=>{const r=claim();near(r.allowedTotal,208);near(r.insurerPaid,126.4);near(r.patientTreatment,81.6);near(r.audit[0].deductibleApplied,50);});
  it("17: cap 100 means patient 108, not deductible double-counting",()=>{const r=claim({cap:100});near(r.insurerPaid,100);near(r.patientTreatment,108);});
  it("18: AI expense reduction precedes allowed, deductible, coinsurance and cap",()=>{const r=claim({},1,0.9);near(r.normalTotal,288);near(r.allowedTotal,187.2);near(r.insurerPaid,109.76);near(r.patientTreatment,77.44);near(r.audit[0].unitNormalFee,320);near(r.audit[0].unitAllowedFee,208);near(r.audit[0].expenseFactor,0.9);});
  it("19–20: routine AI is unchanged; base never changes with slider, current-app claims equal current",()=>{
    const i=current();const base=calculateScenario(i);i.aiWhatIf={enabled:true,reductionPercent:20};expect(calculateScenario(i)).toEqual(base);const what=calculateScenario(i,"aiWhatIf");
    for(const row of base.rows){const w=year(what,row.id),b=year(base,row.id);near(w.patientTreatment,b.patientTreatment!);near(w.insurerOrPlanPaidClaims,b.insurerOrPlanPaidClaims!);near(w.combinedCost,b.combinedCost!);}
    near(year(base,"current-app").insurerOrPlanPaidClaims,year(base,"baseline").insurerOrPlanPaidClaims!);near(year(base,"current-app").patientTreatment,year(base,"baseline").patientTreatment!);
  });
  it("21: annual person caps and family deductible caps are real ledgers",()=>{
    const people=Array.from({length:4},(_,k)=>({id:`p${k}`,age:40,procedures:[{code:"D2392",quantity:1}]}));
    const r=calculateClaims(INSURANCE_PLANS[0],people,PROCEDURES,1,undefined,{waitingPeriodsFinished:true});
    // Three deductibles of 50; fourth shares the exhausted 150 family deductible.
    near(r.insurerPaid,3*126.4+166.4);near(r.ledger.familyDeductible,150);expect(r.audit.map(a=>a.deductibleApplied)).toEqual([50,50,50,0]);
    const noCap=calculateClaims({...INSURANCE_PLANS[0],noFamilyDeductibleCap:true},people,PROCEDURES,1,undefined,{waitingPeriodsFinished:true});near(noCap.insurerPaid,4*126.4);near(noCap.ledger.familyDeductible,200);
    const capped=calculateClaims({...INSURANCE_PLANS[0],cap:100},people,PROCEDURES,1,undefined,{waitingPeriodsFinished:true});near(capped.insurerPaid,400);
  });
  it("21: lifetime deductible persists and annual deductible resets over five years",()=>{
    const i=current("routine","humana_preventive");let r=calculateScenario(i);near(year(r,"baseline",0).patientTreatment,50);for(let y=1;y<5;y++)near(year(r,"baseline",y).patientTreatment,0);
    i.policyOverrides.humana_preventive={lifetimeDeductible:false};r=calculateScenario(i);for(let y=0;y<5;y++)near(year(r,"baseline",y).patientTreatment,50);
    i.policyOverrides.humana_preventive={};i.lifetimeDeductibleAlreadyMet=50;r=calculateScenario(i);for(let y=0;y<5;y++)near(year(r,"baseline",y).patientTreatment,0);
  });
  it("21: lifetime code payment caps carry independently from annual cap resets",()=>{
    const p={...INSURANCE_PLANS[0],lifetimeLimits:{D2392:200}};const people=[{id:"p",age:40,procedures:[{code:"D2392",quantity:1}]}];let ledger:ClaimLedger|undefined;
    for(const expected of [126.4,73.6,0,0,0]){const r=calculateClaims(p,people,PROCEDURES,2,ledger?{personDeductibles:{},familyDeductible:0,lifetimePaid:ledger.lifetimePaid}:undefined,{waitingPeriodsFinished:true});near(r.insurerPaid,expected);ledger=r.ledger;}
  });
  it("22: major-not-covered remains patient liability with no annual cap",()=>{const p=INSURANCE_PLANS.find(p=>p.id==="humana_preventive")!;const r=calculateClaims(p,[{id:"p",age:40,procedures:[{code:"D2750",quantity:1}]}],PROCEDURES,1);near(r.patientTreatment,1011.4);near(r.insurerPaid,0);near(r.audit[0].deductibleApplied,0);});
  it("22: HMO missing copay is unpriced, office fee once per distinct visit, pediatric caps only eligible charges",()=>{
    const p:InsurancePlan={...INSURANCE_PLANS[0],kind:"hmo",matchedHmo:true,monthly:30,officeFee:20,copays:{D0120:5,D0274:5,D1110:15},pediatricOfficeFee:25,pediatricCopays:{D0120:0,D0274:0,D1120:15},pediatricPersonOopCap:30,pediatricFamilyOopCap:45};
    const r=calculateClaims(p,[{id:"a",age:40,procedures:[{code:"D0120",quantity:1,visitId:"v1"},{code:"D0274",quantity:1,visitId:"v1"},{code:"D1110",quantity:1,visitId:"v1"}]}],PROCEDURES);near(r.patientTreatment,45);near(r.insurerPaid,0);
    expect(calculateClaims(p,[{id:"a",age:40,procedures:[{code:"D2392",quantity:1}]}],PROCEDURES).unpricedReasons[0]).toMatch(/Missing.*copay/);
    const kids=calculateClaims(p,["a","b"].map(id=>({id,age:12,procedures:[{code:"D1120",quantity:1,visitId:"v"}]})),PROCEDURES);near(kids.patientTreatment,45);
  });
  it("23: no PPO + POS stacking and OON lower allowed basis causes balance bills",()=>{
    const p={...INSURANCE_PLANS[0],outBasic:0.6};const oon=calculateClaims(p,[{id:"p",age:40,procedures:[{code:"D2392",quantity:1}]}],PROCEDURES,1,undefined,{network:"nonparticipating",waitingPeriodsFinished:true});near(oon.insurerPaid,94.8);near(oon.patientTreatment,225.2);near(oon.audit[0].charged,320);
    const r=calculateScenario(current("light"));near(year(r,"baseline").patientTreatment,81.6);near(year(r,"benefit").patientTreatment,393);
  });
  it("implants require explicit verified inclusion; excluded normal-fee default and allowed exception",()=>{
    const p={...INSURANCE_PLANS[0],implantCoverageStatus:"verifiedExcluded" as const};const people=[{id:"p",age:40,procedures:["D6010","D6056","D6065"].map(code=>({code,quantity:1}))}];
    const r=calculateClaims(p,people,PROCEDURES,2,undefined,{waitingPeriodsFinished:true});near(r.patientTreatment,4400);near(r.insurerPaid,0);expect(r.audit.every(a=>a.excluded)).toBe(true);
    near(calculateClaims({...p,excludedFeeRule:"allowed"},people,PROCEDURES).patientTreatment,2860);
    near(calculateClaims({...p,implantCoverageStatus:"verifiedIncluded"},people,PROCEDURES,2,undefined,{waitingPeriodsFinished:true}).insurerPaid,1405);
  });
  it("explicit categories and annual frequency limits retain noncovered bill liability",()=>{
    const r=claim({categories:{D2392:"major"},frequencyLimits:{D2392:1}},2);near(r.allowedTotal,416);near(r.insurerPaid,79);near(r.patientTreatment,337);expect(r.audit[0].category).toBe("major");expect(r.audit[0].excludedReason).toMatch(/Part.*frequency/);
  });
});
describe("independent weighted employer golden fixture",()=>{
  it("all premiums, claims, patient bills, membership, allowances and bridge values reproduce section 24",()=>{
    const i=flat("employer"),r=calculateScenario(i),b=year(r,"baseline"),v=year(r,"benefit"),f=year(r,"benefit-budget");
    near(r.cohorts.individualMemberships,700);near(r.cohorts.familyMemberships,300);near(r.cohorts.coveredLives,1900);
    near(b.fullInsurancePremium,729600);near(b.employerPremiumSupport,583680);near(b.insurerOrPlanPaidClaims,650285.85);near(b.patientTreatment,261987.2);near(b.memberCost,407907.2);near(b.combinedCost,991587.2);
    near(v.membership,195000);near(v.patientTreatment,633349);near(v.employerCost,195000);near(v.memberCost,633349);expect(r.recommendation.costShift).toBe(true);
    near(f.careAllowanceAvailable,388680);near(f.careAllowanceUsed,322084.308182151);near(f.employerCost,517084.308182151);near(f.memberCost,311264.691817849);near(f.combinedCost,828349);
    const bridge=buildSavingsBridge(b,f)!;near(bridge.employerSavings,66595.691817849);near(bridge.memberSavings,96642.508182151);near(bridge.combinedSavings,163238.2);near(bridge.financing.change,79314.15);near(bridge.care.change,278924.05);near(bridge.membership.change,-195000);expect(r.recommendation.optionId).toBe("benefit-budget");
  });
  it("golden cohorts preserve marginal mix for every family role and remain bounded at one million employees",()=>{
    const w=flat("employer").workforce;w.employees=1_000_000;const cohorts=makeWeightedPopulation(w);expect(cohorts.length).toBeLessThan(30);
    for(let k=0;k<4;k++)for(const [level,share] of Object.entries(w.careMix)){const count=cohorts.filter(c=>c.tier==="family"&&c.members[k].care===level).reduce((n,c)=>n+c.weight,0);near(count,300000*share/100,4);}
    expect(cohorts.some(c=>c.tier==="family"&&new Set(c.members.map(m=>m.care)).size>1)).toBe(true);
  });
  it("self-insured counts claims plus ASO per LIFE, never retail premium; contribution caps reconcile",()=>{
    const i=flat("employer");i.funding="selfInsured";i.workforce.employeeMonthlyContribution=1e6;let r=calculateScenario(i),b=year(r,"baseline");
    near(b.fullInsurancePremium,0);near(b.ASO,136800);near(b.insurerOrPlanPaidClaims,650285.85);near(b.employeePlanContribution,787085.85);near(b.employerCost,0);near(b.combinedCost,1049073.05);near(b.memberCost,1049073.05);
    i.workforce.employeeMonthlyContribution=0;r=calculateScenario(i);b=year(r,"baseline");near(b.employerCost,787085.85);near(b.memberCost,261987.2);near(buildSavingsBridge(b,year(r,"benefit"))!.financing.change,136800);
  });
  it("no benefit uses zero old premium and custom allowance, sponsorship percentage is explicit",()=>{
    const i=flat("employer");i.funding="none";i.workforce.membershipContributionPercent=50;const r=calculateScenario(i),b=year(r,"baseline"),v=year(r,"benefit"),f=year(r,"benefit-budget");near(b.employerCost,0);near(b.fullInsurancePremium,0);near(v.employerCost,97500);near(v.membership,195000);near(f.careAllowanceAvailable,300000);expect(r.recommendation.reasons.join(" ")).toMatch(/new company spending/);
  });
  it("single/family tier dollar support and fixed allowances grow only per documented inputs",()=>{
    const i=flat("employer");i.workforce.insuranceSupportMode="dollars";i.workforce.insuranceIndividualMonthlyHelp=10;i.workforce.insuranceFamilyMonthlyHelp=20;
    i.workforce.allowanceMode="custom";i.workforce.customAllowance=200;i.workforce.allowanceGrowthPercent=10;i.growth.premiumPercent=5;
    const r=calculateScenario(i);near(year(r,"baseline").employerCost,156000);near(year(r,"baseline",4).employerCost,156000);near(year(r,"benefit-budget",1).careAllowanceAvailable,220000);
  });
});
describe("five-year stages, care timing, eligibility and failures",()=>{
  it("new policies start year 1; current policy year 2 gets Ameritas improved shares",()=>{
    const i=current("light","ameritas_lite"),r=calculateScenario(i);near(year(r,"baseline").claimAudit.find(a=>a.code==="D2392")!.share,0.8);near(year(r,"insurance:ameritas_lite").claimAudit.find(a=>a.code==="D2392")!.share,0.5);near(year(r,"insurance:ameritas_lite",1).claimAudit[0].remainingCap,1500);expect(year(r,"insurance:ameritas_lite").claimAudit[0].remainingCap).toBe(750);
  });
  it("current, new individual and new group waits differ; explicit dates are unchanged across routes",()=>{
    const i=current("light");let r=calculateScenario(i);expect(year(r,"baseline").claimAudit.find(a=>a.code==="D2392")!.waiting).toBe(false);expect(year(r,"insurance:cigna").claimAudit.find(a=>a.code==="D2392")!.waiting).toBe(true);near(year(r,"insurance:cigna").patientTreatment,208);
    i.waitingPeriodsFinished=false;r=calculateScenario(i);expect(year(r,"baseline").claimAudit.find(a=>a.code==="D2392")!.waiting).toBe(false); // Existing year 2 has aged past its original wait.
    i.currentPolicyYear=1;r=calculateScenario(i);expect(year(r,"baseline").claimAudit.find(a=>a.code==="D2392")!.waiting).toBe(true);
    const g=flat("employer");g.workforce.careMix={none:0,routine:0,light:100,moderate:0,extensive:0};r=calculateScenario(g);expect(year(r,"insurance:cigna").claimAudit.find(a=>a.code==="D2392")!.waiting).toBe(false);
    g.policyOverrides.cigna={waitBasic:6};r=calculateScenario(g);expect(year(r,"insurance:cigna").claimAudit.find(a=>a.code==="D2392")!.waiting).toBe(true);
  });
  it("family ages advance, household repairs do not repeat by accident, five-year costs are separately priced",()=>{
    const i=current("moderate");i.household.members[0].age=12;i.growth={premiumPercent:5,treatmentPercent:3,membershipPercent:2,capPercent:0};const r=calculateScenario(i);
    expect(year(r,"baseline").claimAudit.some(a=>a.code==="D1120")).toBe(true);expect(year(r,"baseline",1).claimAudit.some(a=>a.code==="D1110")).toBe(true);expect(year(r,"baseline",1).claimAudit.some(a=>a.code==="D3330")).toBe(false);
    near(year(r,"baseline",1).fullInsurancePremium,478.8);near(year(r,"benefit",1).membership,153);near(year(r,"benefit",1).patientTreatment,239.99);
    i.household.members[0].futureCare=["none","light","moderate","extensive"];const edited=calculateScenario(i);near(year(edited,"benefit",1).patientTreatment,0);expect(year(edited,"benefit",4).patientTreatment!).toBeGreaterThan(3000);
  });
  it("plan-specific allowed and normal/Benefit overrides never leak into other insurance plans",()=>{
    const i=current("light");i.allowedFeeOverrides.cigna={D2392:100};i.household.members[0].customProcedures=[{code:"D2392",quantity:1,normalFee:400,benefitFee:120}];const r=calculateScenario(i);near(year(r,"baseline").patientTreatment,60);near(year(r,"benefit").patientTreatment,120);near(year(r,"app").patientTreatment,400);near(year(r,"insurance:aetna").patientTreatment,260);
  });
  it("UT VT WA block Benefit only; NY excludes unavailable Ameritas but verified actual current override remains valid",()=>{
    for(const state of ["UT","VT","WA"]){const i=flat();i.state=state;const r=calculateScenario(i);expect(year(r,"benefit").priced).toBe(false);expect(year(r,"benefit").memberCost).toBeNull();expect(year(r,"app").priced).toBe(true);}
    const i=current("routine","ameritas_lite");i.state="NY";let r=calculateScenario(i);expect(year(r,"baseline").priced).toBe(false);expect(year(r,"insurance:ameritas_lite").availability).toBe("ineligible");i.policyOverrides.ameritas_lite={verified:true,monthly:35};r=calculateScenario(i);expect(year(r,"baseline").priced).toBe(true);near(year(r,"baseline").fullInsurancePremium,420);expect(year(r,"insurance:ameritas_lite").priced).toBe(false);
  });
  it("non-US does not use US care prices locally but retains informational app membership in USD",()=>{const i=flat();i.country="other";const r=calculateScenario(i);near(year(r,"app").membership,74.99);expect(year(r,"app").memberCost).toBeNull();expect(year(r,"baseline").patientTreatment).toBeNull();expect(r.recommendation.lowestCostId).toBeNull();});
  it("independent network selections: nonparticipating Benefit gets normal fee, insurance OON gets balance bills",()=>{
    const i=current("light");i.benefitNetwork="nonparticipating";let r=calculateScenario(i);near(year(r,"benefit").patientTreatment,830);near(year(r,"baseline").patientTreatment,81.6);
    i.benefitNetwork="participating";i.insuranceNetwork="nonparticipating";r=calculateScenario(i);near(year(r,"benefit").patientTreatment,393);near(year(r,"baseline").patientTreatment,372.1);expect(r.warnings.join(" ")).not.toMatch(/not a verified network match/);
  });
  it("unmatched historical examples are computed but not ranked as available offers",()=>{
    const r=calculateScenario(current("routine"));expect(r.rows.filter(r=>r.kind==="insurance").every(row=>!row.rankingEligible)).toBe(true);expect(r.recommendation.comparableExamples).toBe(8);expect(r.recommendation.lowestCostId).not.toMatch(/^insurance:/);
  });
  it("unknown premiums, family rules and HMO remain null rather than free",()=>{
    const i=current();const plans=dataset.plans.map(p=>p.id==="cigna"?{...p,monthly:null}:p);let r=calculateScenario(i,"base",{...dataset,plans});expect(year(r,"baseline").memberCost).toBeNull();expect(buildSavingsBridge(year(r,"baseline"),year(r,"benefit"))).toBeNull();
    i.household.family=true;i.household.members.push({id:"spouse",age:38,care:"routine"});r=calculateScenario(i,"base",{...dataset,plans:dataset.plans.map(p=>({...p,familyEstimate:false}))});expect(year(r,"baseline").fullInsurancePremium).toBeNull();
  });
  it("invalid direct inputs fail closed without silently rounding people, age or quantities",()=>{
    const cases=[(i:ScenarioInputs)=>{i.state="ZZ";},(i:ScenarioInputs)=>{i.household.members[0].age=12.5;},(i:ScenarioInputs)=>{i.aiWhatIf.reductionPercent=21;},(i:ScenarioInputs)=>{i.household.members[0].customProcedures=[{code:"D2392",quantity:-1}];}];
    for(const change of cases){const i=flat();change(i);const r=calculateScenario(i);expect(year(r,"baseline").priced).toBe(false);expect(year(r,"baseline").memberCost).toBeNull();}
    expect(()=>makeWeightedPopulation({...flat("employer").workforce,employees:1.5})).toThrow();
  });
  it("zero enrollment, fractional enrollment, all-zero mix and contribution endpoints are exact",()=>{
    const i=flat("employer");i.workforce.enrollmentPercent=0;let r=calculateScenario(i);near(year(r,"baseline").combinedCost,0);expect(r.recommendation.lowestCostId).toBeNull();
    i.workforce.employees=1;i.workforce.enrollmentPercent=33;i.workforce.familyPercent=0;i.workforce.careMix={none:0,routine:0,light:0,moderate:0,extensive:0};i.workforce.membershipContributionPercent=0;r=calculateScenario(i);near(r.cohorts.individualMemberships,0.33);near(year(r,"benefit").membership,49.5);near(year(r,"benefit").employerCost,0);near(year(r,"benefit").memberCost,126.39);expect(normalizeCareMix(i.workforce.careMix).routine).toBe(100);
    i.workforce.membershipContributionPercent=100;r=calculateScenario(i);near(year(r,"benefit").employerCost,49.5);
  });
  it("preventive payments exempt from annual cap do not consume repair payment room",()=>{
    const p={...INSURANCE_PLANS[0],preventiveCounts:false,cap:100};
    const r=calculateClaims(p,[{id:"p",age:40,procedures:buildCareBasket("light",40)}],PROCEDURES,2,undefined,{waitingPeriodsFinished:true});
    near(r.insurerPaid,331.5+100);near(r.patientTreatment,108);near(r.audit[0].remainingCap,100);expect(r.audit[0].capRoom).toBeNull();
  });
  it("matched HMO row exposes unknown plan payments and uses premium/copay savings bridge",()=>{
    const i=current();i.household.members[0].customProcedures=[{code:"D0120",quantity:1,visitId:"v"},{code:"D0274",quantity:1,visitId:"v"},{code:"D1110",quantity:1,visitId:"v"}];
    const hmo:InsurancePlan={...INSURANCE_PLANS[0],kind:"hmo",matchedHmo:true,monthly:30,officeFee:20,copays:{D0120:5,D0274:5,D1110:15}};
    const r=calculateScenario(i,"base",{plans:[hmo],procedures:PROCEDURES}),b=year(r,"baseline"),v=year(r,"benefit");
    near(b.memberCost,405);expect(b.insurerOrPlanPaidClaims).toBeNull();const bridge=buildSavingsBridge(b,v)!;
    near(bridge.financing.before,360);near(bridge.care.before,45);near(bridge.financing.change+bridge.care.change+bridge.membership.change,bridge.combinedSavings);
    const si=flat("employer");si.funding="selfInsured";expect(year(calculateScenario(si,"base",{plans:[hmo],procedures:PROCEDURES}),"baseline").priced).toBe(false);
  });
  it("already-met current deductible never waives the deductible on a new policy",()=>{
    const i=current("routine","humana_preventive");i.lifetimeDeductibleAlreadyMet=50;const r=calculateScenario(i);near(year(r,"baseline").patientTreatment,0);near(year(r,"insurance:humana_preventive").patientTreatment,50);
  });
  it("workforce families over four preserve all lives but require Benefit quote",()=>{
    const i=flat("employer");i.workforce.familySize=6;i.workforce.familyAges=[40,38,12,11,8,6];const r=calculateScenario(i);
    near(r.cohorts.coveredLives,2500);near(year(r,"app").membership,700*74.99+300*189.97);expect(year(r,"benefit").membership).toBeNull();expect(year(r,"benefit-budget").memberCost).toBeNull();expect(year(r,"baseline").priced).toBe(true);
  });
  it("full million-member engine scales weighted totals without employee objects",()=>{
    const i=flat("employer");i.workforce.employees=1_000_000;const r=calculateScenario(i);expect(r.cohorts.representativeCount).toBeLessThan(30);near(r.cohorts.coveredLives,1900000,3);near(year(r,"baseline").fullInsurancePremium,729600000,3);near(year(r,"benefit").membership,195000000,3);expect(year(r,"baseline").claimAudit.length).toBeLessThan(1000);
  });
  it("malformed direct calls fail closed rather than crashing or returning default costs",()=>{
    const r=calculateScenario(null as unknown as ScenarioInputs);expect(year(r,"baseline").priced).toBe(false);expect(year(r,"baseline").combinedCost).toBeNull();expect(r.recommendation.lowestCostId).toBeNull();
    expect(resolveMembershipPrice("benefit","family",6,"annual",{annual:350,sourceUrl:"http://unsafe.example",sourceDate:"2026-12-06"}).annual).toBeNull();
  });
});

const levels:CareLevel[]=["none","routine","light","moderate","extensive"];
// 5 care × 2 family × 3 funding × 4 geography × 3 network = 360 employer cases;
// plus 5 care × 2 family × 3 coverage × 2 contribution = 60 household cases = 420.
const combinations:Array<{name:string;input:ScenarioInputs}>=[];
for(const care of levels)for(const family of [false,true])for(const funding of ["none","insured","selfInsured"] as const)for(const state of ["CA","NY","UT","WA"])for(const network of ["unknown","participating","nonparticipating"] as const){
  const i=flat("employer");i.funding=funding;i.state=state;i.workforce.employees=10;i.workforce.familyPercent=family?100:0;i.workforce.careMix={none:0,routine:0,light:0,moderate:0,extensive:0};i.workforce.careMix[care]=100;i.benefitNetwork=network;i.insuranceNetwork=network==="nonparticipating"?"participating":"nonparticipating";i.aiWhatIf={enabled:true,reductionPercent:10};
  combinations.push({name:`employer/${care}/${family}/${funding}/${state}/${network}`,input:i});
}
for(const care of levels)for(const family of [false,true])for(const coverage of ["none","workplace","selfBought"] as const)for(const contribution of [0,100]){
  const i=flat();i.household.coverage=coverage;i.household.family=family;i.household.employerPremiumPercent=contribution;i.household.employerMembershipPercent=contribution;i.household.members=Array.from({length:family?4:1},(_,k)=>({id:`p${k}`,age:[40,38,12,11][k],care}));i.aiWhatIf={enabled:true,reductionPercent:20};combinations.push({name:`household/${care}/${family}/${coverage}/${contribution}`,input:i});
}
describe("420 deterministic independent scenario combinations, each base plus AI",()=>{
  it.each(combinations)("$name",({input:i})=>{
    const before=JSON.stringify(i);const base=calculateScenario(i),what=calculateScenario(i,"aiWhatIf");expect(JSON.stringify(i)).toBe(before);expect(calculateScenario(i)).toEqual(base);
    for(const result of [base,what])for(const row of result.rows){expect(row.years).toHaveLength(5);for(const y of row.years){
      if(!y.priced){expect(y.memberCost).toBeNull();expect(y.combinedCost).toBeNull();expect(row.rankingEligible).toBe(false);continue;}
      for(const n of [y.memberCost,y.employerCost,y.combinedCost,y.patientTreatment,y.membership]){expect(Number.isFinite(n)).toBe(true);expect(n!).toBeGreaterThanOrEqual(-1e-7);}
      near(y.memberCost!+y.employerCost!,y.combinedCost!,5);
      const self=(row.id==="baseline"||row.id==="current-app")&&i.audience==="employer"&&i.funding==="selfInsured";
      near(y.combinedCost!,y.fullInsurancePremium!+y.membership!+y.patientTreatment!+(self?y.insurerOrPlanPaidClaims!+y.ASO!:0),5);
      near(y.careAllowanceAvailable!,y.careAllowanceUsed!+y.careAllowanceUnused!,5);
      const bridge=buildSavingsBridge(year(result,"baseline",y.year-1),y);if(bridge){near(bridge.financing.change+bridge.care.change+bridge.membership.change,bridge.combinedSavings,5);near(bridge.combinedSavings+bridge.employerHelp.change,bridge.memberSavings,5);near(bridge.memberSavings+bridge.employerSavings,bridge.combinedSavings,5);}
      for(const a of y.claimAudit){near(a.charged,a.patientBill+a.insurerPaid);expect(a.insurerPaid).toBeGreaterThanOrEqual(0);expect(a.insurerPaid).toBeLessThanOrEqual(a.beforeCap+1e-7);expect(a.allowed).toBeLessThanOrEqual(a.normal+1e-7);}
    }}
    for(const row of base.rows){const w=what.rows.find(w=>w.id===row.id)!;if(!["benefit","app","currentApp","careBudget"].includes(row.kind))expect(w.years).toEqual(row.years);else for(let y=0;y<5;y++){if(row.years[y].priced&&w.years[y].priced){near(w.years[y].membership,row.years[y].membership!);near(w.years[y].fullInsurancePremium,row.years[y].fullInsurancePremium!);expect(w.years[y].combinedCost!).toBeLessThanOrEqual(row.years[y].combinedCost!+1e-6);}}}
    if(base.recommendation.lowestCostId)expect(base.rows.find(r=>r.id===base.recommendation.lowestCostId)!.rankingEligible).toBe(true);
  });
});
