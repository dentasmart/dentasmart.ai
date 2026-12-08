import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followLocationFragment, fragmentTargetId, shouldResetRouteScroll } from "../client/src/lib/fragmentNavigation";

let hash: string;
let target: any;
let headers: any[];
let mutation: () => void;
let frames: Map<number, () => void>;
let nextFrame: number;
let scrollTo: ReturnType<typeof vi.fn>;
let disconnect: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  hash = "#quick-check";
  target = undefined;
  headers = [];
  frames = new Map();
  nextFrame = 0;
  scrollTo = vi.fn();
  disconnect = vi.fn();
  vi.stubGlobal("window", { location: { get hash() { return hash; } }, scrollY: 100, scrollTo });
  vi.stubGlobal("document", {
    documentElement: {},
    getElementById: vi.fn(() => target),
    querySelectorAll: vi.fn(() => headers),
  });
  vi.stubGlobal("getComputedStyle", (element: any) => element.style);
  vi.stubGlobal("MutationObserver", class {
    constructor(callback: () => void) { mutation = callback; }
    observe = vi.fn();
    disconnect = disconnect;
  });
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function mount() {
  target = { isConnected: true, style: { scrollMarginTop: "24px" }, getBoundingClientRect: () => ({ top: 900 }) };
}
function flushFrames() {
  while (frames.size) {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((callback) => callback());
  }
}

describe("lazy route fragment navigation", () => {
  it("preserves Treatment Plan Review aliases and decodes ordinary fragment IDs", () => {
    expect(fragmentTargetId("#second-opinion")).toBe("treatment-plan-review");
    expect(fragmentTargetId("#treatment-plan-review")).toBe("treatment-plan-review");
    expect(fragmentTargetId("#quick-check")).toBe("quick-check");
    expect(fragmentTargetId("#section%20one")).toBe("section one");
    expect(fragmentTargetId("#%zz")).toBeNull();
    expect(fragmentTargetId("")).toBeNull();
    expect(fragmentTargetId("#")).toBeNull();
  });

  it("waits for the target to mount instead of resetting a lazy route to zero", () => {
    followLocationFragment();
    expect(scrollTo).not.toHaveBeenCalled();
    mount();
    mutation();
    mutation();
    flushFrames();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 100 + 900 - 24, behavior: "instant" });
    expect(disconnect).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("uses the full fixed-header height plus spacing without reducing existing scroll margin", () => {
    mount();
    headers = [{ offsetHeight: 113, style: { position: "fixed", top: "0px" } }];
    followLocationFragment();
    flushFrames();
    expect(scrollTo).toHaveBeenCalledWith({ top: 100 + 900 - (113 + 16), behavior: "instant" });
  });

  it("ignores static navigation elements and respects a larger target margin", () => {
    mount();
    target.style.scrollMarginTop = "160px";
    headers = [{ offsetHeight: 200, style: { position: "static", top: "auto" } }];
    followLocationFragment();
    flushFrames();
    expect(scrollTo).toHaveBeenCalledWith({ top: 100 + 900 - 160, behavior: "instant" });
  });

  it("cancels a stale destination when its fragment changes before scrolling", () => {
    mount();
    followLocationFragment();
    hash = "#complete-care";
    flushFrames();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
  });

  it("stops observing missing targets after the bounded wait", () => {
    followLocationFragment();
    vi.advanceTimersByTime(5000);
    mount();
    mutation();
    flushFrames();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalled();
  });

  it("cleans up pending animation frames on route exit", () => {
    mount();
    const stop = followLocationFragment();
    stop();
    flushFrames();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    [true, false, "", false],
    [false, true, "", false],
    [false, false, "#app-only", false],
    [false, false, "", true],
  ])("resets only a fresh non-fragment SPA transition: initial=%s traversal=%s hash=%s", (initial, traversal, fragment, expected) => {
    expect(shouldResetRouteScroll(initial as boolean, traversal as boolean, fragment as string)).toBe(expected);
  });
});
