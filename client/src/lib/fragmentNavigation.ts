import { getTreatmentPlanReviewTargetId } from "./treatmentPlanReviewHash";

export function fragmentTargetId(hash: string): string | null {
  if (!hash || hash === "#") return null;
  const legacyTarget = getTreatmentPlanReviewTargetId(hash);
  if (legacyTarget) return legacyTarget;
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
}

/** Wait for a lazy route's real target without changing its URL or history. */
export function followLocationFragment(): () => void {
  const hash = window.location.hash;
  const id = fragmentTargetId(hash);
  if (!id) return () => {};

  let observer: MutationObserver | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let stopped = false;
  let scheduled = false;
  const stop = () => {
    stopped = true;
    observer?.disconnect();
    if (timeout !== undefined) clearTimeout(timeout);
    if (frame) cancelAnimationFrame(frame);
  };
  const attempt = () => {
    if (stopped || scheduled || window.location.hash !== hash) return;
    const target = document.getElementById(id);
    if (!target) return;
    scheduled = true;
    // Route layout effects and the destination DOM must settle before measuring.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (stopped || window.location.hash !== hash || !target.isConnected) {
          stop();
          return;
        }
        let offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
        for (const header of Array.from(document.querySelectorAll<HTMLElement>("nav, header"))) {
          const style = getComputedStyle(header);
          if ((style.position === "fixed" || style.position === "sticky") && parseFloat(style.top) === 0) {
            offset = Math.max(offset, header.offsetHeight + 16);
          }
        }
        window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset), behavior: "instant" });
        stop();
      });
    });
  };
  observer = new MutationObserver(attempt);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  timeout = setTimeout(stop, 5000);
  attempt();
  return stop;
}

export function shouldResetRouteScroll(initial: boolean, traversal: boolean, hash: string): boolean {
  return !initial && !traversal && !hash;
}
