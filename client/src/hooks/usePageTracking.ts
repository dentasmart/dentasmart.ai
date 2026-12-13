import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { beginRouteView } from "@/lib/analytics";
import { isDentalCalculatorPath, isEmailUnsubscribePath } from "@shared/privacyRoutes";

/** Consent-governed route views; calculator documents contain no visitor SDKs. */
export function usePageTracking() {
  const [location] = useLocation();
  const lastLocation = useRef<string | null>(null);

  useEffect(() => {
    if (isEmailUnsubscribePath(location)) return;
    if (lastLocation.current === location) return;
    const previous = lastLocation.current;
    lastLocation.current = location;
    if (/^\/us(?:\/|$)/.test(location) && document.querySelector("script[data-dentasmart-active-origami]")) {
      window.location.reload();
      return;
    }
    if (isDentalCalculatorPath(location)) {
      // Removing an SDK script does not remove its installed listeners. A fresh
      // document is the boundary when arriving through client-side navigation.
      if (document.querySelector("script[data-dentasmart-consent-tracker], script[data-dentasmart-active-origami]")) {
        window.location.reload();
      }
      return;
    }
    if (previous && isDentalCalculatorPath(previous)) {
      // Resume the existing website's ordinary consent behavior outside the tool.
      window.location.reload();
      return;
    }
    beginRouteView(location);
  }, [location]);
}
