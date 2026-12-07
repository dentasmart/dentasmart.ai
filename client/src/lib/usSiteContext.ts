const US_JOURNEY_KEY = "dentasmart:us-journey";

/** Remember a deliberate U.S. site visit for this tab's session only. */
export function rememberUsJourney(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(US_JOURNEY_KEY, "1");
  } catch {
    // Storage may be unavailable. Navigation must still work without it.
  }
}

/** An explicit choice of another region ends the U.S. return journey. */
export function clearUsJourney(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(US_JOURNEY_KEY);
  } catch {
    // Do not block region selection when storage is unavailable.
  }
}

/** Only Home links follow the journey; global app and pricing links stay global. */
export function getJourneyHomeHref(): "/" | "/us/" {
  if (typeof window === "undefined") return "/";
  try {
    return window.sessionStorage.getItem(US_JOURNEY_KEY) === "1" ? "/us/" : "/";
  } catch {
    return "/";
  }
}
