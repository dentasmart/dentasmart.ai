import { afterEach, describe, expect, it, vi } from "vitest";
import { installResourceOptIn } from "../client/src/pages/us/resourceOptIn";
import { RESOURCE_CONSENT, RESOURCE_IDS } from "../shared/calculatorOptIn";

// Dependency-free DOM doubles, following calculatorOptInUi.test.ts. These execute
// the real installer; native layout and accessibility still require browser QA.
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
  constructor(public ownerDocument: DocumentDouble, public tagName: string) { super(); }
  setAttribute(key: string, value: string) { this.attributes.set(key, value); }
  getAttribute(key: string) { return this.attributes.get(key) ?? null; }
  matches(selector: string): boolean {
    if (selector === "button[type=submit]") return this.tagName === "button" && this.getAttribute("type") === "submit";
    return selector.startsWith("[") ? this.attributes.has(selector.slice(1, -1)) : this.tagName === selector;
  }
  querySelector(selector: string): ElementDouble | null {
    for (const child of this.children) {
      if (child.matches(selector)) return child;
      const match = child.querySelector(selector);
      if (match) return match;
    }
    return null;
  }
  append(...children: ElementDouble[]) {
    for (const child of children) { child.parentElement = this; this.children.push(child); }
  }
  focus() { this.ownerDocument.activeElement = this; }
  override dispatchEvent(event: Event): boolean {
    Object.defineProperty(event, "target", { value: event.target ?? this, configurable: true });
    const result = super.dispatchEvent(event);
    if (event.bubbles && !event.cancelBubble) this.parentElement?.dispatchEvent(event);
    return result;
  }
}
class ViewDouble extends EventTarget {
  fetch = vi.fn();
  forbidden = vi.fn(() => { throw new Error("Forbidden browser API"); });
  get location(): never { return this.forbidden(); }
  open = this.forbidden;
  XMLHttpRequest = this.forbidden;
  WebSocket = this.forbidden;
  EventSource = this.forbidden;
  listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  setTimeout(callback: () => void, delay: number): number { return globalThis.setTimeout(callback, delay) as unknown as number; }
  clearTimeout(id: number) { globalThis.clearTimeout(id); }
  override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions | boolean) {
    super.addEventListener(type, listener, options);
    if (listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type)!.add(listener);
    }
  }
  override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean) {
    super.removeEventListener(type, listener, options);
    if (listener) this.listeners.get(type)?.delete(listener);
  }
}
class DocumentDouble {
  defaultView = new ViewDouble();
  activeElement: ElementDouble | null = null;
  get referrer(): never { return this.defaultView.forbidden(); }
  createElement(tag: string) { return new ElementDouble(this, tag); }
}
const event = (type: string) => new Event(type, { bubbles: true, cancelable: true });
const tick = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
const success = (result: unknown = { success: true, confirmationStatus: "pending" }) => ({
  ok: true, redirected: false, type: "basic", json: vi.fn(async () => result),
});
const failureMessage = "We could not save your request. Please try again. Your free resources are still available.";
const cleanups: (() => void)[] = [];
function harness() {
  const doc = new DocumentDouble();
  const root = doc.createElement("div");
  const mount = doc.createElement("section"); mount.setAttribute("data-resource-opt-in", "");
  const form = doc.createElement("form");
  const controls = {} as Record<string, ElementDouble>;
  for (const [name, tag] of [
    ["email", "input"], ["state", "select"], ["choice", "select"], ["consent", "input"],
    ["consent-copy", "span"], ["website", "input"], ["status", "p"], ["error", "p"], ["region", "p"],
  ]) {
    const control = doc.createElement(tag); control.setAttribute(`data-resource-${name}`, "");
    controls[name] = control; form.append(control);
  }
  const button = doc.createElement("button"); button.setAttribute("type", "submit"); button.disabled = true;
  form.append(button); mount.append(form);
  const dental = doc.createElement("input"); dental.setAttribute("data-dental-input", "");
  Object.defineProperty(dental, "value", { get: doc.defaultView.forbidden, set: doc.defaultView.forbidden });
  root.append(dental, mount);
  // Poison attribution/health and third-party access; only view.fetch is allowed.
  const forbidden = doc.defaultView.forbidden;
  for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "gtag"]) vi.stubGlobal(name, forbidden);
  for (const name of ["localStorage", "sessionStorage", "indexedDB", "dataLayer", "location"]) {
    vi.stubGlobal(name, new Proxy({}, { get: forbidden, set: forbidden }));
  }
  const createElement = vi.spyOn(doc, "createElement");
  const dispose = installResourceOptIn(root as unknown as HTMLElement); cleanups.push(dispose);
  const field = (name: string) => controls[name];
  const fill = (state = "CA", resource: string = RESOURCE_IDS[0]) => {
    field("email").value = "resource@example.invalid"; field("state").value = state;
    field("choice").value = resource; field("consent").checked = true;
  };
  const submit = () => form.dispatchEvent(event("submit"));
  const request = () => {
    const [url, options] = doc.defaultView.fetch.mock.calls[0] as [string, RequestInit];
    return { url, options, payload: JSON.parse(String(options.body)) };
  };
  const assertPrivate = () => { expect(forbidden).not.toHaveBeenCalled(); expect(createElement).not.toHaveBeenCalled(); };
  const assertFailure = () => {
    expect(field("error").hidden).toBe(false); expect(field("error").textContent).toBe(failureMessage);
    expect(field("status").textContent).toBe(""); expect(form.getAttribute("aria-busy")).toBe("false");
    expect(button.disabled).toBe(false);
    for (const name of ["email", "state", "choice", "consent", "website"]) expect(field(name).disabled).toBe(false);
    assertPrivate();
  };
  return { doc, root, mount, form, button, field, fill, submit, request, dispose, assertPrivate, assertFailure };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
function abortable(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    const abort = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) abort(); else signal.addEventListener("abort", abort, { once: true });
  });
}
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks();
});

describe("resource opt-in validation and private request", () => {
  it("is a no-op without a mount", () => {
    const doc = new DocumentDouble(); const root = doc.createElement("div"); const direct = doc.createElement("a"); root.append(direct);
    const dispose = installResourceOptIn(root as unknown as HTMLElement); dispose(); dispose();
    expect(root.children).toEqual([direct]); expect(doc.defaultView.fetch).not.toHaveBeenCalled();
    expect(doc.defaultView.listeners.size).toBe(0); expect(doc.defaultView.forbidden).not.toHaveBeenCalled();
  });
  it.each(RESOURCE_IDS)("posts only explicit signup fields for %s, with no credentials, referrer, attribution, dental data or Zoho calls", async resource => {
    const h = harness(); h.fill("DC", resource); h.field("email").value = " resource@example.invalid ";
    expect(h.form.method).toBe("dialog"); expect(h.field("consent-copy").textContent).toBe(RESOURCE_CONSENT);
    const outerEdits = vi.fn(); h.root.addEventListener("input", outerEdits); h.root.addEventListener("change", outerEdits);
    h.field("email").dispatchEvent(event("input")); h.field("state").dispatchEvent(event("change"));
    expect(outerEdits).not.toHaveBeenCalled(); expect(h.doc.defaultView.fetch).not.toHaveBeenCalled();
    h.doc.defaultView.fetch.mockResolvedValue(success({ success: true, confirmationStatus: "pending", message: "Confirmation email sent by Zoho", existing: true }));
    expect(h.submit()).toBe(false); await tick();
    const { url, options, payload } = h.request();
    expect(url).toBe("/api/calculator-opt-in");
    expect(payload).toEqual({ email: "resource@example.invalid", state: "DC", resource, consent: true, website: "" });
    expect(options).toMatchObject({ method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store" });
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(h.field("status").textContent).toContain("Request saved.");
    expect(h.field("status").textContent).toContain("No email has been sent.");
    expect(h.field("status").textContent).toContain("marketing remains pending.");
    expect(h.field("status").textContent).not.toMatch(/Zoho|Confirmation email sent|example.invalid/);
    expect(h.field("email").value).toBe(""); expect(h.field("website").value).toBe("");
    expect(h.button.disabled).toBe(true); expect(h.form.getAttribute("aria-busy")).toBe("false");
    h.submit(); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce(); h.assertPrivate();
  });
  it.each(["", "bad", "a b@example.invalid", "a".repeat(255) + "@example.invalid"])("rejects invalid email %j before any request", address => {
    const h = harness(); h.fill(); h.field("email").value = address; h.submit();
    expect(h.field("error").textContent).toBe("Enter a valid email address.");
    expect(h.doc.activeElement).toBe(h.field("email")); expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); h.assertPrivate();
  });
  it.each(["", "ZZ", "ca", " CA ", "PR"])("rejects invalid state %j before any request", state => {
    const h = harness(); h.fill(state); h.submit();
    expect(h.field("error").textContent).toContain("Choose your U.S. state");
    expect(h.doc.activeElement).toBe(h.field("state")); expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); h.assertPrivate();
  });
  it.each(["", "other", "QUOTE-WORKSHEET", " quote-worksheet "])("rejects invalid resource %j before any request", resource => {
    const h = harness(); h.fill("CA", resource); h.submit();
    expect(h.field("error").textContent).toBe("Choose a free resource.");
    expect(h.doc.activeElement).toBe(h.field("choice")); expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); h.assertPrivate();
  });
  it("blocks native-invalid email, unchecked consent and populated honeypot without attribution access", () => {
    const h = harness(); h.fill(); h.field("email").validity.valid = false; h.submit();
    expect(h.field("error").textContent).toBe("Enter a valid email address.");
    h.field("email").validity.valid = true; h.field("consent").checked = false; h.submit();
    expect(h.field("error").textContent).toContain("All resources are available without signup.");
    expect(h.doc.activeElement).toBe(h.field("consent"));
    h.field("consent").checked = true; h.field("website").value = "bot.example.invalid"; h.submit();
    expect(h.field("error").textContent).toBe("We could not save your request. Your free resources are still available.");
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled(); h.assertPrivate();
  });
  it.each(["UT", "VT", "WA"])("explains unavailable offers without excluding resources or changing consent for %s", async state => {
    const h = harness(); h.fill(state); h.field("state").dispatchEvent(event("change"));
    expect(h.field("region").textContent).toContain("offers are unavailable in Utah, Vermont and Washington");
    expect(h.field("region").textContent).toContain("still use all free resources");
    expect(h.field("consent-copy").textContent).toBe(RESOURCE_CONSENT);
    h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick();
    expect(h.request().payload.state).toBe(state); h.assertPrivate();
  });
});

describe("resource opt-in failures and bounded requests", () => {
  it.each([
    ["HTTP failure", { ...success(), ok: false }],
    ["redirect", { ...success(), redirected: true }],
    ["opaque redirect", { ...success(), type: "opaqueredirect" }],
    ["invalid JSON", { ...success(), json: async () => { throw new Error("Private response"); } }],
  ])("uses a generic retryable error for %s", async (_, response) => {
    const h = harness(); h.fill(); h.doc.defaultView.fetch.mockResolvedValue(response); h.submit(); await tick(); h.assertFailure();
    if (!response.ok || response.redirected || response.type === "opaqueredirect") expect(response.json).not.toHaveBeenCalled();
  });
  it.each([null, {}, { success: false, confirmationStatus: "pending" }, { success: "true", confirmationStatus: "pending" }, { success: true }, { success: true, confirmationStatus: "confirmed" }])("rejects invalid success %j", async result => {
    const h = harness(); h.fill(); h.doc.defaultView.fetch.mockResolvedValue(success(result)); h.submit(); await tick(); h.assertFailure();
  });
  it("allows retry after network failure without displaying backend or exception copy", async () => {
    const h = harness(); h.fill(); h.doc.defaultView.fetch.mockRejectedValueOnce(new Error("Private address already exists"));
    h.submit(); await tick(); h.assertFailure();
    h.field("email").dispatchEvent(event("input")); expect(h.field("error").hidden).toBe(true);
    h.doc.defaultView.fetch.mockResolvedValueOnce(success()); h.submit(); await tick();
    expect(h.doc.defaultView.fetch).toHaveBeenCalledTimes(2); expect(h.field("status").textContent).toContain("Request saved."); h.assertPrivate();
  });
  it.each(["fetch", "response body"])("aborts a stalled %s at 8 seconds using an abort-honoring fixture", async phase => {
    vi.useFakeTimers(); const h = harness(); h.fill();
    h.doc.defaultView.fetch.mockImplementation((_url: string, options: RequestInit) => phase === "fetch"
      ? abortable(options.signal as AbortSignal)
      : Promise.resolve({ ...success(), json: () => abortable(options.signal as AbortSignal) }));
    h.submit(); await tick(); const signal = h.request().options.signal!;
    await vi.advanceTimersByTimeAsync(7999); expect(signal.aborted).toBe(false); expect(h.button.disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(1); expect(signal.aborted).toBe(true); h.assertFailure();
    expect(vi.getTimerCount()).toBe(0); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce();
  });
  it("blocks double submit while pending and clears the timeout on success", async () => {
    vi.useFakeTimers(); const h = harness(); h.fill(); const response = deferred<ReturnType<typeof success>>();
    h.doc.defaultView.fetch.mockReturnValue(response.promise); h.submit(); h.submit();
    expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce(); expect(h.form.getAttribute("aria-busy")).toBe("true");
    for (const name of ["email", "state", "choice", "consent", "website"]) expect(h.field(name).disabled).toBe(true);
    expect(h.button.disabled).toBe(true); expect(vi.getTimerCount()).toBe(1);
    response.resolve(success()); await tick(); expect(vi.getTimerCount()).toBe(0);
    expect(h.form.getAttribute("aria-busy")).toBe("false"); h.assertPrivate();
  });
});

describe("resource opt-in disposal and navigation", () => {
  it("aborts, erases contact state, removes listeners and ignores a stale response on idempotent dispose", async () => {
    vi.useFakeTimers(); const h = harness(); h.fill(); const response = deferred<ReturnType<typeof success>>();
    h.doc.defaultView.fetch.mockReturnValue(response.promise); h.submit(); const signal = h.request().options.signal!;
    h.dispose(); h.dispose(); expect(signal.aborted).toBe(true); expect(vi.getTimerCount()).toBe(0);
    response.resolve(success()); await tick();
    for (const name of ["email", "state", "choice", "website"]) expect(h.field(name).value).toBe("");
    expect(h.field("consent").checked).toBe(false); expect(h.field("status").textContent).toBe("");
    expect(h.field("error").hidden).toBe(true); expect(h.button.disabled).toBe(true);
    expect(h.form.getAttribute("aria-busy")).toBe("false");
    for (const listeners of h.doc.defaultView.listeners.values()) expect(listeners.size).toBe(0);
    h.fill(); expect(h.submit()).toBe(true); h.field("state").value = "UT"; h.field("state").dispatchEvent(event("change"));
    expect(h.field("region").textContent).toBe(""); expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce(); h.assertPrivate();
  });
  it.each(["pagehide", "pageshow", "popstate"])("resets on %s and prevents stale completion from overwriting a fresh request", async type => {
    vi.useFakeTimers(); const h = harness(); h.fill(); const stale = deferred<ReturnType<typeof success>>(); const fresh = deferred<ReturnType<typeof success>>();
    h.doc.defaultView.fetch.mockReturnValueOnce(stale.promise).mockReturnValueOnce(fresh.promise);
    h.submit(); const signal = h.request().options.signal!; h.doc.defaultView.dispatchEvent(new Event(type));
    expect(signal.aborted).toBe(true); expect(vi.getTimerCount()).toBe(0);
    for (const name of ["email", "state", "choice", "website"]) expect(h.field(name).value).toBe("");
    expect(h.field("consent").checked).toBe(false); expect(h.button.disabled).toBe(false);
    h.fill("DC", RESOURCE_IDS[1]); h.submit(); stale.resolve(success()); await tick();
    expect(h.field("status").textContent).toBe("Saving your request…"); expect(h.button.disabled).toBe(true);
    expect(h.field("email").value).toBe("resource@example.invalid"); expect(vi.getTimerCount()).toBe(1);
    fresh.resolve(success()); await tick(); expect(h.field("status").textContent).toContain("Request saved.");
    expect(h.doc.defaultView.fetch).toHaveBeenCalledTimes(2); expect(vi.getTimerCount()).toBe(0); h.assertPrivate();
  });
  it("reinstallation disposes old handlers rather than submitting twice", async () => {
    const h = harness(); const cleanup = installResourceOptIn(h.root as unknown as HTMLElement); cleanups.push(cleanup);
    for (const listeners of h.doc.defaultView.listeners.values()) expect(listeners.size).toBe(1);
    h.dispose(); h.fill(); h.doc.defaultView.fetch.mockResolvedValue(success()); h.submit(); await tick();
    expect(h.doc.defaultView.fetch).toHaveBeenCalledOnce(); expect(h.field("status").textContent).toContain("Request saved."); h.assertPrivate();
  });
});
