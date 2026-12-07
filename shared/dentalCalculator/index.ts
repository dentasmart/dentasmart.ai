/** Pure local calculator: no network, storage, backend or database imports. */
export * from "./types";
export { PRODUCT, INSURANCE_PLANS, PROCEDURES, SOURCE_REGISTER, CARE_OPTIONS, US_STATES, DATA_VERSION } from "./data";
export { createDefaultScenario } from "./defaults";
export { buildCareBasket } from "./careBaskets";
export { normalizeCareMix, makeWeightedPopulation } from "./population";
export { resolveMembershipPrice } from "./membership";
export { calculateClaims } from "./claims";
export type { ClaimsAssumptions, ClaimPerson } from "./claims";
export { calculateScenario } from "./scenarios";
export { buildSavingsBridge } from "./savingsBridge";
export { recommend } from "./recommendation";
