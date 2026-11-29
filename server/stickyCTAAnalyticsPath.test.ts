import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyticsEventEnvelopeSchema } from "./analyticsValidation";
import { getPageContext } from "../client/src/lib/pageContext";

// Real component callbacks; wrappers, hooks, timers and analytics delivery are
// controlled here. Built-browser consent, navigation and layout are tested separately.
const mocks = vi.hoisted(() => ({ active: null as any, route: "/", track: vi.fn() }));
vi.mock("react", async importOriginal => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => mocks.active.useState(initial),
  useRef: (initial: unknown) => mocks.active.useRef(initial),
  useEffect: (effect: () => void | (() => void), deps?: unknown[]) => mocks.active.useEffect(effect, deps),
}));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => [mocks.route, vi.fn()] }));
vi.mock("framer-motion", () => ({ motion: { div: "div" }, AnimatePresence: "animation-presence" }));
vi.mock("@/lib/analytics", () => ({ trackConversionEvent: mocks.track }));
import StickyDownloadBanner from "../client/src/components/StickyDownloadBanner";
import { ScrollProgressCTA } from "../client/src/components/ScrollProgressCTA";

type Element = React.ReactElement<Record<string, any>>;
const runners: HookRunner[] = [];
class HookRunner {
  slots: unknown[] = [];
  effects = new Map<number, { deps?: unknown[]; cleanup?: () => void }>();
  pending: Array<() => void> = [];
  cursor = 0;
  dirty = false;
  tree: React.ReactNode;
  constructor(private component: () => React.ReactNode) { runners.push(this); }
  useState(initial: unknown) {
    const i = this.cursor++;
    if (!(i in this.slots)) this.slots[i] = typeof initial === "function" ? initial() : initial;
    return [this.slots[i], (next: unknown) => {
      const value = typeof next === "function" ? next(this.slots[i]) : next;
      if (!Object.is(value, this.slots[i])) { this.slots[i] = value; this.dirty = true; }
    }];
  }
  useRef(initial: unknown) {
    const i = this.cursor++;
    if (!(i in this.slots)) this.slots[i] = { current: initial };
    return this.slots[i];
  }
  useEffect(effect: () => void | (() => void), deps?: unknown[]) {
    const i = this.cursor++;
    const prior = this.effects.get(i);
    if (prior && deps && prior.deps && deps.length === prior.deps.length && deps.every((v, j) => Object.is(v, prior.deps![j]))) return;
    this.pending.push(() => { prior?.cleanup?.(); this.effects.set(i, { deps, cleanup: effect() || undefined }); });
  }
  render() {
    let count = 0;
    do {
      if (++count > 20) throw new Error("Hook runner failed to settle");
      this.cursor = 0; this.dirty = false; mocks.active = this;
      try { this.tree = this.component(); } finally { mocks.active = null; }
      this.pending.splice(0).forEach(effect => effect());
    } while (this.dirty);
    return this.tree;
  }
  dispose() { this.effects.forEach(effect => effect.cleanup?.()); }
}
function elements(tree: React.ReactNode): Element[] {
  const result: Element[] = [];
  React.Children.forEach(tree, child => {
    if (!React.isValidElement<Record<string, any>>(child)) return;
    result.push(child, ...elements(child.props.children));
  });
  return result;
}
function primary(runner: HookRunner) {
  const links = elements(runner.tree).filter(e => e.type === "a" && e.props.onClick);
  expect(links).toHaveLength(1);
  return links[0];
}
let listeners: Map<string, Set<() => void>>;
let browser: { innerWidth: number; innerHeight: number; scrollY: number; addEventListener: any; removeEventListener: any };
let fetchGuard: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers();
  listeners = new Map();
  browser = { innerWidth: 1440, innerHeight: 800, scrollY: 0,
    addEventListener: (name: string, fn: () => void) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name)!.add(fn); },
    removeEventListener: (name: string, fn: () => void) => listeners.get(name)?.delete(fn),
  };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", { documentElement: { scrollHeight: 1800 } });
  vi.stubGlobal("sessionStorage", { getItem: vi.fn(() => null), setItem: vi.fn() });
  fetchGuard = vi.fn(() => { throw new Error("Unexpected network in callback test"); });
  vi.stubGlobal("fetch", fetchGuard);
});
afterEach(() => {
  try { expect(fetchGuard).not.toHaveBeenCalled(); }
  finally { runners.splice(0).forEach(r => r.dispose()); vi.useRealTimers(); vi.unstubAllGlobals(); }
});
function scroll(runner: HookRunner, percentage: number) {
  browser.scrollY = percentage * 10;
  listeners.get("scroll")?.forEach(fn => fn());
  runner.render();
}
function envelope(event_name: string, fields: Record<string, unknown>) {
  return { event_name, ...fields, event_version: 1, event_id: "sticky-regression-20261129", timestamp: "2026-11-29T15:00:00.000Z", page_path: mocks.route };
}
function validCalls() {
  for (const [event, fields] of mocks.track.mock.calls) {
    expect(analyticsEventEnvelopeSchema.safeParse(envelope(event, fields)).success).toBe(true);
    expect(Object.keys(fields).sort()).toEqual(["cta_id", "destination_path", "destination_type", "intent", "surface"]);
    expect(fields.surface).toBe("sticky");
    expect(fields.destination_path).not.toMatch(/[?#]/);
    expect(["cta_click", "content_engagement"]).toContain(event);
  }
}
const routes = [
  ["/treatments/dental-crown/", "/pricing/#treatment-plan-review"],
  ["/treatments/root-canal-procedure/", "/pricing/#treatment-plan-review"],
  ["/conditions/cavities/", "/pricing/#quick-check"],
  ["/life-stages/adults/", "/pricing/#complete-care"],
  ["/oral-health-hub/crown-cost/", "/pricing/#quick-check"],
  ["/guides/when-to-get-dental-second-opinion/", "/pricing/"],
  ["/symptoms/tooth-sensitivity/", "/symptom-quiz/"],
] as const;

describe("Sticky CTA analytics-only path normalization", () => {
  it("documents strict rejection of the old fragment-bearing payload without weakening the schema", () => {
    mocks.route = "/treatments/dental-crown/";
    const fields = { cta_id: "sticky_download_banner_cta", surface: "sticky", intent: "treatment_plan_review", destination_type: "internal_route" };
    expect(analyticsEventEnvelopeSchema.safeParse(envelope("cta_click", { ...fields, destination_path: "/pricing/#treatment-plan-review" })).success).toBe(false);
    expect(analyticsEventEnvelopeSchema.safeParse(envelope("cta_click", { ...fields, destination_path: "/pricing/" })).success).toBe(true);
  });

  describe.each([390, 1440])("StickyDownloadBanner at %ipx", width => {
    it.each(routes)("preserves navigation and one valid click for %s", (route, href) => {
      mocks.route = route; browser.innerWidth = width;
      expect(getPageContext(route).ctaLink).toBe(href);
      const runner = new HookRunner(() => StickyDownloadBanner()); runner.render();
      if (width >= 768) scroll(runner, 50);
      vi.advanceTimersByTime(width < 768 ? 8000 : 12000); runner.render();
      expect(mocks.track).not.toHaveBeenCalled();
      const link = primary(runner); expect(link.props.href).toBe(href);
      link.props.onClick();
      expect(mocks.track).toHaveBeenCalledTimes(1);
      expect(mocks.track.mock.calls[0][0]).toBe("cta_click");
      expect(mocks.track.mock.calls[0][1].cta_id).toBe("sticky_download_banner_cta");
      validCalls();
      link.props.onClick(); expect(mocks.track).toHaveBeenCalledTimes(2); validCalls();
    });
  });

  it.each(routes)("preserves both scroll phases and validates their events on %s", (route, href) => {
    mocks.route = route;
    const runner = new HookRunner(() => ScrollProgressCTA()); runner.render();
    expect(mocks.track).not.toHaveBeenCalled();
    scroll(runner, 50);
    expect(primary(runner).props.href).toBe(href);
    expect(mocks.track.mock.calls.map(([event, fields]) => [event, fields.cta_id])).toEqual([["content_engagement", "scroll_progress_soft_seen"]]);
    primary(runner).props.onClick();
    scroll(runner, 80);
    expect(primary(runner).props.href).toBe(href);
    primary(runner).props.onClick();
    expect(mocks.track.mock.calls.map(([event, fields]) => [event, fields.cta_id])).toEqual([
      ["content_engagement", "scroll_progress_soft_seen"], ["cta_click", "scroll_progress_soft_cta"],
      ["content_engagement", "scroll_progress_strong_seen"], ["cta_click", "scroll_progress_strong_cta"],
    ]);
    scroll(runner, 85); expect(mocks.track).toHaveBeenCalledTimes(4); validCalls();
  });
});
