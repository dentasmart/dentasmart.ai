import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { followLocationFragment, shouldResetRouteScroll } from "@/lib/fragmentNavigation";

export default function ScrollToTop() {
  const [location] = useLocation();
  const initial = useRef(true);
  const traversedPath = useRef<string | null>(null);

  useEffect(() => {
    let stopFragment = () => {};
    const onPopState = () => {
      traversedPath.current = window.location.pathname;
      stopFragment();
      stopFragment = followLocationFragment();
    };
    const onHashChange = () => {
      stopFragment();
      stopFragment = followLocationFragment();
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      stopFragment();
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  useEffect(() => {
    const traversal = traversedPath.current === window.location.pathname;
    traversedPath.current = null;
    const reset = shouldResetRouteScroll(initial.current, traversal, window.location.hash);
    initial.current = false;
    if (window.location.hash) return followLocationFragment();
    if (reset) window.scrollTo(0, 0);
  }, [location]);

  return null;
}
