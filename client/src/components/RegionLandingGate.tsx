import { useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import {
  getExplicitRegionOverride, getGlobalRootView, getRegionChoiceRevision,
  getJourneyHomeHref, getUsLandingHref, hasUsJourney, rememberUsJourney, setExplicitRegionOverride,
  type SiteRegionOverride,
} from "@/lib/usSiteContext";

export const REGION_LOOKUP_TIMEOUT_MS = 1500;
// Compatibility safeguard, not an assertion that every crawler is identifiable.
export const REGION_CRAWLER_UA = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|google-inspectiontool|lighthouse|headlesschrome|prerender/i;

type RootLocation = Pick<Location, "pathname" | "search" | "hash" | "replace">;
type LandingBrowser = { location: RootLocation; navigator?: Pick<Navigator, "userAgent"> };

export function getRegionLandingDecision(input: {
  pathname: string; search: string; userAgent?: string;
  override: SiteRegionOverride | null; journey: boolean; region?: unknown;
}): "global" | "us" | "lookup" {
  if (input.pathname !== "/" || REGION_CRAWLER_UA.test(input.userAgent ?? "") || getGlobalRootView(input.search)) return "global";
  if (input.override) return input.override === "US" ? "us" : "global";
  if (input.journey) return "us";
  // Endpoint contract is deliberately strict: only the uppercase allowlisted value.
  if (input.region !== undefined) return input.region === "US" ? "us" : "global";
  return "lookup";
}

/** Effect implementation exported for offline callback/race tests; never runs on SSR. */
export function startRegionLandingGate(
  browser: LandingBrowser | undefined = typeof window === "undefined" ? undefined : window,
  request: typeof fetch = globalThis.fetch,
): () => void {
  const noop = () => {};
  if (!browser || browser.location.pathname !== "/") return noop;
  const { location } = browser;
  const userAgent = browser.navigator?.userAgent ?? "";
  if (REGION_CRAWLER_UA.test(userAgent)) return noop;
  if (getGlobalRootView(location.search) === "global") setExplicitRegionOverride("GLOBAL");
  if (getGlobalRootView(location.search) === "app" && getJourneyHomeHref() === "/us/") rememberUsJourney();
  const readState = () => ({
    pathname: location.pathname, search: location.search, userAgent,
    override: getExplicitRegionOverride(), journey: hasUsJourney(),
  });
  const initial = readState();
  const decision = getRegionLandingDecision(initial);
  if (decision === "global") return noop;
  if (decision === "us") {
    location.replace(getUsLandingHref(location.search, location.hash));
    return noop;
  }
  if (typeof request !== "function" || typeof AbortController === "undefined") return noop;

  const revision = getRegionChoiceRevision();
  const originalUrl = `${location.pathname}${location.search}${location.hash}`;
  const controller = new AbortController();
  let active = true;
  const stillUndecidedAtRoot = () => {
    const current = readState();
    return active && `${location.pathname}${location.search}${location.hash}` === originalUrl
      && getRegionChoiceRevision() === revision && current.override === initial.override
      && current.journey === initial.journey && getRegionLandingDecision(current) === "lookup";
  };
  const timeout = setTimeout(() => { active = false; controller.abort(); }, REGION_LOOKUP_TIMEOUT_MS);
  // Promise boundary also catches a synchronous fetch failure.
  void Promise.resolve().then(() => {
    if (!stillUndecidedAtRoot()) return null;
    return request("/api/site-region", {
      method: "GET", credentials: "omit", cache: "no-store", redirect: "error",
      headers: { Accept: "application/json" }, signal: controller.signal,
    });
  }).then(response => response?.ok ? response.json() : null).then((payload: unknown) => {
    if (!stillUndecidedAtRoot()) return;
    const current = readState();
    const region = payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as { region?: unknown }).region : null;
    if (getRegionLandingDecision({ ...current, region: region ?? null }) === "us") {
      location.replace(getUsLandingHref(location.search, location.hash));
    }
  }).catch(() => {
    // Unknown, unavailable, malformed and timed-out lookup all leave global intact.
  }).finally(() => { clearTimeout(timeout); });

  return () => { active = false; clearTimeout(timeout); controller.abort(); };
}

/** No rendered output: literal global Home and its server HTML remain the root owner. */
export default function RegionLandingGate() {
  const [location] = useLocation();
  const search = useSearch();
  useEffect(() => startRegionLandingGate(), [location, search]);
  return null;
}
