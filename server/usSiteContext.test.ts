import * as React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ path: "/features/" }));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useId: () => "test-region",
}));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => [route.path, vi.fn()] }));
vi.mock("@/lib/analytics", () => ({
  trackConversionEvent: vi.fn(),
  trackAppDownload: vi.fn(),
  getAppStoreUrl: () => "https://dentasmart.ai/download/",
  openConsentPreferences: vi.fn(),
}));

import { clearUsJourney, getExplicitRegionOverride, getJourneyHomeHref, rememberUsJourney, setExplicitRegionOverride, US_GLOBAL_APP_HREF } from "../client/src/lib/usSiteContext";
import { RegionSelector } from "../client/src/components/us/RegionSelector";
import Navigation from "../client/src/components/Navigation";
import Footer from "../client/src/components/Footer";

const source = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const storageKey = "dentasmart:us-journey";
const regionKey = "dentasmart:region-override";
let values: Map<string, string>;
let storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
let browser: { sessionStorage: typeof storage; location: { pathname: string; search?: string; assign: ReturnType<typeof vi.fn> } };

beforeEach(() => {
  values = new Map();
  storage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
    removeItem: vi.fn((key: string) => { values.delete(key); }),
  };
  browser = { sessionStorage: storage, location: { pathname: "/features/", assign: vi.fn() } };
  route.path = "/features/";
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", browser);
});
afterEach(() => vi.unstubAllGlobals());

function selector() {
  const tree = RegionSelector({});
  const children = React.Children.toArray(tree.props.children) as React.ReactElement<any>[];
  return children.find((node) => node.type === "select")!;
}
function chooseRegion(value: string) {
  selector().props.onChange({ target: { value } });
}
function shell(Component: React.ComponentType) {
  return renderToStaticMarkup(React.createElement(Component));
}

describe("session-only U.S. return journey", () => {
  it("defaults to global without writing a marker", () => {
    expect(getJourneyHomeHref()).toBe("/");
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("remembers only a fixed marker and keeps global exploration within the U.S. journey", () => {
    rememberUsJourney();
    expect(storage.setItem).toHaveBeenCalledWith(storageKey, "1");
    expect([...values]).toEqual([[storageKey, "1"]]);
    for (const path of ["/features/", "/how-it-works/", "/pricing/", "/", "/oral-health-hub/"]) {
      browser.location.pathname = path;
      expect(getJourneyHomeHref()).toBe("/us/");
    }
  });

  it("clears only the journey marker, preserving unrelated session state", () => {
    values.set("unrelated", "keep");
    rememberUsJourney();
    clearUsJourney();
    expect(getJourneyHomeHref()).toBe("/");
    expect([...values]).toEqual([["unrelated", "keep"]]);
  });

  it("does not infer the journey from a U.S. path, geo, locale or malformed storage", () => {
    browser.location.pathname = "/us/";
    expect(getJourneyHomeHref()).toBe("/");
    for (const value of ["US", "true", "/us/", "0", "https://example.com/"]) {
      values.set(storageKey, value);
      expect(getJourneyHomeHref()).toBe("/");
    }
  });

  it("does not persist into a new empty tab session", () => {
    rememberUsJourney();
    browser.sessionStorage = { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() };
    expect(getJourneyHomeHref()).toBe("/");
  });

  it("is safe without window during SSR", () => {
    vi.stubGlobal("window", undefined);
    expect(() => rememberUsJourney()).not.toThrow();
    expect(() => clearUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/");
  });

  it("handles blocked access to sessionStorage", () => {
    Object.defineProperty(browser, "sessionStorage", { get() { throw new Error("SecurityError"); } });
    expect(() => rememberUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(() => clearUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/");
  });

  it("handles failing storage methods and absent storage", () => {
    const fail = () => { throw new Error("Storage unavailable"); };
    browser.sessionStorage = { getItem: fail, setItem: fail, removeItem: fail };
    expect(() => rememberUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(() => clearUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/");
    browser.sessionStorage = undefined as any;
    expect(() => rememberUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(() => clearUsJourney()).not.toThrow();
    expect(getJourneyHomeHref()).toBe("/");
  });

  it("never uses persistent storage, cookies, network calls or analytics", () => {
    const network = vi.fn(() => { throw new Error("No network writes"); });
    vi.stubGlobal("fetch", network);
    Object.defineProperty(browser, "localStorage", { get() { throw new Error("No persistent storage"); } });
    rememberUsJourney();
    expect(getJourneyHomeHref()).toBe("/us/");
    clearUsJourney();
    expect(network).not.toHaveBeenCalled();
    const helper = source("client/src/lib/usSiteContext.ts");
    expect(helper).not.toMatch(/localStorage|document\.cookie|fetch\(|analytics|geolocation/);
  });
});

describe("explicit region selection", () => {
  it("shows the remembered U.S. return site while on a global page", () => {
    rememberUsJourney();
    expect(selector().props.value).toBe("US");
    expect(shell(RegionSelector)).toContain("Exploring the global app. Home returns to the U.S. site.");
  });

  it("lets a U.S. explorer explicitly choose Global and clears before navigation", () => {
    rememberUsJourney();
    browser.location.assign.mockImplementation(() => {
      expect(getJourneyHomeHref()).toBe("/");
      expect(getExplicitRegionOverride()).toBe("GLOBAL");
    });
    chooseRegion("GLOBAL");
    expect(browser.location.assign).toHaveBeenCalledWith("/");
    expect(selector().props.value).toBe("GLOBAL");
  });

  it("remembers a deliberate United States choice before navigating", () => {
    browser.location.assign.mockImplementation(() => {
      expect(getJourneyHomeHref()).toBe("/us/");
      expect(getExplicitRegionOverride()).toBe("US");
    });
    chooseRegion("US");
    expect(browser.location.assign).toHaveBeenCalledWith("/us/");
  });

  it.each(["CA", "GB"])("retains the existing global destination for %s and ends the U.S. journey", (region) => {
    rememberUsJourney();
    chooseRegion(region);
    expect(getJourneyHomeHref()).toBe("/");
    expect(getExplicitRegionOverride()).toBe(region);
    expect(selector().props.value).toBe(region);
    expect(browser.location.assign).toHaveBeenCalledWith("/");
  });

  it("still navigates when storage is blocked", () => {
    Object.defineProperty(browser, "sessionStorage", { get() { throw new Error("SecurityError"); } });
    chooseRegion("GLOBAL");
    expect(browser.location.assign).toHaveBeenCalledWith("/?view=global");
    expect(getExplicitRegionOverride()).toBe("GLOBAL");
    chooseRegion("US");
    expect(browser.location.assign).toHaveBeenCalledWith("/us/");
    expect(getJourneyHomeHref()).toBe("/us/");
  });

  it("uses the U.S. path for region display even before the parent records the visit", () => {
    browser.location.pathname = "/us/benefit-plan/";
    expect(selector().props.value).toBe("US");
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each(["us", "global", "", "TRUE", "FR", "/us/", "https://example.com/", "null"])("rejects malformed explicit value %j", value => {
    values.set(regionKey, value);
    expect(getExplicitRegionOverride()).toBeNull();
    expect(setExplicitRegionOverride(value as any)).toBe(false);
  });

  it("does not reset a non-US choice merely because a U.S. deep page records its journey", () => {
    chooseRegion("CA"); rememberUsJourney();
    expect(getExplicitRegionOverride()).toBe("CA");
    expect(getJourneyHomeHref()).toBe("/");
  });

  it("handles write-only storage failures without letting an older US value override Global", () => {
    chooseRegion("US");
    browser.sessionStorage.setItem = () => { throw new Error("quota"); };
    chooseRegion("GLOBAL");
    expect(getExplicitRegionOverride()).toBe("GLOBAL");
    expect(getJourneyHomeHref()).toBe("/");
    expect(browser.location.assign).toHaveBeenLastCalledWith("/?view=global");
  });

  it("rejects forged region selector values instead of navigating to them", () => {
    chooseRegion("https://example.com/");
    expect(browser.location.assign).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each([false, true])("shows US Home/logo immediately on fresh app URL and lets Global win (storage blocked: %s)", blocked => {
    browser.location.pathname = "/"; browser.location.search = "?view=app"; route.path = "/";
    if (blocked) Object.defineProperty(browser, "sessionStorage", { get() { throw new Error("blocked"); } });
    expect(getJourneyHomeHref()).toBe("/us/");
    expect(selector().props.value).toBe("US");
    expect(shell(Navigation)).toMatch(/href="\/us\/"[^>]*>Home</);
    expect(shell(Footer)).toContain('href="/us/" aria-label="DentaSmart United States home"');
    chooseRegion("GLOBAL");
    expect(getJourneyHomeHref()).toBe("/");
    expect(selector().props.value).toBe("GLOBAL");
    expect(browser.location.assign).toHaveBeenCalledWith(blocked ? "/?view=global" : "/");
    expect(shell(Navigation)).toMatch(/href="\/"[^>]*>Home</);
    expect(shell(Footer)).toContain('href="/" aria-label="DentaSmart home"');
  });

  it("displays a manual global URL synchronously even when an old US override exists", () => {
    setExplicitRegionOverride("US"); browser.location.pathname = "/"; browser.location.search = "?view=global";
    expect(selector().props.value).toBe("GLOBAL"); expect(getJourneyHomeHref()).toBe("/");
  });
});

describe("global shell links", () => {
  it("routes global Home, logos and root breadcrumbs to the U.S. home for marked visitors", () => {
    rememberUsJourney();
    route.path = "/dental-costs/root-canal-cost/";
    browser.location.pathname = route.path;
    const nav = shell(Navigation);
    const footer = shell(Footer);
    expect(nav).toMatch(/href="\/us\/"[^>]*class="[^"]*group z-50/);
    expect(nav).toMatch(/href="\/us\/"[^>]*>Home</);
    expect(nav).not.toContain('href="/"');
    expect(footer).toContain('href="/us/" aria-label="DentaSmart United States home"');
    expect(footer).toContain("Back to U.S. site");
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("preserves global app, pricing, legal, download and consent destinations", () => {
    rememberUsJourney();
    const nav = shell(Navigation);
    const footer = shell(Footer);
    for (const path of ["/features/", "/how-it-works/", "/pricing/"]) {
      expect(nav).toContain(`href="${path}"`);
      expect(footer).toContain(`href="${path}"`);
    }
    for (const path of ["/privacy-policy/", "/terms-of-service/", "/sms-consent/", "/account-deletion/"]) {
      expect(footer).toContain(`href="${path}"`);
    }
    expect(footer).toContain("Tracking preferences");
    expect(footer).toContain('href="https://dentasmart.ai/download/"');
    expect(footer).toContain('href="/us/compare-dental-costs/"');
    expect(footer).toContain("Dental cost calculator");
    expect(footer).toContain("Explore Personal AI Dentist");
    expect(getJourneyHomeHref()).toBe("/us/");
  });

  it("returns Home and logos to global after explicitly choosing Global", () => {
    rememberUsJourney();
    chooseRegion("GLOBAL");
    expect(shell(Navigation)).toMatch(/href="\/"[^>]*>Home</);
    const footer = shell(Footer);
    expect(footer).toContain('href="/" aria-label="DentaSmart home"');
    expect(footer).not.toContain("Back to U.S. site");
  });

  it("renders safely on the server without browser storage", () => {
    vi.stubGlobal("window", undefined);
    expect(shell(Navigation)).toMatch(/href="\/"[^>]*>Home</);
    expect(shell(Footer)).toContain('aria-label="DentaSmart home"');
    expect(shell(RegionSelector)).toContain('value="GLOBAL" selected=""');
  });

  it("uses a fixed native app-exploration URL in every U.S. root exploration surface", () => {
    expect(US_GLOBAL_APP_HREF).toBe("/?view=app");
    for (const file of ["client/src/components/us/UsNavigation.tsx", "client/src/components/us/UsFooter.tsx", "client/src/pages/us/UsExperience.tsx"]) {
      const component = source(file);
      expect(component).toContain("US_GLOBAL_APP_HREF");
      expect(component).not.toMatch(/href=["']\/["']/);
    }
    const experience = source("client/src/pages/us/UsExperience.tsx");
    expect(experience).toContain("Explore Personal AI Dentist");
    expect(experience).not.toMatch(/Start with the app|See app-only details/);
    expect(source("client/src/components/us/UsFooter.tsx")).toContain('<Link href={US_GLOBAL_APP_HREF}>Personal AI Dentist</Link>');
  });
});

describe("homepage score screenshot delivery", () => {
  it("uses the unchanged verified permanent asset in both picture candidates, not a preview-relative path", () => {
    const home = source("client/src/pages/Home.tsx");
    const permanent = "https://dentasmart.ai/manus-storage/dentasmart-app-oral-health-score_ef84a3c3.webp";
    expect(home).toContain(`srcSet="${permanent}"`);
    expect(home).toContain(`src="${permanent}"`);
    expect(home).not.toContain('srcSet="/manus-storage/dentasmart-app-oral-health-score_ef84a3c3.webp"');
    expect(home).not.toContain('src="/manus-storage/dentasmart-app-oral-health-score_ef84a3c3.webp"');
    expect(home).toContain('loading="eager" fetchPriority="high" width="1080" height="2337"');
    expect(home).toContain('alt="DentaSmart Oral Health Score screen with a score summary and report details"');
  });
});
