import type { ComparisonResult, ComparisonRow, Recommendation, ScenarioInputs } from "./types";
const epsilon=0.005;
export function recommend(inputs:ScenarioInputs,result:ComparisonResult):Recommendation {
  const baseline=result.rows.find(r=>r.id==="baseline")!;
  const benefit=result.rows.find(r=>r.id==="benefit")!;
  const budget=result.rows.find(r=>r.id==="benefit-budget");
  const current=baseline.years[0],b=benefit.years[0];
  const employer=inputs.audience==="employer";
  const usable=result.rows.filter(r=>r.rankingEligible && r.years[0].priced && r.years[0].availability==="eligible");
  const cost=(r:ComparisonRow)=>employer?r.years[0].combinedCost!:r.years[0].memberCost!;
  const lowest=[...usable].sort((a,b)=>cost(a)-cost(b))[0];
  const examples=result.rows.filter(r=>r.kind==="insurance"&&r.years[0].priced&&r.years[0].availability!=="ineligible"&&r.years[0].availability!=="needsReview");
  const r:Recommendation={optionId:"baseline",lowestCostId:lowest?.id ?? null,headline:"Keep the starting point while reviewing optional app value",reasons:[],cautions:[],costShift:false,
    lowerThanExamples:b.priced?examples.filter(e=>(employer?e.years[0].combinedCost!:e.years[0].memberCost!)>(employer?b.combinedCost!:b.memberCost!)+epsilon).length:0,comparableExamples:b.priced?examples.length:0};
  r.cautions.push("Historical examples are not matched live/local/group offers. They are excluded from available-offer rankings; example counts describe only this scenario, not people or actual offers.");
  if(result.cohorts.individualMemberships+result.cohorts.familyMemberships===0){r.headline="Add enrollment before comparing savings";r.lowestCostId=null;r.reasons.push("No enrolled memberships means there is no savings recommendation.");return r;}
  if(inputs.country!=="US"){r.optionId="app";r.lowestCostId=null;r.headline="App membership is available internationally; local care costs need local prices";r.cautions.push("App pricing is in USD; total local treatment/insurance costs are unknown.");return r;}
  if(!current.priced){r.headline="Check inputs before comparing savings";r.cautions.push(...current.notes);return r;}
  if(inputs.benefitNetwork==="unknown") r.cautions.push("Participating fees are assumed, not a verified dentist match. Confirm access and written fees.");
  if(inputs.benefitNetwork==="nonparticipating") r.cautions.push("No discount applies at the selected nonparticipating dentist.");
  if(!b.priced) r.cautions.push(...b.notes);
  const validBenefit=benefit.rankingEligible;
  if(employer){
    r.costShift=!!(b.priced&&b.employerCost!<current.employerCost!-epsilon&&b.memberCost!>current.memberCost!+epsilon);
    const isNew=inputs.funding==="none";
    const bothSave=(row:ComparisonRow|undefined)=>!!(row?.rankingEligible&&row.years[0].memberCost!<=current.memberCost!+epsilon&&row.years[0].employerCost!<=current.employerCost!+epsilon&&row.years[0].combinedCost!<current.combinedCost!-epsilon);
    if(bothSave(benefit)){r.optionId="benefit";r.headline="Benefits membership lowers modeled employer and employee costs";}
    else if(bothSave(budget)){r.optionId="benefit-budget";r.headline="A care budget lowers modeled costs without shifting the bill to employees";}
    else if(isNew&&validBenefit&&b.memberCost!<current.memberCost!-epsilon&&b.combinedCost!<current.combinedCost!-epsilon){r.optionId="benefit";r.headline="A new employer benefit lowers employee and combined costs in this example";}
    if(isNew) r.reasons.push(`This is new company spending, not savings from an existing insurance budget. Modeled Benefit employer spending: $${b.employerCost?.toFixed(2) ?? "unknown"}.`);
    if(r.costShift){r.cautions.push("The employer saves, but employees pay more. This is a cost shift. Compare the care-budget alternative before changing benefits.");if(r.optionId==="baseline")r.headline="Benefit alone shifts costs to employees; review a care budget or keep current coverage";}
    r.cautions.push("Expected cohort averages do not establish that every high-care person or family saves; allowance unused is not spending.");
    if(inputs.funding==="selfInsured"&&r.optionId==="baseline")r.reasons.push("Keeping the benefit and adding the app is an optional value purchase; base claims remain unchanged.");
  } else if(validBenefit&&b.memberCost!<current.memberCost!-epsilon){
    r.optionId="benefit";r.headline="Benefits membership costs less for this care example";
    r.reasons.push("The modeled member total is below the starting point; membership includes the Personal AI Dentist. Confirm provider participation before changing coverage.");
  } else {
    r.headline=current.memberCost===0?"Membership is added spending when no care spending is planned":"Your starting point costs less in this example";
    r.reasons.push("The app is an optional value purchase, not a base-case treatment saving. Do not skip necessary care.");
    const add=result.rows.find(row=>row.id==="current-app")?.years[0];
    if(add?.priced)r.reasons.push(`Keeping current coverage and adding the app adds $${(add.memberCost!-current.memberCost!).toFixed(2)} to the modeled member cost.`);
    if(validBenefit&&add?.priced&&b.memberCost!<add.memberCost!-epsilon&&b.memberCost!>=current.memberCost!-epsilon)r.reasons.push("Benefit costs less than current insurance plus app, but not less than current insurance alone.");
  }
  if(result.caseType==="aiWhatIf")r.cautions.push("Conditional what-if recommendation only: nonroutine expense reduction is hypothetical, not measured DentaSmart performance. The base result is unchanged.");
  return r;
}
