import * as React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("wouter", () => ({ useLocation: () => ["/"], useSearch: () => "" }));
import RegionLandingGate, {
  getRegionLandingDecision, REGION_LOOKUP_TIMEOUT_MS, startRegionLandingGate,
} from "../client/src/components/RegionLandingGate";
import {
  getExplicitRegionOverride, getJourneyHomeHref, getUsLandingHref,
  rememberUsJourney, setExplicitRegionOverride, US_GLOBAL_APP_HREF,
} from "../client/src/lib/usSiteContext";

type RegionResponse = { ok: boolean; json: () => Promise<unknown> };
let browser: {
  location: { pathname: string; search: string; hash: string; replace: ReturnType<typeof vi.fn> };
  navigator: { userAgent: string };
  sessionStorage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn>; removeItem: ReturnType<typeof vi.fn> };
};
let values: Map<string, string>;
let request: ReturnType<typeof vi.fn>;
const cleanups: Array<() => void> = [];
const response = (body: unknown, ok = true): RegionResponse => ({ ok, json: vi.fn(async () => body) });
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const start = () => cleanups.push(startRegionLandingGate(browser, request as typeof fetch));
function pending() {
  let resolve!: (value: RegionResponse) => void;
  request.mockReturnValue(new Promise<RegionResponse>(done => { resolve = done; }));
  return resolve;
}

beforeEach(() => {
  vi.useFakeTimers();
  values = new Map();
  browser = {
    location: { pathname: "/", search: "", hash: "", replace: vi.fn() },
    navigator: { userAgent: "Mozilla/5.0 ordinary visitor" },
    sessionStorage: {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
      removeItem: vi.fn((key: string) => { values.delete(key); }),
    },
  };
  request = vi.fn(async () => response({ region: "US" }));
  vi.stubGlobal("window", browser);
  vi.stubGlobal("React", React);
});
afterEach(() => {
  cleanups.splice(0).forEach(cleanup => cleanup());
  vi.useRealTimers(); vi.unstubAllGlobals();
});

describe("root-only first-party landing", () => {
  it("fetches a fresh undecided root once, omits credentials/cache and replaces to the fixed US owner", async () => {
    browser.location.search = "?utm_source=partner&campaign=a%20b";
    browser.location.hash = "#membership";
    start(); await flush();
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith("/api/site-region", {
      method: "GET", credentials: "omit", cache: "no-store", redirect: "error",
      headers: { Accept: "application/json" }, signal: expect.any(AbortSignal),
    });
    expect(browser.location.replace).toHaveBeenCalledWith("/us/?utm_source=partner&campaign=a+b#membership");
    expect(browser.sessionStorage.setItem).not.toHaveBeenCalled();
    expect(getExplicitRegionOverride()).toBeNull();
  });

  it.each(["/us", "/us/", "/us/compare-dental-costs/", "/us/compare-dental-costs", "/features/", "/privacy-policy/", "/account-deletion/", "/email/unsubscribe/token", "/api/site-region", "/unknown", "//"])("never looks up or redirects deep URL %s", async pathname => {
    browser.location.pathname = pathname; start(); await flush();
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each([null, "CA", "GB", "us", " US ", "USA", "US,CA", "", 1, {}, ["US"]])("defaults global for non-US or malformed region %j", async region => {
    request.mockResolvedValue(response({ region })); start(); await flush();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each([null, {}, [], "US", { country: "US" }, { region: null, country: "US" }])("defaults global for malformed payload %j", async body => {
    request.mockResolvedValue(response(body)); start(); await flush();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each([400, 403, 404, 500, 503])("does not consume an error response (%i)", async () => {
    const bad = response({ region: "US" }, false);
    request.mockResolvedValue(bad); start(); await flush();
    expect(bad.json).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each(["reject", "throw", "json"])("stays global on %s failure", async mode => {
    if (mode === "reject") request.mockRejectedValue(new Error("offline"));
    else if (mode === "throw") request.mockImplementation(() => { throw new Error("blocked"); });
    else request.mockResolvedValue({ ok: true, json: () => Promise.reject(new Error("invalid JSON")) });
    start(); await flush(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("aborts by 1500 ms and ignores even a transport that resolves after abort", async () => {
    const resolve = pending(); start(); await flush();
    expect(REGION_LOOKUP_TIMEOUT_MS).toBeLessThanOrEqual(1500);
    const signal = request.mock.calls[0][1].signal;
    await vi.advanceTimersByTimeAsync(REGION_LOOKUP_TIMEOUT_MS - 1);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1); expect(signal.aborted).toBe(true);
    resolve(response({ region: "US" })); await flush();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("bounds JSON body parsing as well as response headers", async () => {
    let finish!: (body: unknown) => void;
    request.mockResolvedValue({ ok: true, json: () => new Promise(done => { finish = done; }) });
    start(); await flush(); await vi.advanceTimersByTimeAsync(1500);
    finish({ region: "US" }); await flush();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });
});

describe("explicit choices and native functional URLs", () => {
  it.each(["GLOBAL", "CA", "GB"] as const)("honors %s before the old US marker and country", async region => {
    rememberUsJourney(); setExplicitRegionOverride(region); start(); await flush();
    expect(getJourneyHomeHref()).toBe("/"); expect(request).not.toHaveBeenCalled();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("honors explicit US regardless of country without a lookup", async () => {
    setExplicitRegionOverride("US"); start(); await flush();
    expect(browser.location.replace).toHaveBeenCalledWith("/us/"); expect(request).not.toHaveBeenCalled();
  });

  it("migrates an old journey marker as a root return, without persisting a manual choice", async () => {
    values.set("dentasmart:us-journey", "1"); start(); await flush();
    expect(browser.location.replace).toHaveBeenCalledWith("/us/"); expect(request).not.toHaveBeenCalled();
    expect(getExplicitRegionOverride()).toBeNull();
  });

  it.each(["same-tab", "middle-click/new-tab", "reload", "Back"])("preserves native app bypass and US Home on %s", async () => {
    rememberUsJourney(); setExplicitRegionOverride("US");
    browser.location.search = new URL(US_GLOBAL_APP_HREF, "https://example.invalid").search;
    start(); await flush();
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
    expect(getJourneyHomeHref()).toBe("/us/"); expect(getExplicitRegionOverride()).toBe("US");
  });

  it("the app bypass is functional in a fresh tab without any storage/journey", async () => {
    browser.location.search = "?view=app";
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(browser.sessionStorage.setItem).not.toHaveBeenCalled();
    start(); await flush();
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("retains US Home on a no-session app URL with blocked storage, before the gate runs", async () => {
    Object.defineProperty(browser, "sessionStorage", { get() { throw new Error("blocked"); } });
    browser.location.search = "?view=app";
    expect(getJourneyHomeHref()).toBe("/us/"); start(); await flush();
    browser.location.pathname = "/features/"; browser.location.search = "";
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each(["GLOBAL", "CA", "GB"] as const)("preserves explicit %s Home even on the fixed app URL", async region => {
    setExplicitRegionOverride(region); browser.location.search = "?view=app";
    expect(getJourneyHomeHref()).toBe("/"); start(); await flush();
    expect(getJourneyHomeHref()).toBe("/"); expect(request).not.toHaveBeenCalled();
    expect(getExplicitRegionOverride()).toBe(region);
  });

  it("manual global URL wins over US and is remembered independently when storage works", async () => {
    setExplicitRegionOverride("US"); browser.location.search = "?view=global"; start(); await flush();
    expect(getExplicitRegionOverride()).toBe("GLOBAL"); expect(getJourneyHomeHref()).toBe("/");
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("the manual global URL works with blocked storage and after a document reset", async () => {
    Object.defineProperty(browser, "sessionStorage", { get() { throw new Error("blocked"); } });
    browser.location.search = "?view=global"; start(); await flush();
    expect(getJourneyHomeHref()).toBe("/"); expect(getExplicitRegionOverride()).toBe("GLOBAL");
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("ignores unknown views but strips view when constructing the US URL", async () => {
    browser.location.search = "?view=elsewhere&utm_source=x"; start(); await flush();
    expect(browser.location.replace).toHaveBeenCalledWith("/us/?utm_source=x");
  });

  it("preserves attribution/hash but never interprets user-controlled redirect destinations", () => {
    expect(getUsLandingHref("?next=https%3A%2F%2Fevil.invalid&view=app&tag=a&tag=b", "#//evil.invalid")).toBe("/us/?next=https%3A%2F%2Fevil.invalid&tag=a&tag=b#//evil.invalid");
    expect(getUsLandingHref("//evil.invalid", "https://evil.invalid")).toBe("/us/");
    expect(getUsLandingHref("?utm=x%0d%0aLocation:evil", "#bad\nvalue")).toBe("/us/");
  });
});

describe("late results and cleanup", () => {
  it("rechecks root before the deferred transport starts, not just after response", async () => {
    start(); browser.location.pathname = "/us/compare-dental-costs/"; await flush();
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("does not start transport if a manual region choice wins in the same task", async () => {
    start(); setExplicitRegionOverride("GLOBAL"); await flush();
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each(["GLOBAL", "CA", "GB", "US"] as const)("cannot undo a manual %s choice during lookup", async region => {
    const resolve = pending(); start(); await flush();
    setExplicitRegionOverride(region); resolve(response({ region: "US" })); await flush();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it.each(["path", "query", "hash"])("rechecks the %s before consuming a response", async change => {
    const resolve = pending(); start(); await flush();
    if (change === "path") browser.location.pathname = "/us/compare-dental-costs/";
    if (change === "query") browser.location.search = "?view=app";
    if (change === "hash") browser.location.hash = "#user-navigation";
    resolve(response({ region: "US" })); await flush(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("rechecks even a preference change made directly in storage", async () => {
    const resolve = pending(); start(); await flush();
    values.set("dentasmart:region-override", "CA"); resolve(response({ region: "US" })); await flush();
    expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("cleanup aborts unmount/route change work, including an away-and-Back journey", async () => {
    const resolve = pending(); start(); await flush();
    cleanups.pop()!(); expect(request.mock.calls[0][1].signal.aborted).toBe(true);
    browser.location.pathname = "/features/"; browser.location.pathname = "/";
    resolve(response({ region: "US" })); await flush(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("does not loop or request again at the replacement destination", async () => {
    browser.location.replace.mockImplementation(() => { browser.location.pathname = "/us/"; });
    start(); await flush(); start(); await flush();
    expect(request).toHaveBeenCalledOnce(); expect(browser.location.replace).toHaveBeenCalledOnce();
  });
});

describe("SSR/crawler and source boundaries", () => {
  it("SSR renders no output and never invokes a lookup", () => {
    vi.stubGlobal("window", undefined);
    expect(renderToStaticMarkup(React.createElement(RegionLandingGate))).toBe("");
    cleanups.push(startRegionLandingGate(undefined, request as typeof fetch));
    expect(request).not.toHaveBeenCalled();
  });

  it.each(["Googlebot", "bingbot", "DuckDuckBot", "Google-InspectionTool", "facebookexternalhit/1.1", "Twitterbot", "Slackbot", "LinkedInBot", "HeadlessChrome", "Prerender"])("leaves recognized crawler/preview %s on global without network", async userAgent => {
    browser.navigator.userAgent = userAgent; setExplicitRegionOverride("US"); start(); await flush();
    expect(request).not.toHaveBeenCalled(); expect(browser.location.replace).not.toHaveBeenCalled();
  });

  it("does not infer region from locale/timezone and keeps literal global root ownership", () => {
    const gate = readFileSync(new URL("../client/src/components/RegionLandingGate.tsx", import.meta.url), "utf8");
    expect(gate).not.toMatch(/localStorage|document\.cookie|analytics|geolocation|Intl\.|timeZone|navigator\.language/);
    const app = readFileSync(new URL("../client/src/App.tsx", import.meta.url), "utf8");
    expect(app).toContain('<Route path="/" component={Home} />');
    expect(app).toContain("<RegionLandingGate />");
  });

  it("pure decision treats US as the sole automatic allowlisted region", () => {
    const initial = { pathname: "/", search: "", override: null, journey: false };
    expect(getRegionLandingDecision(initial)).toBe("lookup");
    expect(getRegionLandingDecision({ ...initial, region: "US" })).toBe("us");
    expect(getRegionLandingDecision({ ...initial, region: "us" })).toBe("global");
    expect(getRegionLandingDecision({ ...initial, region: null })).toBe("global");
    expect(getRegionLandingDecision({ ...initial, override: "CA", region: "US" })).toBe("global");
    expect(getRegionLandingDecision({ ...initial, search: "?view=app", override: "US", region: "US" })).toBe("global");
  });
});
