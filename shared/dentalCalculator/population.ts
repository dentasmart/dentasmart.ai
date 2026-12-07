import type { CareLevel, Cohort, WorkforceInput } from "./types";
export const CARE_LEVELS: CareLevel[] = ["none","routine","light","moderate","extensive"];
/** Returns percentages summing to 100; all-zero mix defaults to routine. */
export function normalizeCareMix(mix: Record<CareLevel, number>): Record<CareLevel, number> {
  const values = CARE_LEVELS.map(k => Number.isFinite(mix?.[k]) ? Math.max(0,mix[k]) : 0);
  const sum = values.reduce((a,b) => a+b,0);
  return Object.fromEntries(CARE_LEVELS.map((k,i) => [k, sum ? values[i]/sum*100 : k === "routine" ? 100 : 0])) as Record<CareLevel, number>;
}
export function makeWeightedPopulation(w: WorkforceInput): Cohort[] {
  if (!Number.isInteger(w.employees) || w.employees < 0 || w.employees > 1_000_000 ||
      !Number.isFinite(w.enrollmentPercent) || w.enrollmentPercent < 0 || w.enrollmentPercent > 100 ||
      !Number.isFinite(w.familyPercent) || w.familyPercent < 0 || w.familyPercent > 100 ||
      !Number.isInteger(w.familySize) || w.familySize < 2 || w.familySize > 20 ||
      w.familyAges.length !== w.familySize || w.familyAges.some(a => !Number.isInteger(a) || a<0 || a>120)) throw new Error("Invalid workforce population");
  const mix = normalizeCareMix(w.careMix);
  const enrolled = w.employees*w.enrollmentPercent/100;
  const families = enrolled*w.familyPercent/100;
  const single = enrolled-families;
  const cohorts: Cohort[] = [];
  CARE_LEVELS.forEach(care => { if (single*mix[care] > 0) cohorts.push({ id: `single:${care}`, tier: "individual", weight: single*mix[care]/100,
    members: [{id:"person-0",age:w.familyAges[0],care}] }); });
  if (!families) return cohorts;
  let cumulative = 0;
  const boundaries = [0,...CARE_LEVELS.map(care => (cumulative += mix[care]/100))];
  boundaries[boundaries.length-1] = 1;
  const shifts = Array.from({length:w.familySize},(_,k) => (k*0.6180339887498949)%1);
  const breaks = [0,1];
  shifts.forEach(shift => boundaries.forEach(b => { const x = ((b-shift)%1+1)%1; if (x>1e-12 && x<1-1e-12) breaks.push(x); }));
  breaks.sort((a,b) => a-b);
  const unique = breaks.filter((b,i) => i===0 || b-breaks[i-1]>1e-12);
  for (let i=0;i<unique.length-1;i++) {
    const midpoint = (unique[i]+unique[i+1])/2;
    const members = shifts.map((shift,k) => {
      const x = (midpoint+shift)%1;
      const index = CARE_LEVELS.findIndex((_,j) => x<boundaries[j+1]);
      return {id:`person-${k}`,age:w.familyAges[k],care:CARE_LEVELS[Math.max(0,index)]};
    });
    cohorts.push({id:`family:${i}`,tier:"family",weight:(unique[i+1]-unique[i])*families,members});
  }
  return cohorts;
}
