import { buildSync } from "esbuild";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_EVENT_NAMES, type AnalyticsEventEnvelope } from "../shared/analyticsContract";
import type { AnalyticsEvent } from "../client/src/lib/analytics";

/** Actual exported APIs with a small document/transport harness, not SDK delivery or browser QA. */
const TEST_PIXEL_ID = "123456789012345";
const root = path.resolve(import.meta.dirname, "..");
// Vite can inline its env object before vi.stubEnv runs. Compile the unmodified
// real analytics + consent modules with synthetic build-time values instead.
const runtime = buildSync({
  stdin: {
    contents: 'export * from "./client/src/lib/analytics"; export * from "./client/src/lib/consent";',
    resolveDir: root,
  },
  bundle: true, write: false, platform: "node", format: "cjs",
  alias: { "@": path.join(root, "client/src"), "@shared": path.join(root, "shared") },
  define: { "import.meta.env": JSON.stringify({
    VITE_META_PIXEL_ID: TEST_PIXEL_ID,
    VITE_GA4_MEASUREMENT_ID: "G-SYNTHETIC",
    VITE_ANALYTICS_ENDPOINT: "https://analytics.example.invalid",
    VITE_ANALYTICS_WEBSITE_ID: "synthetic-website",
  }) },
}).outputFiles[0].text;
const MARKETING_KEY = "dentasmart_marketing_click_ids_v1";
const CAMPAIGN_KEY = "dentasmart_campaign_v1";
const SESSION_KEY = "dentasmart_analytics_session_v1";
const CHECKOUT_URL = "https://subscription.dentasmart.ai/checkout?plan=benefits_family_yearly";
const incoming = "?fbclid=synthetic-facebook-click&gclid=synthetic-google-click&utm_source=synthetic&utm_campaign=handoff&plan=benefits_family_yearly&token=synthetic-private-token";
const choices = [
  { analytics: false, marketing: false },
  { analytics: true, marketing: false },
  { analytics: false, marketing: true },
  { analytics: true, marketing: true },
];

function storage() {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: vi.fn((key: string) => entries.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { entries.set(key, value); }),
    removeItem: vi.fn((key: string) => { entries.delete(key); }),
  };
}

function browser() {
  const events = new EventTarget();
  const window = {
    location: { pathname: "/pricing/", search: incoming, hash: "#synthetic-private-fragment", href: `https://website.example.invalid/pricing/${incoming}#synthetic-private-fragment` },
    localStorage: storage(),
    sessionStorage: storage(),
    dataLayer: [] as unknown[],
    gtag: undefined as ((...args: unknown[]) => void) | undefined,
    fbq: undefined as ((...args: unknown[]) => void) | undefined,
    _fbq: undefined as ((...args: unknown[]) => void) | undefined,
    umami: { track: vi.fn() },
    origami: vi.fn(),
    dispatchEvent: vi.fn((event: Event) => events.dispatchEvent(event)),
  };
  const scripts: ReturnType<typeof script>[] = [];
  function script(src = "", tracked = false) {
    const attrs = new Map<string, string>(tracked ? [["data-dentasmart-consent-tracker", "true"]] : []);
    const element = {
      src, async: false,
      setAttribute: vi.fn((key: string, value: string) => { attrs.set(key, value); }),
      addEventListener: vi.fn(),
      remove: vi.fn(() => { const index = scripts.indexOf(element); if (index >= 0) scripts.splice(index, 1); }),
      attrs,
    };
    return element;
  }
  const document = {
    title: "Synthetic pricing document",
    referrer: "https://referrer.example.invalid/?token=synthetic-referrer-token&plan=benefits_family_yearly",
    querySelector: vi.fn((selector: string) => scripts.find(element =>
      element.attrs.has("data-dentasmart-consent-tracker") && selector.includes(`src="${element.src}"`)) ?? null),
    querySelectorAll: vi.fn((selector: string) => scripts.filter(element => selector === "script[src]" || element.attrs.has("data-dentasmart-consent-tracker"))),
    createElement: vi.fn(() => script()),
    head: { appendChild: vi.fn((element: ReturnType<typeof script>) => { scripts.push(element); }) },
  };
  const fetch = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  vi.stubGlobal("fetch", fetch);
  return { window, document, fetch, scripts, script };
}

type Browser = ReturnType<typeof browser>;
type Analytics = typeof import("../client/src/lib/analytics");
let env: Browser;
let analytics: Analytics;
let consent: typeof import("../client/src/lib/consent");

beforeEach(() => {
  env = browser();
  const module = { exports: {} as Analytics & typeof consent };
  new Function("module", "exports", runtime)(module, module.exports);
  analytics = module.exports;
  consent = module.exports;
});

afterEach(() => {
  try {
    for (const [url] of env.fetch.mock.calls) expect(url).toBe("/api/trpc/analytics.trackEvent");
    for (const [element] of env.document.head.appendChild.mock.calls) {
      expect(element.src).not.toMatch(/facebook|fbevents|\/tr\/?|123456789012345/i);
    }
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  }
});

function firstParty(): AnalyticsEventEnvelope[] {
  return env.fetch.mock.calls.map(([, options]) => JSON.parse(options.body).json);
}

function gaCalls(): unknown[][] {
  return env.window.dataLayer.map(value => Array.from(value as IArguments));
}

function select(choice: { analytics: boolean; marketing: boolean }) {
  consent.setConsentPreferences(choice);
  analytics.applyConsentState();
}

function interactions() {
  analytics.trackConversionEvent("checkout_started", {
    cta_id: "synthetic_plan_cta", surface: "pricing_card", intent: "checkout",
    destination_type: "external_checkout", destination_path: CHECKOUT_URL,
    platform: undefined,
  });
  analytics.trackConversionEvent("pricing_plan_selected", {
    cta_id: "synthetic_plan_selection", surface: "pricing_card", intent: "pricing",
    destination_type: "external_checkout", destination_path: CHECKOUT_URL,
    platform: undefined,
  });
  analytics.trackConversionEvent("employer_demo_submitted", {
    cta_id: "synthetic_lead", surface: "employer_form", intent: "employer_demo",
    destination_type: "employer_form", destination_path: undefined, platform: undefined,
  });
  for (const event of [...ANALYTICS_EVENT_NAMES, "pricing_plan_select", "demo_request_submit", "download_ios_click"] as AnalyticsEvent[]) {
    analytics.trackEvent(event, { click_url: CHECKOUT_URL, fbclid: "synthetic-facebook-click", plan: "benefits_family_yearly", token: "synthetic-private-token" });
  }
  // Runtime strings must not resurrect Purchase, renamed events or custom dispatch.
  for (const event of ["Purchase", "purchase", "InitiateCheckout", "Lead", "PageView", "CompleteRegistration", "login", "register", "redirect", "renamed_purchase", "unknown_custom_event"]) {
    analytics.trackEvent(event as AnalyticsEvent, { click_url: CHECKOUT_URL });
    analytics.trackConversionEvent(event as AnalyticsEvent, {
      cta_id: undefined, surface: undefined, intent: undefined, platform: undefined,
      destination_type: "external_checkout", destination_path: CHECKOUT_URL,
    });
  }
}

describe("public Meta checkout handoff is fail closed", () => {
  it("keeps a configured synthetic Pixel diagnostic-only, including default consent", () => {
    expect(analytics.getMetaPixelId()).toBe(TEST_PIXEL_ID);
    expect(analytics.getGA4MeasurementId()).toBe("G-SYNTHETIC");
    analytics.initAllAnalytics();
    analytics.beginRouteView("/pricing/");
    interactions();
    expect(env.window.fbq).toBeUndefined();
    expect(env.document.createElement).not.toHaveBeenCalled();
    expect(env.fetch).not.toHaveBeenCalled();
    expect(gaCalls()).toEqual([]);
    expect(consent.getConsentPreferences()).toMatchObject({ analytics: false, marketing: false });
  });

  it.each(choices)("blocks all Meta events and SDK loads with analytics=$analytics marketing=$marketing across repeated interactions and routes", choice => {
    env.window.sessionStorage.setItem(MARKETING_KEY, JSON.stringify({ fbclid: "synthetic-old-facebook", gclid: "synthetic-old-google" }));
    env.window.sessionStorage.setItem("unrelated_preference", "preserved");
    env.window.sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify({ utm_source: "prior", landing_path: "/download/", captured_at: "2026-01-01", updated_at: "2026-01-01" }));
    env.window.sessionStorage.setItem(SESSION_KEY, "synthetic-existing-session");
    select(choice);
    analytics.initAllAnalytics();
    expect(analytics.getMetaPixelId()).toBe(TEST_PIXEL_ID);
    expect(env.window.sessionStorage.entries.has(MARKETING_KEY)).toBe(false);
    for (const path of ["/pricing/", "/us/pricing/", "/download/", "/pricing/", "/us/pricing/"]) {
      env.window.location.pathname = path;
      analytics.beginRouteView(path);
      analytics.trackPageView(path); // Duplicate in the same route view.
      interactions();
      interactions();
      analytics.applyConsentState();
    }
    expect(env.window.fbq).toBeUndefined();
    expect(env.window._fbq).toBeUndefined();
    expect(env.scripts.every(script => !/facebook|fbevents/i.test(script.src))).toBe(true);
    expect(env.window.sessionStorage.setItem.mock.calls.filter(([key]) => key === MARKETING_KEY)).toHaveLength(1); // Seed only, never recaptured.
    expect(env.window.sessionStorage.entries.get("unrelated_preference")).toBe("preserved");
    expect(consent.getConsentPreferences()).toMatchObject(choice);
    expect(analytics.getConsentStateForTesting()).toEqual(choice);
    if (choice.analytics) {
      expect(env.document.head.appendChild).toHaveBeenCalledTimes(2); // Existing GA4 + Umami only.
      expect(firstParty().filter(event => event.event_name === "page_view")).toHaveLength(15); // Five route views + two explicit page_view event calls per route.
      expect(firstParty().some(event => event.event_name === "checkout_started" && event.destination_path === CHECKOUT_URL)).toBe(true);
      expect(firstParty()[0].session_id).toBe("synthetic-existing-session");
      expect(firstParty()[0].campaign).toMatchObject({ utm_source: "synthetic", utm_campaign: "handoff", landing_path: "/download/" });
      expect(gaCalls().filter(call => call[0] === "event")).toHaveLength(firstParty().length);
      for (const event of firstParty()) {
        expect(ANALYTICS_EVENT_NAMES).toContain(event.event_name);
        const serialized = JSON.stringify(event);
        expect(serialized).not.toMatch(/synthetic-facebook-click|synthetic-google-click|synthetic-private-token|synthetic-referrer-token|synthetic-private-fragment|click_url|fbclid|gclid/);
      }
    } else {
      expect(env.document.createElement).not.toHaveBeenCalled();
      expect(firstParty()).toEqual([]);
      expect(gaCalls()).toEqual([]);
      expect(env.window.umami.track).not.toHaveBeenCalled();
      expect(env.window.sessionStorage.entries.has(CAMPAIGN_KEY)).toBe(false);
      expect(env.window.sessionStorage.entries.has(SESSION_KEY)).toBe(false);
    }
    // The separate existing visitor consent adapter is unchanged.
    expect(env.window.origami).toHaveBeenCalledWith("consent", choice.marketing ? "granted" : "denied");
  });

  it.each(choices)("revokes an existing SDK before dropping globals/scripts with analytics=$analytics marketing=$marketing", choice => {
    const order: string[] = [];
    const pixel = vi.fn((...args: unknown[]) => {
      expect(args).toEqual(["consent", "revoke"]);
      expect(env.window.fbq).toBe(pixel);
      expect(env.window._fbq).toBe(pixel);
      expect(env.scripts).toContain(metaScript);
      order.push("revoke");
    });
    env.window.fbq = pixel;
    env.window._fbq = pixel;
    const metaScript = env.script("https://connect.facebook.net/en_US/fbevents.js"); // Also remove unmarked legacy scripts.
    env.scripts.push(metaScript);
    const remove = metaScript.remove.getMockImplementation()!;
    metaScript.remove.mockImplementation(() => {
      expect(order).toEqual(["revoke"]);
      expect(env.window.fbq).toBeUndefined();
      expect(env.window._fbq).toBeUndefined();
      order.push("remove");
      remove();
    });
    const unrelated = env.script("https://static.example.invalid/unrelated.js");
    env.scripts.push(unrelated);
    select(choice);
    expect(pixel.mock.calls).toEqual([["consent", "revoke"]]);
    expect(order).toEqual(["revoke", "remove"]);
    expect(analytics.hasLoadedConsentTrackers()).toBe(true); // Removal does not establish that SDK listeners are gone.
    expect(env.scripts).toContain(unrelated);
    analytics.initAllAnalytics();
    interactions();
    analytics.beginRouteView("/pricing/");
    expect(pixel.mock.calls).toEqual([["consent", "revoke"]]);
    expect(JSON.stringify(pixel.mock.calls)).not.toMatch(/Purchase|InitiateCheckout|PageView|Lead|trackCustom|synthetic|plan=|event_id|session_id|cta_id|route_family/);
  });

  it("revokes each distinct existing alias and completes cleanup if revocation or storage throws", () => {
    const pixel = vi.fn(() => { throw new Error("synthetic SDK failure"); });
    const alias = vi.fn();
    env.window.fbq = pixel;
    env.window._fbq = alias;
    const metaScript = env.script("https://connect.facebook.net/en_GB/fbevents.js", true);
    env.scripts.push(metaScript);
    env.window.sessionStorage.removeItem.mockImplementation(() => { throw new Error("synthetic unavailable storage"); });
    expect(() => analytics.initAllAnalytics()).not.toThrow();
    expect(pixel.mock.calls).toEqual([["consent", "revoke"]]);
    expect(alias.mock.calls).toEqual([["consent", "revoke"]]);
    expect(metaScript.remove).toHaveBeenCalledOnce();
    expect(env.window.fbq).toBeUndefined();
    expect(env.window._fbq).toBeUndefined();
  });

  it("revokes an SDK introduced after initialization at actual event/route entry points, even on a restricted path", () => {
    select({ analytics: true, marketing: true });
    for (const action of [
      () => analytics.trackEvent("Purchase" as AnalyticsEvent),
      () => analytics.trackConversionEvent("checkout_started", {
        cta_id: undefined, surface: undefined, intent: undefined, platform: undefined,
        destination_type: "external_checkout", destination_path: CHECKOUT_URL,
      }),
      () => analytics.beginRouteView("/us/resources/"),
      () => analytics.trackPageView("/pricing/"),
      () => analytics.applyConsentState(),
    ]) {
      const pixel = vi.fn();
      env.window.fbq = pixel;
      env.window._fbq = pixel;
      env.window.location.pathname = "/us/resources/";
      action();
      expect(pixel.mock.calls).toEqual([["consent", "revoke"]]);
      expect(env.window.fbq).toBeUndefined();
    }
    expect(firstParty()).toEqual([]);
    expect(gaCalls().filter(call => call[0] === "event")).toEqual([]);
  });

  it("preserves GA4 and first-party fields, pageview deduplication and consent withdrawal/reacceptance", () => {
    select({ analytics: true, marketing: true });
    const gtag = env.window.gtag;
    analytics.beginRouteView("/pricing/");
    analytics.trackPageView("/pricing/");
    analytics.trackConversionEvent("checkout_started", {
      cta_id: "synthetic_checkout", surface: "pricing_card", intent: "checkout",
      destination_type: "external_checkout", destination_path: CHECKOUT_URL,
      platform: undefined,
    });
    expect(gaCalls().slice(0, 2)).toEqual([["js", expect.any(Date)], ["config", "G-SYNTHETIC", { send_page_view: false }]]);
    expect(firstParty()).toHaveLength(2);
    const checkout = firstParty()[1];
    expect(checkout).toMatchObject({
      event_name: "checkout_started", event_version: 1, page_path: "/pricing/", route_family: "pricing",
      cta_id: "synthetic_checkout", surface: "pricing_card", intent: "checkout",
      destination_type: "external_checkout", destination_path: CHECKOUT_URL,
      campaign: { utm_source: "synthetic", utm_campaign: "handoff", landing_path: "/pricing/" },
    });
    const external = { event_id: checkout.event_id, surface: "pricing_card", intent: "checkout", cta_id: "synthetic_checkout", route_family: "pricing", platform: "" };
    expect(gaCalls().at(-1)).toEqual(["event", "checkout_started", external]);
    expect(env.window.umami.track).toHaveBeenCalledWith("checkout_started", external);
    const pageviewProperties = env.window.umami.track.mock.calls[0][0];
    expect(pageviewProperties({ website: "synthetic-existing-website" })).toEqual({ website: "synthetic-existing-website", url: "/pricing/", title: env.document.title });
    expect(env.fetch.mock.calls[1][1]).toMatchObject({ method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, credentials: "include" });
    select({ analytics: true, marketing: false });
    expect(env.window.gtag).toBe(gtag);
    analytics.trackPageView("/pricing/");
    expect(firstParty()).toHaveLength(2); // Marketing changes do not reset analytics delivery.
    select({ analytics: false, marketing: false });
    interactions();
    analytics.beginRouteView("/pricing/");
    expect(firstParty()).toHaveLength(2);
    expect(env.window.gtag).toBeUndefined();
    expect(env.scripts).toHaveLength(0);
    expect(env.window.sessionStorage.entries.has(CAMPAIGN_KEY)).toBe(false);
    expect(env.window.sessionStorage.entries.has(SESSION_KEY)).toBe(false);
    select({ analytics: true, marketing: true });
    analytics.trackPageView("/pricing/");
    env.window.location.pathname = "/download/";
    analytics.beginRouteView("/download/");
    env.window.location.pathname = "/pricing/";
    analytics.beginRouteView("/pricing/");
    analytics.trackPageView("/pricing/");
    expect(firstParty().map(event => event.event_name)).toEqual(["page_view", "checkout_started", "page_view", "page_view", "page_view"]);
    expect(env.document.head.appendChild).toHaveBeenCalledTimes(4); // Reaccepted GA4/Umami, still no Meta SDK.
    expect(env.window.fbq).toBeUndefined();
    expect(consent.getConsentPreferences()).toMatchObject({ analytics: true, marketing: true });
  });
});
