import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installCalculatorOptIn } from "../client/src/pages/us/calculatorOptIn";
import { CALCULATOR_CHECKLIST, CALCULATOR_CONSENT, CALCULATOR_STATES } from "../shared/calculatorOptIn";
import pages from "../shared/usRedesignPages.json";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = pages["/us/compare-dental-costs"].html;
const fragment = html.slice(html.indexOf('      <section class="ds-calculator-opt-in"'), html.indexOf("      <div data-buy>"));
const helper = source("client/src/pages/us/calculatorOptIn.ts");
const adapter = source("client/src/pages/us/UsRedesignExperience.tsx");
const css = source("client/src/pages/us/calculator-opt-in.css");

// Same dependency-free DOM-double convention as usResourceNavigator.test.ts.
// It executes the real installer and parses its actual server-rendered markup.
// Native layout, screen-reader speech and native form fallback need a browser QA.
class ElementDouble extends EventTarget {
  children: ElementDouble[] = [];
  parentElement: ElementDouble | null = null;
  attributes = new Map<string, string>();
  textContent = "";
  value = "";
  checked = false;
  disabled = false;
  hidden = false;
  method = "";
  validity = { valid: true };
  tagName: string;
  constructor(public ownerDocument: DocumentDouble, tag: string) { super(); this.tagName = tag.toUpperCase(); }
  setAttribute(key: string, value: string) { this.attributes.set(key, value); }
  getAttribute(key: string) { return this.attributes.get(key) ?? null; }
  removeAttribute(key: string) { this.attributes.delete(key); }
  matches(selector: string) {
    if (selector.startsWith("[")) return this.attributes.has(selector.slice(1, -1));
    return this.tagName === selector.toUpperCase();
  }
  all(): ElementDouble[] { return this.children.flatMap(child => [child, ...child.all()]); }
  querySelectorAll(selector: string): ElementDouble[] { return this.all().filter(child => child.matches(selector)); }
  querySelector(selector: string): ElementDouble | null { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector: string): ElementDouble | null { return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null; }
  append(...nodes: ElementDouble[]) {
    for (const node of nodes) { node.remove(); node.parentElement = this; this.children.push(node); }
  }
  replaceChildren(...nodes: ElementDouble[]) {
    for (const child of this.children) child.parentElement = null;
    this.children = []; this.append(...nodes);
  }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    this.parentElement = null;
  }
  focus() { this.ownerDocument.activeElement = this; }
  override dispatchEvent(event: Event): boolean {
    const originalTarget = event.target ?? this;
    // Keep original DOM target while bubbling through this minimal EventTarget double.
    Object.defineProperty(event, "target", { value: originalTarget, configurable: true });
    const result = super.dispatchEvent(event);
    if (event.bubbles && !event.cancelBubble) this.parentElement?.dispatchEvent(event);
    return result;
  }
}
class ViewDouble extends EventTarget {
  fetch = vi.fn();
  search = "";
  searchReads = 0;
  location = { get search(): string { return ""; } };
  listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  constructor() {
    super();
    Object.defineProperty(this.location, "search", { get: () => { this.searchReads++; return this.search; } });
  }
  override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions | boolean) {
    super.addEventListener(type, listener, options);
    if (listener) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type)!.add(listener); }
  }
  override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean) {
    super.removeEventListener(type, listener, options);
    if (listener) this.listeners.get(type)?.delete(listener);
  }
}
class DocumentDouble {
  defaultView = new ViewDouble();
  activeElement: ElementDouble | null = null;
  createElement(tag: string) { return new ElementDouble(this, tag); }
}
function parse(doc: DocumentDouble, markup: string) {
  const root = doc.createElement("div");
  const stack = [root];
  const decode = (text: string) => text.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'");
  for (const token of markup.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (token.startsWith("</")) { stack.pop(); continue; }
    if (!token.startsWith("<")) { stack.at(-1)!.textContent += decode(token.trim()); continue; }
    const tag = token.match(/^<([\w-]+)/)?.[1];
    if (!tag) continue;
    const element = doc.createElement(tag);
    const attributeText = token.slice(tag.length + 1, -1);
    for (const match of attributeText.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
      const [, key, raw = ""] = match;
      element.setAttribute(key, decode(raw));
      if (["hidden", "disabled", "checked"].includes(key)) (element as unknown as Record<string, unknown>)[key] = true;
      if (key === "value" || key === "method") (element as unknown as Record<string, unknown>)[key] = decode(raw);
    }
    stack.at(-1)!.append(element);
    if (!["input", "br", "img", "meta", "link"].includes(tag)) stack.push(element);
  }
  return root.children[0];
}
const event = (type: string) => new Event(type, { bubbles: true, cancelable: true });
const tick = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
const success = (extra = {}) => ({ ok: true, redirected: false, type: "basic", json: async () => ({ success: true, confirmationStatus: "pending", message: "Do not expose backend copy", ...extra }) });
function harness() {
  const doc = new DocumentDouble();
  const root = doc.createElement("div");
  const calculator = doc.createElement("div"); calculator.setAttribute("data-annual", "");
  const calculatorState = doc.createElement("select"); calculatorState.setAttribute("data-state", ""); calculatorState.value = "NY";
  const restore = doc.createElement("button"); restore.setAttribute("data-restore", "");
  const results = doc.createElement("div"); results.setAttribute("data-final", ""); results.textContent = "Full result";
  const exports = doc.createElement("button"); exports.setAttribute("data-csv", "");
  const buy = doc.createElement("a"); buy.setAttribute("href", "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_yearly");
  const mount = parse(doc, fragment);
  calculator.append(calculatorState, restore, results, exports, mount, buy); root.append(calculator);
  // Simulate the existing runtime reset that selects the first option for every descendant select.
  restore.addEventListener("click", () => { for (const select of calculator.querySelectorAll("select")) select.value = ""; });
  const field = (name: string) => mount.querySelector(`[data-calculator-opt-in-${name}]`)!;
  const dispose = installCalculatorOptIn(root as unknown as HTMLElement);
  const fill = (state = "CA") => { field("email").value = "checklist@example.invalid"; field("state").value = state; field("consent").checked = true; field("state").dispatchEvent(event("change")); };
  const submit = () => field("form").dispatchEvent(event("submit"));
  const request = () => {
    const [url, options] = doc.defaultView.fetch.mock.calls[0] as [string, RequestInit];
    return { url, options, payload: JSON.parse(String(options.body)) };
  };
  return { doc, root, calculator, calculatorState, restore, results, exports, buy, mount, field, dispose, fill, submit, request };
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("optional calculator opt-in server-rendered placement and accessibility", () => {
  it("follows the full comparison and both export controls and precedes the unchanged plan CTA", () => {
    const order = ["<div data-final>", "<div data-math>", "data-csv>", "data-print>", "data-calculator-opt-in aria", "<div data-buy>", "data-continue"];
    const positions = order.map(marker => html.indexOf(marker));
    expect(positions.every(position => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(html).toContain('href="https://subscription.dentasmart.ai/checkout?plan=benefits_individual_yearly" rel="noreferrer" referrerpolicy="no-referrer" data-continue');
    expect(fragment).toContain("Want to lower your dental bills?");
    expect(fragment).toContain("Get five questions to ask your dentist before agreeing to treatment, plus occasional dental savings tips and DentaSmart Benefits Plan offers.");
    expect(fragment).toContain("Email me the checklist");
    expect(fragment).toContain("results, downloads and enrollment remain available without signing up");
    for (const [path, page] of Object.entries(pages)) if (path !== "/us/compare-dental-costs") expect(page.html).not.toContain("data-calculator-opt-in");
  });
  it("includes all 50 states and DC independently, unselected and without calculator selectors or generic field names", () => {
    const h = harness();
    expect(h.field("state").children.map(option => option.value)).toEqual(["", ...CALCULATOR_STATES.map(([code]) => code)]);
    expect(h.field("state").value).toBe("");
    expect(h.field("consent").checked).toBe(false);
    expect(h.field("consent-copy").textContent).toBe(CALCULATOR_CONSENT);
    expect(fragment).not.toMatch(/\bdata-(?:state|error|status|buy|continue|restore|annual)(?:[\s=>])/);
    expect(fragment).not.toMatch(/name="(?:email|state|consent|website)"/);
    h.dispose();
  });
  it("has accessible independent labels, live feedback, privacy and a non-network native fallback", () => {
    const h = harness();
    for (const name of ["email", "state", "consent"]) {
      const control = h.field(name);
      expect(h.mount.querySelectorAll("label").some(label => label.getAttribute("for") === control.getAttribute("id"))).toBe(true);
      expect(control.getAttribute("aria-describedby")).toContain("calculator-opt-in-error");
    }
    expect(h.field("error").getAttribute("role")).toBe("alert");
    expect(h.field("status").getAttribute("aria-live")).toBe("polite");
    expect(fragment).toContain('href="https://dentasmart.ai/privacy-policy/" referrerpolicy="no-referrer"');
    expect(fragment).toMatch(/<form[^>]+method="dialog"/);
    expect(fragment).not.toMatch(/<form[^>]+action=/);
    expect(fragment).toMatch(/data-calculator-opt-in-submit disabled/);
    expect(h.field("submit").disabled).toBe(false);
    h.dispose(); expect(h.field("submit").disabled).toBe(true);
  });
});

describe("explicit validation before any network or attribution access", () => {
  it("does not read attribution, track, persist or fetch on install, edits, unconsented submit or calculator use", () => {
    const forbidden = vi.fn(() => { throw new Error("Forbidden API"); });
    for (const name of ["localStorage", "sessionStorage", "indexedDB", "history", "dataLayer"]) vi.stubGlobal(name, new Proxy({}, { get: forbidden, set: forbidden }));
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "gtag"]) vi.stubGlobal(name, forbidden);
    const h = harness(); h.fill(); h.field("consent").checked = false;
    h.field("email").dispatchEvent(event("input"));
    h.submit(); h.restore.dispatchEvent(event("click"));
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled();
    expect(h.doc.defaultView.searchReads).toBe(0);
    expect(h.field("error").textContent).toContain("email consent box");
    expect(h.field("consent").getAttribute("aria-invalid")).toBe("true");
    expect(h.doc.activeElement).toBe(h.field("consent"));
    expect(forbidden).not.toHaveBeenCalled(); h.dispose();
  });
  it.each(["", "bad", "name@", "@example.invalid", "a b@example.invalid", "a@example.invalid\nsecret", "a".repeat(255) + "@example.invalid"])("rejects invalid email %j without a request", address => {
    const h = harness(); h.fill(); h.field("email").value = address; h.submit();
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); expect(h.doc.defaultView.searchReads).toBe(0);
    expect(h.field("email").getAttribute("aria-invalid")).toBe("true"); h.dispose();
  });
  it.each(["", "ZZ", "ca", " CA ", "PR", "<script>"])("rejects invalid state %j without a request", state => {
    const h = harness(); h.fill(state); h.submit();
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); expect(h.doc.defaultView.searchReads).toBe(0);
    expect(h.field("state").getAttribute("aria-invalid")).toBe("true"); h.dispose();
  });
  it("respects native email validity and blocks a populated honeypot before query access", () => {
    const h = harness(); h.fill(); h.field("email").validity.valid = false; h.submit();
    h.field("email").validity.valid = true; h.field("website").value = "bot.example.invalid"; h.submit();
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); expect(h.doc.defaultView.searchReads).toBe(0);
    expect(h.field("error").textContent).toContain("Please try again later"); h.dispose();
  });
});

describe("minimal private request and generic pending checklist", () => {
  it("posts only fixed fields and exact allowlisted UTM values, never calculator/health/cost/insurance/IDs/URL/referrer data", async () => {
    const h = harness(); h.fill();
    h.calculatorState.value = "NY";
    h.field("email").value = " checklist@example.invalid ";
    h.doc.defaultView.search = "?utm_source=google&utm_medium=cpc&utm_campaign=dental_cost_comparison&email=private&state=UT&cost=9000&insurance=private&id=secret&gclid=secret&url=https://private.invalid#health";
    h.doc.defaultView.fetch.mockResolvedValue(success());
    expect(h.submit()).toBe(false); await tick();
    const { url, options, payload } = h.request();
    expect(url).toBe("/api/calculator-opt-in");
    expect(payload).toEqual({ email: "checklist@example.invalid", state: "CA", consent: true, attribution: { utm_source: "google", utm_medium: "cpc", utm_campaign: "dental_cost_comparison" }, website: "" });
    expect(options).toMatchObject({ method: "POST", credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", headers: { "Content-Type": "application/json" } });
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(h.doc.defaultView.searchReads).toBe(1);
    expect(String(options.body)).not.toMatch(/private|9000|insurance|health|secret|gclid|referrer|https:/);
    expect(h.calculatorState.value).toBe("NY"); h.dispose();
  });
  it.each([
    ["facebook", "social"], ["facebook", "paid_social"], ["linkedin", "social"],
    ["partner", "newsletter"], ["print", "qr"], ["google", "cpc"],
  ])("accepts only the approved complete attribution triplet %s/%s without influencing calculator data", async (utm_source, utm_medium) => {
    const h = harness(); h.fill("DC"); h.doc.defaultView.search = `?utm_source=${utm_source}&utm_medium=${utm_medium}&utm_campaign=dental_cost_comparison&gclid=private&insurance=secret`;
    h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick();
    expect(h.request().payload.attribution).toEqual({ utm_source, utm_medium, utm_campaign: "dental_cost_comparison" });
    expect(h.request().payload.state).toBe("DC"); expect(h.calculatorState.value).toBe("NY"); h.dispose();
  });
  it.each([
    "", "?gclid=private&email=secret&id=private", "?utm_source=google", "?utm_source=google&utm_medium=cpc",
    "?utm_source=google&utm_medium=social&utm_campaign=dental_cost_comparison",
    "?utm_source=facebook&utm_medium=cpc&utm_campaign=dental_cost_comparison",
    "?utm_source=google&utm_medium=cpc&utm_campaign=other",
    "?utm_source=Google&utm_medium=CPC&utm_campaign=other",
    "?utm_source=patient@example.invalid&utm_medium=9000&utm_campaign=health-details",
    "?utm_source=google%20&utm_medium=email-secret&utm_campaign=dental_cost_comparison-secret",
  ])("drops the entire incomplete or unrecognized triplet rather than normalizing or relaying free text: %s", async search => {
    const h = harness(); h.fill(); h.doc.defaultView.search = search; h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick();
    expect(h.request().payload.attribution).toEqual({}); h.dispose();
  });
  it("renders the same five fixed questions immediately for new and duplicate responses without claiming delivery", async () => {
    const statuses: string[] = [];
    for (const duplicate of [false, true]) {
      const h = harness(); h.fill(); h.doc.defaultView.fetch.mockResolvedValue(success({ existing: duplicate, message: duplicate ? "Already subscribed private address" : "Confirmation email sent" }));
      h.submit(); await tick();
      expect(h.field("questions").children.map(item => item.textContent)).toEqual([...CALCULATOR_CHECKLIST]);
      expect(h.field("checklist").hidden).toBe(false); expect(h.field("form").hidden).toBe(true);
      expect(h.field("email").value).toBe(""); expect(h.field("submit").disabled).toBe(true);
      const text = h.field("status").textContent; statuses.push(text);
      expect(text).toContain("Signup saved."); expect(text).toContain("Nothing has been emailed from this page."); expect(text).toContain("No marketing emails will be sent");
      expect(text).toContain("Open the confirmation form to request your confirmation email.");
      expect(text).not.toContain("not configured");
      expect(text).not.toMatch(/Already subscribed|Confirmation email sent|example.invalid|Zoho/);
      h.submit(); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce(); h.dispose();
    }
    expect(statuses[0]).toBe(statuses[1]);
  });
  it.each(["UT", "VT", "WA"])("preserves exact consent and request state while explaining unavailable offers for %s", async state => {
    const h = harness(); h.fill(state);
    expect(h.field("region").hidden).toBe(false);
    expect(h.field("region").textContent).toContain("offers are unavailable");
    expect(h.field("region").textContent).toContain("checklist and additional information only");
    expect(h.field("consent-copy").textContent).toBe(CALCULATOR_CONSENT);
    h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick();
    expect(h.request().payload.state).toBe(state); expect(h.request().payload.consent).toBe(true);
    expect(h.mount.querySelector("[data-calculator-opt-in-confirmation]")).toBeNull();
    expect(h.field("status").textContent).not.toContain("Open the confirmation form");
    expect(h.field("status").textContent).toContain("not Benefits Plan offers");
    expect(h.field("questions").children).toHaveLength(5); h.dispose();
  });
  it("offers only an explicit no-referrer public confirmation link after eligible saved success, without prefetch, autofill or any extra API call", async () => {
    const h = harness();
    expect(h.mount.querySelector("[data-calculator-opt-in-confirmation]")).toBeNull();
    expect(fragment).not.toContain("zc.vg");
    h.fill(); expect(h.mount.querySelector("[data-calculator-opt-in-confirmation]")).toBeNull();
    h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick();
    const confirmation = h.field("confirmation");
    expect(confirmation.textContent).toBe("Confirm email preferences with Zoho");
    expect(confirmation.getAttribute("href")).toBe("https://zc.vg/WDlLz");
    expect(confirmation.getAttribute("target")).toBe("_blank");
    expect(confirmation.getAttribute("rel")).toBe("noopener noreferrer");
    expect(confirmation.getAttribute("referrerpolicy")).toBe("no-referrer");
    const click = event("click"); confirmation.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce();
    expect(h.mount.querySelectorAll("iframe")).toHaveLength(0); expect(h.mount.querySelectorAll("script")).toHaveLength(0); expect(h.mount.querySelectorAll("link")).toHaveLength(0);
    expect(helper).not.toMatch(/prefetch|preconnect|requestSubmit|\.click\(|save\.zc|subscribe\.zc/);
    h.doc.defaultView.dispatchEvent(new Event("pagehide"));
    expect(h.mount.querySelector("[data-calculator-opt-in-confirmation]")).toBeNull();
    h.dispose();
  });
  it.each([
    { ok: false, json: async () => ({ message: "Address already exists" }) },
    { ...success(), redirected: true },
    { ...success(), type: "opaqueredirect" },
    { ...success(), json: async () => ({ success: true, confirmationStatus: "confirmed", message: "Address exists" }) },
    { ...success(), json: async () => ({ success: false, message: "Address does not exist" }) },
    { ...success(), json: async () => { throw new Error("Malformed JSON private"); } },
  ])("uses the same generic error for malformed, redirected and failed responses", async response => {
    const h = harness(); h.fill(); h.doc.defaultView.fetch.mockResolvedValue(response); h.submit(); await tick();
    expect(h.field("error").textContent).toBe("We couldn’t complete your request. Please try again later. Your comparison and exports are still available.");
    expect(h.field("checklist").hidden).toBe(true); expect(h.field("submit").disabled).toBe(false);
    expect(h.mount.querySelector("[data-calculator-opt-in-confirmation]")).toBeNull();
    expect(h.results.textContent).toBe("Full result"); expect(h.exports.disabled).toBe(false); expect(h.buy.getAttribute("href")).toBe("https://subscription.dentasmart.ai/checkout?plan=benefits_individual_yearly"); h.dispose();
  });
  it("allows retry after network failure without leaking error messages", async () => {
    const h = harness(); h.fill(); h.doc.defaultView.fetch.mockRejectedValueOnce(new Error("Private address exists")); h.submit(); await tick();
    expect(h.field("error").textContent).not.toContain("Private");
    h.doc.defaultView.fetch.mockResolvedValueOnce(success()); h.submit(); await tick();
    expect(h.field("questions").children).toHaveLength(5); expect(h.doc.defaultView.fetch).toHaveBeenCalledTimes(2); h.dispose();
  });
});

describe("independent calculator behavior and memory-only lifecycle", () => {
  it("contains contact edits and clicks without blocking native privacy navigation or touching exports and enrollment", () => {
    const h = harness(); const calculatorEdit = vi.fn(); const calculatorClick = vi.fn();
    h.calculator.addEventListener("input", calculatorEdit); h.calculator.addEventListener("change", calculatorEdit); h.calculator.addEventListener("click", calculatorClick);
    h.fill(); h.field("email").dispatchEvent(event("input"));
    const privacy = h.mount.querySelector("a")!; const click = event("click"); privacy.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false); expect(calculatorEdit).not.toHaveBeenCalled(); expect(calculatorClick).not.toHaveBeenCalled();
    h.exports.dispatchEvent(event("click")); h.buy.dispatchEvent(event("click")); expect(calculatorClick).toHaveBeenCalledTimes(2);
    expect(h.results.textContent).toBe("Full result"); h.dispose();
  });
  it("keeps signup state independent of calculator changes and its reset-all-selects handler", () => {
    const h = harness(); h.fill("TX"); h.calculatorState.value = "WA"; h.calculatorState.dispatchEvent(event("change"));
    expect(h.field("state").value).toBe("TX");
    h.restore.dispatchEvent(event("click"));
    expect(h.field("state").value).toBe("TX"); expect(h.field("email").value).toBe("checklist@example.invalid"); expect(h.field("consent").checked).toBe(true);
    expect(h.calculatorState.value).toBe(""); expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); h.dispose();
  });
  it("permits only one in-flight request, disables only signup controls and aborts during cleanup", async () => {
    const h = harness(); h.fill(); let resolve!: (value: ReturnType<typeof success>) => void;
    h.doc.defaultView.fetch.mockImplementation(() => new Promise(done => { resolve = done; }));
    h.submit(); h.submit(); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce();
    expect(h.field("submit").disabled).toBe(true); expect(h.field("form").getAttribute("aria-busy")).toBe("true");
    expect(h.exports.disabled).toBe(false); expect(h.calculatorState.disabled).toBe(false);
    const signal = h.request().options.signal!; h.dispose(); h.dispose(); expect(signal.aborted).toBe(true);
    resolve(success()); await tick();
    expect(h.field("questions").children).toHaveLength(0); expect(h.field("status").textContent).toBe("");
    expect(h.field("email").value).toBe(""); expect(h.field("state").value).toBe(""); expect(h.field("consent").checked).toBe(false);
    h.submit(); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce();
    for (const listeners of h.doc.defaultView.listeners.values()) expect(listeners.size).toBe(0);
  });
  it.each(["pagehide", "pageshow", "popstate"])("aborts and resets on %s, rejects stale completion, and supports a fresh request", async type => {
    const h = harness(); h.fill(); let resolve!: (value: ReturnType<typeof success>) => void;
    h.doc.defaultView.fetch.mockImplementationOnce(() => new Promise(done => { resolve = done; })); h.submit(); const signal = h.request().options.signal!;
    h.doc.defaultView.dispatchEvent(new Event(type)); expect(signal.aborted).toBe(true);
    expect(h.field("state").value).toBe(""); expect(h.field("consent").checked).toBe(false);
    resolve(success()); await tick(); expect(h.field("questions").children).toHaveLength(0);
    h.fill("DC"); h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick(); expect(h.field("questions").children).toHaveLength(5); h.dispose();
  });
  it("reinstallation disposes old handlers and is a no-op on unrelated pages", async () => {
    const h = harness(); const cleanup = installCalculatorOptIn(h.root as unknown as HTMLElement);
    h.fill(); h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick(); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce(); cleanup();
    const doc = new DocumentDouble(); const root = doc.createElement("div"); const direct = doc.createElement("a"); root.append(direct);
    const dispose = installCalculatorOptIn(root as unknown as HTMLElement); dispose(); expect(root.children).toEqual([direct]); expect(doc.defaultView.listeners.size).toBe(0);
  });
  it("integrates setup and cleanup after the runtime while keeping all existing adapters", () => {
    expect(adapter.indexOf("initializeRedesign(element)")).toBeLessThan(adapter.indexOf("installCalculatorOptIn(element)"));
    for (const text of ['import "./calculator-opt-in.css"', "disposeOptIn()", "installAgeControls(element)", "disposeAges()", "installResourceNavigator(element)", "disposeNavigator()", "dispose()", "<SEO"]) expect(adapter).toContain(text);
    expect(helper).not.toMatch(/\b(?:localStorage|sessionStorage|indexedDB|cookie|history|sendBeacon|console|gtag|dataLayer|trackEvent|FormData)\b/);
    expect(helper).not.toMatch(/\b(?:innerHTML|outerHTML|insertAdjacentHTML|eval)\b/);
    expect(css).toContain("min-height: 44px"); expect(css).toContain("@media (max-width: 600px)"); expect(css).toContain("@media print");
    for (const rule of css.matchAll(/([^{}]+)\{/g)) if (!rule[1].trim().startsWith("@")) expect(rule[1].trim()).toMatch(/^\.ds-us-redesign \.ds-calculator-opt-in/);
  });
});
