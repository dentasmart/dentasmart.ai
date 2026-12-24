import { readFileSync } from "node:fs";
import vm from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isDentalCalculatorPath,
  isEmailUnsubscribePath,
  isPrivateResourcePath,
  isTrackingRestrictedPath,
} from "../shared/privacyRoutes";
import { canTrackCurrentPath, CONSENT_STORAGE_KEY, getConsentPreferences } from "../client/src/lib/consent";

const hookState = vi.hoisted(() => ({
  location: "/us/resources/",
  ref: { current: null as string | null },
  layoutEffect: vi.fn((effect: () => void) => effect()),
  startRouteView: vi.fn(),
  claim: vi.fn(),
}));

vi.mock("react", () => ({
  useLayoutEffect: hookState.layoutEffect,
  useRef: () => hookState.ref,
}));
vi.mock("wouter", () => ({ useLocation: () => [hookState.location] }));
vi.mock("../shared/pageviewState", async importOriginal => {
  const actual = await importOriginal<typeof import("../shared/pageviewState")>();
  return {
    ...actual,
    createPageviewDeliveryState: () => {
      const state = actual.createPageviewDeliveryState();
      return {
        ...state,
        startRouteView: (...args: Parameters<typeof state.startRouteView>) => {
          hookState.startRouteView(...args);
          return state.startRouteView(...args);
        },
        claim: (...args: Parameters<typeof state.claim>) => {
          hookState.claim(...args);
          return state.claim(...args);
        },
      };
    },
  };
});

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const resources = [
  "/us",
  "/us/resources",
  "/us/treatment-plan-review",
  "/us/affordable-dental-care",
  "/us/dental-discount-plan-vs-insurance",
  "/us/organizations",
  "/us/personal-ai-dentist",
  "/guides/how-to-read-dental-treatment-plan",
  "/dental-costs/dental-crown-cost",
  "/dental-costs/root-canal-cost",
  "/dental-costs/dental-implant-cost",
  "/dental-costs/dentures-cost",
];
const variants = resources.flatMap(path => [path, `${path}/`, `${path}?answer=private#result`, `${path}/#quote=private`]);
const unrelated = [
  "/dental-costs/teeth-whitening-cost/", "/dental-costs/dental-crown-cost-other/", "/", "/pricing/", "/download/", "/us/pricing/", "/us/join/", "/us/other",
  "/usa", "/us-home", "/US/resources", "/us/resources-other", "/us/resources/child",
  "/us/organizations/employers", "/us/organizations/associations/", "/us/organizations/unions",
  "/us/organizations/self-funded-employers/", "/us/organizations-other",
  "/guides/another-guide", "/guides/how-to-read-dental-treatment-plan-other",
  "/guides/how-to-read-dental-treatment-plan/child", "/us/resources//",
  "//us/resources", "/us/pricing?next=/us/resources#private",
];

function browser(path: string) {
  const consent = { version: 1, analytics: true, marketing: true, decided_at: "2026-01-01", updated_at: "2026-01-01" };
  const loadCallbacks: Array<() => void> = [];
  const window = {
    location: { pathname: path, search: "?answer=private-form-answer&utm_source=search&fbclid=private", reload: vi.fn() },
    localStorage: { getItem: vi.fn((key: string) => key === CONSENT_STORAGE_KEY ? JSON.stringify(consent) : null), setItem: vi.fn() },
    sessionStorage: { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() },
    dataLayer: [] as unknown[],
    gtag: vi.fn(), fbq: vi.fn(), umami: { track: vi.fn() }, origami: vi.fn(),
  };
  const document = {
    title: "private-form-answer",
    querySelector: vi.fn((_selector: string): unknown => null),
    querySelectorAll: vi.fn(() => []),
    createElement: vi.fn(() => ({
      src: "", async: false, setAttribute: vi.fn(),
      addEventListener: vi.fn((_event: string, callback: () => void) => { loadCallbacks.push(callback); }),
    })),
    head: { appendChild: vi.fn() },
  };
  const fetch = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("VITE_ANALYTICS_ENABLED", "true");
  vi.stubEnv("VITE_GA4_MEASUREMENT_ID", "G-TEST123");
  vi.stubEnv("VITE_META_PIXEL_ID", "123456789");
  vi.stubEnv("VITE_ANALYTICS_ENDPOINT", "https://analytics.example.test");
  vi.stubEnv("VITE_ANALYTICS_WEBSITE_ID", "test-website");
  return { window, document, fetch, loadCallbacks, consent };
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  hookState.ref.current = null;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("exact private resource boundaries", () => {
  it.each(variants)("restricts %s without query or fragment leakage", path => {
    expect(isPrivateResourcePath(path)).toBe(true);
    expect(isTrackingRestrictedPath(path)).toBe(true);
    expect(isDentalCalculatorPath(path)).toBe(false);
    browser(path);
    expect(getConsentPreferences()).toMatchObject({ analytics: true, marketing: true });
    expect(canTrackCurrentPath()).toBe(false);
  });

  it.each(unrelated)("retains ordinary consent eligibility for %s", path => {
    expect(isPrivateResourcePath(path)).toBe(false);
    expect(isTrackingRestrictedPath(path)).toBe(false);
    browser(path);
    expect(canTrackCurrentPath()).toBe(true);
  });

  it("preserves calculator and unsubscribe matcher semantics independently", () => {
    for (const path of ["/us/compare-dental-costs", "/us/compare-dental-costs/?answer=private#scenario"]) {
      expect(isDentalCalculatorPath(path)).toBe(true);
      expect(isPrivateResourcePath(path)).toBe(false);
      expect(isTrackingRestrictedPath(path)).toBe(true);
    }
    expect(isDentalCalculatorPath("/us/")).toBe(false);
    expect(isDentalCalculatorPath("/us/compare-dental-costs/extra")).toBe(false);
    expect(isEmailUnsubscribePath("/email/unsubscribe/private-token?source=email")).toBe(true);
    expect(isTrackingRestrictedPath("/email/unsubscribe/private-token")).toBe(true);
    expect(isPrivateResourcePath("/email/unsubscribe/private-token")).toBe(false);
  });
});

describe("SDK-free private documents and emissions", () => {
  it.each(variants)("does not instantiate Origami on direct document %s", path => {
    const bootstrap = source("client/index.html").match(/<script>\s*([\s\S]*?)<\/script>/)![1];
    const url = new URL(path, "https://dentasmart.ai");
    const window = { location: { pathname: url.pathname, search: url.search, hash: url.hash } };
    const createElement = vi.fn();
    vm.runInNewContext(bootstrap, { window, document: { createElement } });
    expect(createElement).not.toHaveBeenCalled();
    expect(window).not.toHaveProperty("origami");
  });

  it.each(["/", "/pricing/", "/guides/another-guide/", "/guides/how-to-read-dental-treatment-plan-other", "/guides/how-to-read-dental-treatment-plan/child"])("keeps global pending-consent Origami loader on %s", path => {
    const bootstrap = source("client/index.html").match(/<script>\s*([\s\S]*?)<\/script>/)![1];
    const window: Record<string, unknown> = { location: { pathname: path } };
    const appendChild = vi.fn();
    vm.runInNewContext(bootstrap, { window, document: {
      getElementById: () => ({ content: { querySelector: () => ({ attributes: [{ name: "data-consent", value: "pending" }] }) } }),
      createElement: () => ({ setAttribute: vi.fn() }),
      body: { appendChild },
    } });
    expect(window.origami).toBeTypeOf("function");
    expect(appendChild).toHaveBeenCalledOnce();
  });

  it.each(resources)("never initializes, creates, claims, enqueues or sends an event on %s with accepted consent", async path => {
    const env = browser(path);
    const existingPixel = env.window.fbq;
    const analytics = await import("../client/src/lib/analytics");
    const { applyOrigamiConsent, identifyOrigamiUser } = await import("../client/src/lib/origamiVisitors");
    analytics.initAllAnalytics();
    analytics.applyConsentState(env.consent);
    applyOrigamiConsent();
    identifyOrigamiUser("private-form-answer");
    analytics.beginRouteView(path);
    analytics.trackPageView(path);
    // An outgoing click and an incorrectly supplied ordinary pageview must not bypass the current-path gate.
    analytics.trackPageView("/download/");
    analytics.trackEvent("cta_click", { user_entered_text: "private-form-answer", answer: "private-form-answer" });
    analytics.trackConversionEvent("cta_click", {
      cta_id: "private-form-answer", destination_type: "internal_route", destination_path: "/download/",
      surface: "hero", intent: "content_engagement", platform: undefined,
    });
    analytics.trackAppDownload("ios", "private-form-answer");
    expect(analytics.shouldDisableAnalyticsForPath(`${path}/?answer=private#quote`)).toBe(true);
    expect(hookState.startRouteView).not.toHaveBeenCalled();
    expect(hookState.claim).not.toHaveBeenCalled();
    expect(env.document.createElement).not.toHaveBeenCalled();
    expect(env.document.head.appendChild).not.toHaveBeenCalled();
    expect(env.window.dataLayer).toEqual([]);
    expect(env.window.gtag).not.toHaveBeenCalled();
    expect(existingPixel.mock.calls).toEqual([["consent", "revoke"]]);
    expect(env.window.fbq).toBeUndefined();
    expect(env.window.umami.track).not.toHaveBeenCalled();
    expect(env.window.origami).not.toHaveBeenCalled();
    expect(env.fetch).not.toHaveBeenCalled();
    expect(env.window.sessionStorage.setItem).not.toHaveBeenCalled();
  });

  it("retains ordinary analytics and Origami consent with path-only event delivery, but no Meta initialization", async () => {
    const env = browser("/pricing/");
    const existingPixel = env.window.fbq;
    const analytics = await import("../client/src/lib/analytics");
    analytics.initAllAnalytics();
    // Vite may inline deployment-provided IDs before vi.stubEnv runs.
    const configuredCount = 1 + Number(Boolean(analytics.getGA4MeasurementId()));
    expect(env.document.head.appendChild).toHaveBeenCalledTimes(configuredCount);
    expect(existingPixel.mock.calls).toEqual([["consent", "revoke"]]);
    expect(env.window.fbq).toBeUndefined();
    expect(env.window.origami).toHaveBeenCalledWith("consent", "granted");
    analytics.trackEvent("cta_click", { answer: "private-form-answer" });
    expect(env.fetch).toHaveBeenCalledOnce();
    const body = env.fetch.mock.calls[0][1].body as string;
    expect(body).not.toContain("private-form-answer");
    expect(JSON.parse(body).json).toMatchObject({ page_path: "/pricing/", event_name: "cta_click" });
  });

  it("discards pending Umami delivery if its SDK finishes loading on a private route", async () => {
    const env = browser("/pricing/");
    const analytics = await import("../client/src/lib/analytics");
    analytics.initAllAnalytics();
    const track = env.window.umami.track;
    Object.assign(env.window, { umami: undefined });
    analytics.beginRouteView("/pricing/");
    expect(env.loadCallbacks).toHaveLength(1);
    env.window.location.pathname = "/guides/how-to-read-dental-treatment-plan/";
    Object.assign(env.window, { umami: { track } });
    env.loadCallbacks[0]();
    expect(track).not.toHaveBeenCalled();
    env.window.location.pathname = "/pricing/";
    env.loadCallbacks[0]();
    expect(track).not.toHaveBeenCalled();
  });

  it("does not queue a private pageview for later SDK delivery from an ordinary document", async () => {
    const env = browser("/pricing/");
    const analytics = await import("../client/src/lib/analytics");
    analytics.initAllAnalytics();
    const track = env.window.umami.track;
    Object.assign(env.window, { umami: undefined });
    analytics.beginRouteView("/us/resources/?answer=private#quote");
    analytics.trackPageView("/guides/how-to-read-dental-treatment-plan/");
    Object.assign(env.window, { umami: { track } });
    env.loadCallbacks[0]();
    expect(track).not.toHaveBeenCalled();
    expect(env.fetch).not.toHaveBeenCalled();
    expect(hookState.startRouteView).not.toHaveBeenCalled();
    expect(hookState.claim).not.toHaveBeenCalled();
  });
});

describe("fresh-document route boundary", () => {
  it.each(resources)("reloads before paint on entry to %s when a consent SDK is already present", async path => {
    const env = browser(path);
    env.document.querySelector.mockImplementation(selector => selector.includes("data-dentasmart-consent-tracker") ? {} : null);
    const analytics = await import("../client/src/lib/analytics");
    const begin = vi.spyOn(analytics, "beginRouteView");
    const { usePageTracking } = await import("../client/src/hooks/usePageTracking");
    hookState.location = path;
    hookState.ref.current = "/pricing/";
    usePageTracking();
    expect(hookState.layoutEffect).toHaveBeenCalledOnce();
    expect(env.window.location.reload).toHaveBeenCalledOnce();
    expect(begin).not.toHaveBeenCalled();
    expect(env.fetch).not.toHaveBeenCalled();
  });

  it("reloads the global quote guide when Origami has been loaded previously", async () => {
    const path = "/guides/how-to-read-dental-treatment-plan/";
    const env = browser(path);
    env.document.querySelector.mockReturnValue({});
    const { usePageTracking } = await import("../client/src/hooks/usePageTracking");
    hookState.location = path;
    hookState.ref.current = "/guides/another-guide/";
    usePageTracking();
    expect(env.window.location.reload).toHaveBeenCalledOnce();
    expect(env.fetch).not.toHaveBeenCalled();
  });

  it("reloads on private entry after revoked consent has removed SDK script tags", async () => {
    const env = browser("/pricing/");
    const analytics = await import("../client/src/lib/analytics");
    expect(analytics.hasLoadedConsentTrackers()).toBe(false);
    analytics.initAllAnalytics();
    expect(analytics.hasLoadedConsentTrackers()).toBe(true);
    analytics.applyConsentState({ ...env.consent, analytics: false, marketing: false });
    expect(analytics.hasLoadedConsentTrackers()).toBe(true);
    expect(env.document.querySelector("script[data-dentasmart-consent-tracker]")).toBeNull();
    env.window.location.pathname = "/us/resources/";
    hookState.location = "/us/resources/";
    hookState.ref.current = "/pricing/";
    const { usePageTracking } = await import("../client/src/hooks/usePageTracking");
    usePageTracking();
    expect(env.window.location.reload).toHaveBeenCalledOnce();
    expect(env.fetch).not.toHaveBeenCalled();
  });

  it.each(resources)("neither reloads nor tracks a clean direct document for %s", async path => {
    const env = browser(path);
    const analytics = await import("../client/src/lib/analytics");
    const begin = vi.spyOn(analytics, "beginRouteView");
    const { usePageTracking } = await import("../client/src/hooks/usePageTracking");
    hookState.location = path;
    usePageTracking();
    expect(env.window.location.reload).not.toHaveBeenCalled();
    expect(begin).not.toHaveBeenCalled();
    expect(env.fetch).not.toHaveBeenCalled();
  });

  it.each(resources)("uses a new consent-governed document when leaving %s", async path => {
    const env = browser("/pricing/");
    const analytics = await import("../client/src/lib/analytics");
    const begin = vi.spyOn(analytics, "beginRouteView");
    const { usePageTracking } = await import("../client/src/hooks/usePageTracking");
    hookState.location = "/pricing/";
    hookState.ref.current = path;
    usePageTracking();
    expect(env.window.location.reload).toHaveBeenCalledOnce();
    expect(begin).not.toHaveBeenCalled();
  });

  it("keeps ordinary route views and the existing all-US Origami reload rule", async () => {
    const env = browser("/pricing/");
    const analytics = await import("../client/src/lib/analytics");
    const begin = vi.spyOn(analytics, "beginRouteView");
    const { usePageTracking } = await import("../client/src/hooks/usePageTracking");
    hookState.location = "/pricing/";
    usePageTracking();
    expect(begin).toHaveBeenCalledWith("/pricing/");
    expect(env.window.location.reload).not.toHaveBeenCalled();
    env.window.location.pathname = "/us/pricing/";
    hookState.location = "/us/pricing/";
    env.document.querySelector.mockReturnValue({});
    begin.mockClear();
    usePageTracking();
    expect(env.window.location.reload).toHaveBeenCalledOnce();
    expect(begin).not.toHaveBeenCalled();
  });
});
