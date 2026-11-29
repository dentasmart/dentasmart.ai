import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight, Camera, Sparkles } from "lucide-react";
import { trackConversionEvent } from "@/lib/analytics";
import { useLocation, Link } from "wouter";
import { getPageContext } from "@/lib/pageContext";
import { normalizeAnalyticsPath } from "@shared/analyticsContract";

/**
 * ScrollProgressCTA: Replaces the old BlogCTABanner with a smarter
 * scroll-triggered slide-in that shows progressive CTAs at different
 * scroll depths.
 *
 * - 40% scroll: Soft nudge ("Enjoying this? Check your own teeth")
 * - 75% scroll: Stronger prompt with context-specific decision support
 * - Dismissible per session
 * - Does not show on excluded pages
 * - Coordinates with StickyDownloadBanner (only shows on desktop where
 *   sticky shows as slide-in on opposite side)
 */
export function ScrollProgressCTA() {
  const [scrollPct, setScrollPct] = useState(0);
  const [phase, setPhase] = useState<"hidden" | "soft" | "strong">("hidden");
  const [isDismissed, setIsDismissed] = useState(false);
  const [location] = useLocation();
  const hasTrackedSoft = useRef(false);
  const hasTrackedStrong = useRef(false);

  const context = getPageContext(location);
  const normalizedPathname = location.split(/[?#]/, 1)[0];
  const ctaContext = normalizedPathname === "/treatments/root-canal-procedure" || normalizedPathname === "/treatments/root-canal-procedure/"
    ? {
        ...context,
        ctaHeadline: "Already have a treatment recommendation?",
        ctaDescription: "Treatment Plan Review can help you organize an already-provided dentist recommendation and prepare questions. It does not determine whether a root canal is needed.",
        ctaButtonText: "Review Your Treatment Plan",
      }
    : context;

  const excludedPaths = ["/admin", "/download", "/pricing", "/instant-scan", "/symptom-quiz", "/"];
  const isExcluded = excludedPaths.some((p) => location === p || (p !== "/" && location.startsWith(p)));
  const isFreeTool = ctaContext.ctaAction === "symptom-quiz";
  const ctaIntent = isFreeTool ? "quick_check" : context.contentType === "treatment" ? "treatment_plan_review" : "content_engagement";

  useEffect(() => {
    try {
      if (sessionStorage.getItem("ds_scroll_cta_dismissed") === "1") {
        setIsDismissed(true);
        return;
      }
    } catch {}

    // Only show on desktop (mobile has the sticky banner)
    if (window.innerWidth < 768) return;

    const handleScroll = () => {
      const pct = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
      setScrollPct(pct);

      if (pct >= 75) {
        setPhase("strong");
      } else if (pct >= 40) {
        setPhase("soft");
      } else {
        setPhase("hidden");
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Track scroll depth milestones
  useEffect(() => {
    if (phase === "soft" && !hasTrackedSoft.current) {
      hasTrackedSoft.current = true;
      trackConversionEvent("content_engagement", {
        cta_id: "scroll_progress_soft_seen",
        surface: "sticky",
        intent: "content_engagement",
        destination_type: "internal_route",
        destination_path: normalizeAnalyticsPath(ctaContext.ctaLink) ?? undefined,
      });
    }
    if (phase === "strong" && !hasTrackedStrong.current) {
      hasTrackedStrong.current = true;
      trackConversionEvent("content_engagement", {
        cta_id: "scroll_progress_strong_seen",
        surface: "sticky",
        intent: "content_engagement",
        destination_type: "internal_route",
        destination_path: normalizeAnalyticsPath(ctaContext.ctaLink) ?? undefined,
      });
    }
  }, [phase, location]);

  if (isDismissed || isExcluded || phase === "hidden") return null;

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem("ds_scroll_cta_dismissed", "1");
    } catch {}
  };

  const handleClick = () => {
    trackConversionEvent("cta_click", {
      cta_id: `scroll_progress_${phase}_cta`,
      surface: "sticky",
      intent: ctaIntent,
      destination_type: "internal_route",
      destination_path: normalizeAnalyticsPath(ctaContext.ctaLink) ?? undefined,
    });
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={phase}
        initial={{ x: -100, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -100, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed bottom-6 left-6 z-50 hidden md:block max-w-xs"
      >
        {phase === "soft" ? (
          /* ── Soft nudge at 40% ── */
          <div className="bg-white rounded-xl shadow-lg border border-stone-200/80 p-4 relative">
            <button
              onClick={handleDismiss}
              className="absolute top-2 right-2 min-h-11 min-w-11 inline-flex items-center justify-center rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-3 pr-6">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Camera className="w-4.5 h-4.5 text-action" />
              </div>
              <div>
                <p className="text-sm font-medium text-stone-800">
                  Want to check your own teeth?
                </p>
                <Link
                  href={ctaContext.ctaLink}
                  onClick={handleClick}
                  className="text-xs text-action font-medium hover:underline cursor-pointer inline-flex min-h-11 items-center gap-0.5 mt-0.5"
                >
                  {isFreeTool ? "Start free quiz" : "See options"} <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        ) : (
          /* ── Strong prompt at 75% ── */
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200/80 overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-primary via-primary/80 to-primary/50" />
            <div className="p-5 relative">
              <button
                onClick={handleDismiss}
                className="absolute top-3 right-3 min-h-11 min-w-11 inline-flex items-center justify-center rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-600 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-action" />
                <span className="text-xs font-semibold text-action uppercase tracking-wider">
                  {isFreeTool ? "Free Symptom Quiz" : "DentaSmart Options"}
                </span>
              </div>

              <p className="text-base font-semibold text-stone-900 mb-1 pr-6">
                {ctaContext.ctaHeadline}
              </p>
              <p className="text-sm text-stone-500 leading-relaxed mb-3">
                {ctaContext.ctaDescription}
              </p>

              <p className="mb-3 text-xs text-stone-500">
                {isFreeTool ? "Free symptom quiz" : "Prices shown before purchase"}
              </p>

              <Link
                href={ctaContext.ctaLink}
                onClick={handleClick}
                className="w-full bg-action hover:bg-action-hover text-action-foreground rounded-full px-5 py-2.5 text-sm font-semibold transition-all hover:scale-[1.02] cursor-pointer shadow-md shadow-primary/15 inline-flex min-h-11 items-center justify-center gap-1.5"
              >
                {ctaContext.ctaButtonText}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
