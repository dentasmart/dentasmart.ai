const US_JOURNEY_KEY = "dentasmart:us-journey";
const REGION_OVERRIDE_KEY = "dentasmart:region-override";

export const US_GLOBAL_APP_HREF = "/?view=app";
export const MANUAL_GLOBAL_HREF = "/?view=global";
export type SiteRegionOverride = "US" | "GLOBAL" | "CA" | "GB";

type SessionFallback = { journey?: boolean; region?: SiteRegionOverride; journeyBlocked?: boolean; regionBlocked?: boolean; revision: number };
// Memory belongs to this document only; it cannot survive a full navigation.
const fallbacks = new WeakMap<object, SessionFallback>();
function sessionFallback(): SessionFallback | undefined {
  if (typeof window === "undefined") return undefined;
  let state = fallbacks.get(window);
  if (!state) { state = { revision: 0 }; fallbacks.set(window, state); }
  return state;
}

export function isSiteRegionOverride(value: unknown): value is SiteRegionOverride {
  return value === "US" || value === "GLOBAL" || value === "CA" || value === "GB";
}

/** Only these fixed URL variants bypass the root landing decision. */
export function getGlobalRootView(search = ""): "app" | "global" | null {
  const views = new URLSearchParams(search).getAll("view");
  if (views.includes("global")) return "global";
  return views.includes("app") ? "app" : null;
}

/** Remember a U.S. page visit, independently of an explicit region preference. */
export function rememberUsJourney(): void {
  const state = sessionFallback();
  if (!state) return;
  state.journey = true;
  try {
    window.sessionStorage.setItem(US_JOURNEY_KEY, "1");
    state.journeyBlocked = window.sessionStorage.getItem(US_JOURNEY_KEY) !== "1";
  } catch { state.journeyBlocked = true; }
}

/** An explicit choice of another region ends the U.S. return journey. */
export function clearUsJourney(): void {
  const state = sessionFallback();
  if (!state) return;
  state.journey = false;
  try {
    window.sessionStorage.removeItem(US_JOURNEY_KEY);
    state.journeyBlocked = window.sessionStorage.getItem(US_JOURNEY_KEY) !== null;
  } catch { state.journeyBlocked = true; }
}

export function hasUsJourney(): boolean {
  if (typeof window === "undefined") return false;
  if (sessionFallback()?.journeyBlocked) return sessionFallback()?.journey === true;
  try { return window.sessionStorage.getItem(US_JOURNEY_KEY) === "1"; }
  catch { return sessionFallback()?.journey === true; }
}

export function getExplicitRegionOverride(): SiteRegionOverride | null {
  if (typeof window === "undefined") return null;
  if (sessionFallback()?.regionBlocked) return sessionFallback()?.region ?? null;
  try {
    const region = window.sessionStorage.getItem(REGION_OVERRIDE_KEY);
    return isSiteRegionOverride(region) ? region : null;
  } catch { return sessionFallback()?.region ?? null; }
}

/** Returns whether the explicit choice survives document navigation in this tab. */
export function setExplicitRegionOverride(region: SiteRegionOverride): boolean {
  if (!isSiteRegionOverride(region)) return false;
  const state = sessionFallback();
  if (!state) return false;
  state.region = region;
  state.revision += 1;
  if (region === "US") rememberUsJourney(); else clearUsJourney();
  try {
    window.sessionStorage.setItem(REGION_OVERRIDE_KEY, region);
    state.regionBlocked = window.sessionStorage.getItem(REGION_OVERRIDE_KEY) !== region;
    return !state.regionBlocked;
  } catch { state.regionBlocked = true; return false; }
}

/** Allows pending landing work to notice even a repeated manual choice. */
export function getRegionChoiceRevision(): number {
  return sessionFallback()?.revision ?? 0;
}

export function getRegionSelectionHref(region: SiteRegionOverride): string {
  const persisted = setExplicitRegionOverride(region);
  return region === "US" ? "/us/" : persisted ? "/" : MANUAL_GLOBAL_HREF;
}

/** Only Home links follow the journey; app exploration does not reset it. */
export function getJourneyHomeHref(): "/" | "/us/" {
  if (typeof window === "undefined") return "/";
  const region = getExplicitRegionOverride();
  const rootView = window.location?.pathname === "/" ? getGlobalRootView(window.location?.search) : null;
  if ((region && region !== "US") || rootView === "global") return "/";
  const exploringUsApp = rootView === "app";
  return region === "US" || hasUsJourney() || exploringUsApp ? "/us/" : "/";
}

/** The destination is always local and fixed; no redirect parameter is interpreted. */
export function getUsLandingHref(search = "", hash = ""): string {
  const safe = (value: string) => !/[\u0000-\u001f\u007f]|%0[ad]/i.test(value);
  const query = search.startsWith("?") && safe(search) ? new URLSearchParams(search) : new URLSearchParams();
  query.delete("view");
  const encoded = query.toString();
  return `/us/${encoded ? `?${encoded}` : ""}${hash.startsWith("#") && safe(hash) ? hash : ""}`;
}
