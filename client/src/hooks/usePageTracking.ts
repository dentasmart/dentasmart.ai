import { useLayoutEffect, useRef } from "react";
import { useLocation } from "wouter";
import { beginRouteView, hasLoadedConsentTrackers } from "@/lib/analytics";
import { isDentalCalculatorPath, isEmailUnsubscribePath, isPrivateResourcePath } from "@shared/privacyRoutes";

/** Consent-governed route views; private input documents contain no visitor SDKs. */
export function usePageTracking() {
  const [location] = useLocation();
  const lastLocation = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (isEmailUnsubscribePath(location)) return;
    if (lastLocation.current === location) return;
    const previous = lastLocation.current;
    lastLocation.current = location;
    if (/^\/us(?:\/|$)/.test(location) && document.querySelector("script[data-dentasmart-active-origami]")) {
      window.location.reload();
      return;
    }
    if (isDentalCalculatorPath(location) || isPrivateResourcePath(location)) {
      // Removing an SDK script does not remove its installed listeners. A fresh
      // document is the boundary before inputs or outgoing clicks can be tracked.
      if (hasLoadedConsentTrackers() || document.querySelector("script[data-dentasmart-consent-tracker], script[data-dentasmart-active-origami]")) {
        window.location.reload();
      }
      return;
    }
    if (previous && (isDentalCalculatorPath(previous) || isPrivateResourcePath(previous))) {
      // Resume the existing website's ordinary consent behavior outside private resources.
      window.location.reload();
      return;
    }
    beginRouteView(location);
  }, [location]);
}
