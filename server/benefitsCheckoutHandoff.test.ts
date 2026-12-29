import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBenefitsCheckoutHandoff, type TrustedBenefitsHandoffPermission } from "../client/src/lib/benefitsCheckoutHandoff";
import { CONSENT_CHANGED_EVENT, CONSENT_STORAGE_KEY, setConsentPreferences } from "../client/src/lib/consent";
import { ANALYTICS_CONSENT_VERSION } from "../shared/analyticsContract";
import { CHECKOUT_LINKS } from "../shared/checkoutLinks";

const START = Date.parse("2026-12-28T16:00:00.000Z");
const DAY = 86400000;
const iso = (ms: number) => new Date(ms).toISOString();
const destination = CHECKOUT_LINKS.benefits_individual_monthly;
const synthetic = "synthetic_click_reference_123";
function storage() {
  const entries = new Map<string, string>();
  return { getItem: vi.fn((key: string) => entries.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { entries.set(key, value); }),
    removeItem: vi.fn((key: string) => { entries.delete(key); }) };
}
const disposals: Array<() => void> = [];
function fixture(search = `?fbclid=${synthetic}`, trusted = true) {
  const view = Object.assign(new EventTarget(), {
    location: new URL(`https://dentasmart.ai/us/pricing/${search}`),
    document: new EventTarget(),
    navigator: {} as Record<string, unknown>,
    localStorage: storage(), sessionStorage: storage(),
    performance: { now: () => performance.now(), getEntriesByType: vi.fn(() => [{ type: "navigate" }]) },
    setTimeout: (callback: () => void, delay: number) => globalThis.setTimeout(callback, delay),
    clearTimeout: (id: number) => globalThis.clearTimeout(id),
  });
  vi.stubGlobal("window", view);
  let consent: Record<string, unknown> = { version: ANALYTICS_CONSENT_VERSION, analytics: false, marketing: true,
    decided_at: iso(START - 1000), updated_at: iso(START - 1000) };
  let permission: TrustedBenefitsHandoffPermission | undefined = trusted ? {
    regionalAdvertisingAllowed: true, privacyOptOut: false,
    consentUpdatedAt: iso(START - 1000), consentValidUntil: iso(START + 2 * DAY),
  } : undefined;
  view.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  view.localStorage.setItem.mockClear();
  const readPermission = vi.fn(() => permission);
  const controller = createBenefitsCheckoutHandoff(view as unknown as Window, readPermission);
  disposals.push(controller.dispose);
  function link(url = destination) {
    const anchor = { href: url } as HTMLAnchorElement;
    controller.bind(anchor, url); return anchor;
  }
  return { view, controller, readPermission, link,
    setConsent(change: Record<string, unknown>) { consent = { ...consent, ...change }; view.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent)); },
    setPermission(change?: Record<string, unknown>) { permission = change === undefined ? undefined : { ...permission, ...change } as TrustedBenefitsHandoffPermission; },
  };
}
function clean(link: HTMLAnchorElement, expected = destination) { expect(link.href).toBe(expected); }
function decorated(link: HTMLAnchorElement, original = destination) {
  const url = new URL(link.href);
  expect(url.origin + url.pathname).toBe("https://subscription.dentasmart.ai/checkout");
  expect([...url.searchParams]).toEqual([["plan", new URL(original).searchParams.get("plan")], ["fbclid", synthetic]]);
  expect(url.hash).toBe("");
}
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "performance"] }); vi.setSystemTime(START); });
afterEach(() => { for (const dispose of disposals.splice(0)) dispose(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Benefits handoff: unavailable production policy and local trusted fixtures", () => {
  it("production default never even reads query or consent, nor writes persistent storage", () => {
    const h = fixture();
    const query = vi.spyOn(h.view.location, "search", "get");
    const controller = createBenefitsCheckoutHandoff(h.view as unknown as Window);
    disposals.push(controller.dispose);
    const anchor = { href: destination } as HTMLAnchorElement;
    controller.bind(anchor, destination);
    controller.refresh();
    clean(anchor);
    expect(query).not.toHaveBeenCalled();
    expect(h.view.localStorage.getItem).not.toHaveBeenCalled();
    expect(h.view.localStorage.setItem).not.toHaveBeenCalled();
    expect(h.view.sessionStorage.setItem).not.toHaveBeenCalled();
  });
  it.each(Object.entries(CHECKOUT_LINKS))("preserves exact original selection for %s", (key, original) => {
    const h = fixture(`?fbclid=${synthetic}&gclid=synthetic_other&email=synthetic_other#synthetic_other`);
    const anchor = h.link(original);
    if (key.startsWith("benefits_")) decorated(anchor, original); else clean(anchor, original);
    expect(h.view.localStorage.setItem).not.toHaveBeenCalled();
    expect(h.view.sessionStorage.setItem).not.toHaveBeenCalled();
  });
  it.each([
    "https://subscription.dentasmart.ai/login",
    "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_monthly&extra=synthetic",
    "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_monthly#fragment",
    "https://subscription.dentasmart.ai:443/checkout?plan=benefits_individual_monthly",
    "http://subscription.dentasmart.ai/checkout?plan=benefits_individual_monthly",
    "https://subscription.dentasmart.ai.evil.invalid/checkout?plan=benefits_individual_monthly",
    "/checkout?plan=benefits_individual_monthly", "https://dentasmart.ai/pricing/", "https://outside.invalid/",
  ])("leaves non-allowlisted destination unchanged (case %#)", original => {
    const h = fixture(); clean(h.link(original), original);
    expect(h.readPermission).not.toHaveBeenCalled();
  });
  it.each(["", "?fbclid=", "?fbclid=a&fbclid=b", "?fbclid=a&FBCLID=b", "?FBCLID=a", "?fbclid=a.b", "?fbclid=a+b", "?fbclid=%00", "?fbclid=%ZZ", "?fbclid=" + "x".repeat(513)])("rejects missing, malformed or ambiguous incoming reference (case %#)", search => {
    const h = fixture(search); clean(h.link());
  });
  it.each([
    { marketing: false }, { marketing: "true" }, { version: 999 },
    { decided_at: null }, { updated_at: null }, { decided_at: "invalid" }, { updated_at: "invalid" },
    { decided_at: iso(START + 1) }, { updated_at: iso(START + 1) },
    { decided_at: "2026-02-30T16:00:00.000Z" },
    { decided_at: iso(START - 500), updated_at: iso(START - 1000) },
  ])("requires current explicit Marketing choice and ordered valid nonfuture timestamps (case %#)", change => {
    const h = fixture(); h.setConsent(change); clean(h.link());
  });
  it.each([
    undefined, { regionalAdvertisingAllowed: false }, { regionalAdvertisingAllowed: "true" },
    { privacyOptOut: true }, { privacyOptOut: undefined },
    { consentUpdatedAt: iso(START - 2000) }, { consentUpdatedAt: undefined },
    { consentValidUntil: undefined }, { consentValidUntil: "invalid" },
    { consentValidUntil: iso(START) }, { consentValidUntil: iso(START - 1) },
  ])("requires explicit trusted regional, opt-out and bound validity decision (case %#)", change => {
    const h = fixture(); h.setPermission(change); clean(h.link());
  });
  it.each([{ globalPrivacyControl: true }, { doNotTrack: "1" }, { doNotTrack: "yes" }, { msDoNotTrack: "1" }])("honors privacy overrides (case %#)", override => {
    const h = fixture(); Object.assign(h.view.navigator, override); clean(h.link());
  });
  it("honors legacy window DNT", () => {
    const h = fixture(); Object.assign(h.view, { doNotTrack: "1" }); clean(h.link());
  });
  it.each(["/us/", "/us/resources/", "/us/treatment-plan-review/", "/us/compare-dental-costs/", "/pricing/", "/email/unsubscribe/synthetic/"])("does not capture on restricted/unapproved path %s", path => {
    const h = fixture(); h.view.location.pathname = path; clean(h.link()); expect(h.readPermission).not.toHaveBeenCalled();
  });
  it.each(["reload", "back_forward", "unknown"])("never treats %s as fresh incoming navigation", type => {
    const h = fixture(); h.view.performance.getEntriesByType.mockReturnValue([{ type }]); clean(h.link());
  });
  it("does not invent freshness when Navigation Timing is unavailable", () => {
    const h = fixture(); h.view.performance.getEntriesByType.mockReturnValue([]); clean(h.link());
  });
  it("withdrawal via real consent writer clears immediately, and regrant cannot recapture stale URL", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    setConsentPreferences({ analytics: false, marketing: false }); clean(anchor);
    setConsentPreferences({ analytics: false, marketing: true }); h.setPermission({consentUpdatedAt: iso(START)});
    h.controller.refresh(); clean(anchor);
  });
  it("ignores forged event detail and re-reads persisted consent", () => {
    const h = fixture(); const anchor = h.link();
    h.setConsent({ marketing: false });
    h.view.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: { marketing: true } })); clean(anchor);
  });
  it.each(["storage", "focus", "pageshow", "popstate", "click", "auxclick", "contextmenu", "keydown"])("rechecks permission at %s and restores the exact clean link", event => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    h.setPermission({privacyOptOut: true});
    const e = new Event(event); Object.defineProperty(e, "key", { value: event === "storage" ? CONSENT_STORAGE_KEY : "Enter" }); h.view.dispatchEvent(e);
    clean(anchor);
  });
  it("visibility change applies privacy withdrawal", () => {
    const h = fixture(); const anchor = h.link(); h.view.navigator.globalPrivacyControl = true;
    h.view.document.dispatchEvent(new Event("visibilitychange")); clean(anchor);
  });
  it("24-hour deadline is immutable across repeated binds, history and delayed navigation", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    vi.advanceTimersByTime(DAY - 1); h.controller.bind(anchor, destination); decorated(anchor);
    vi.advanceTimersByTime(1); clean(anchor);
    h.controller.bind(anchor, destination); clean(anchor);
  });
  it("earlier consent expiry wins and cannot be extended by a later decision", () => {
    const h = fixture(); h.setPermission({ consentValidUntil: iso(START + 1000) });
    const anchor = h.link(); decorated(anchor); h.setPermission({consentValidUntil: iso(START + DAY)});
    vi.advanceTimersByTime(1000); clean(anchor); h.controller.refresh(); clean(anchor);
  });
  it("shortening the trusted decision shortens the retention timer", () => {
    const h = fixture(); const anchor = h.link();
    h.setPermission({consentValidUntil: iso(START + 1000)}); h.controller.refresh();
    vi.advanceTimersByTime(1000); clean(anchor);
  });
  it("navigation recheck defeats a delayed expiry timer", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    vi.setSystemTime(START + DAY); h.view.dispatchEvent(new Event("auxclick")); clean(anchor);
  });
  it("clock rollback clears the captured reference", () => {
    const h = fixture(); const anchor = h.link(); vi.setSystemTime(START - 1); h.controller.refresh(); clean(anchor);
  });
  it("consent revision changes clear rather than refreshing retention", () => {
    const h = fixture(); const anchor = h.link();
    h.setConsent({updated_at: iso(START)}); h.setPermission({consentUpdatedAt: iso(START)});
    h.controller.refresh(); clean(anchor);
  });
  it("unavailable/throwing policy and unreadable consent fail closed", () => {
    const h = fixture(); const anchor = h.link();
    h.readPermission.mockImplementation(() => { throw new Error("synthetic unavailable"); });
    h.controller.refresh(); clean(anchor);
    const h2 = fixture(); h2.view.localStorage.getItem.mockImplementation(() => { throw new Error("synthetic storage unavailable"); }); clean(h2.link());
  });
  it("disposal clears links/timers and same-document remount cannot recapture", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor); h.controller.dispose(); clean(anchor);
    const next = createBenefitsCheckoutHandoff(h.view as unknown as Window, h.readPermission); disposals.push(next.dispose);
    next.bind(anchor, destination); clean(anchor); expect(vi.getTimerCount()).toBe(0);
  });
  it("selection rebinding removes old decoration from login and non-Benefits links", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    h.controller.bind(anchor, "https://subscription.dentasmart.ai/login");
    clean(anchor, "https://subscription.dentasmart.ai/login");
    h.controller.bind(anchor, CHECKOUT_LINKS.second_review); clean(anchor, CHECKOUT_LINKS.second_review);
  });
  it("no adapter and fake query/region policy fields never authorize capture", () => {
    const h = fixture("?fbclid=synthetic_reference&region=US&advertising=true&consentValidUntil=2099", false);
    Object.assign(h.view, { trustedRegionalPermission: true }); clean(h.link());
  });
  it("expiry timer destroys capture after an unobserved wall-clock rollback", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    vi.setSystemTime(START - 23 * 3600000);
    vi.advanceTimersByTime(DAY);
    clean(anchor); expect(vi.getTimerCount()).toBe(0);
  });
  it("refresh cannot extend retention after elapsed monotonic deadline", () => {
    const h = fixture(); const anchor = h.link();
    vi.advanceTimersByTime(DAY - 1);
    vi.setSystemTime(START + 3600000);
    h.controller.bind(anchor, destination); decorated(anchor);
    vi.advanceTimersByTime(1); clean(anchor);
  });
  it.each(["pagehide", "contextmenu", "dragstart"])("%s forces original URLs and cannot revive the capture", event => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    const e = new Event(event); Object.defineProperty(e, "persisted", {value:true});
    h.view.dispatchEvent(e); clean(anchor);
    h.view.dispatchEvent(new Event("pageshow")); clean(anchor);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("document freeze clears capture", () => {
    const h = fixture(); const anchor = h.link();
    h.view.document.dispatchEvent(new Event("freeze")); clean(anchor);
  });
  it("an unrelated storage update does not discard valid capture", () => {
    const h = fixture(); const anchor = h.link();
    const e = new Event("storage"); Object.defineProperty(e, "key", {value:"unrelated-setting"});
    h.view.dispatchEvent(e); decorated(anchor);
  });
  it("a sessionStorage change is not a consent withdrawal", () => {
    const h = fixture(); const anchor = h.link();
    const e = new Event("storage"); Object.defineProperties(e, {key:{value:CONSENT_STORAGE_KEY},storageArea:{value:h.view.sessionStorage}});
    h.view.dispatchEvent(e); decorated(anchor);
  });
  it("late consent never refreshes the original document age", () => {
    const h = fixture(undefined, false); const anchor = h.link(); clean(anchor);
    vi.advanceTimersByTime(DAY);
    h.setPermission({regionalAdvertisingAllowed:true,privacyOptOut:false,consentUpdatedAt:iso(START-1000),consentValidUntil:iso(START+2*DAY)});
    h.controller.refresh(); clean(anchor);
  });
  it("cancels native link drag and erases a prepopulated transfer payload", () => {
    const h = fixture(); const anchor = h.link(); decorated(anchor);
    const payload = new Map([["text/uri-list", anchor.href], ["text/plain", anchor.href]]);
    const event = new Event("dragstart", {cancelable:true});
    Object.defineProperties(event, {
      composedPath:{value:()=>[anchor,h.view]},
      dataTransfer:{value:{clearData:()=>payload.clear()}},
    });
    h.view.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true); expect(payload.size).toBe(0); clean(anchor);
  });
});
