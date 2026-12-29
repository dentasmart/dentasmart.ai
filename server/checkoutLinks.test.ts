import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHECKOUT_LINKS, getCheckoutLink, getBenefitsCheckoutLink } from "../shared/checkoutLinks";
import pages from "../shared/usRedesignPages.json";
import { initializeRedesign } from "../client/src/pages/us/redesignRuntime.js";

// Inject only the missing policy input in this local fixture. The real controller
// and complete initializer still execute; production supplies no such reader.
const permissionFixture = vi.hoisted(() => ({ read: undefined as (() => any) | undefined }));
vi.mock("../client/src/lib/benefitsCheckoutHandoff", async importOriginal => {
  const actual = await importOriginal<typeof import("../client/src/lib/benefitsCheckoutHandoff")>();
  return { ...actual, createBenefitsCheckoutHandoff: (view: Window) => actual.createBenefitsCheckoutHandoff(view, permissionFixture.read) };
});

const login = "https://subscription.dentasmart.ai/login";
const expected = {
  quick_checkup: "https://subscription.dentasmart.ai/checkout?plan=quick_checkup",
  second_review: "https://subscription.dentasmart.ai/checkout?plan=second_review",
  insights_individual_yearly: "https://subscription.dentasmart.ai/checkout?plan=insights_individual_yearly",
  insights_family_yearly: "https://subscription.dentasmart.ai/checkout?plan=insights_family_yearly",
  benefits_individual_monthly: "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_monthly",
  benefits_individual_yearly: "https://subscription.dentasmart.ai/checkout?plan=benefits_individual_yearly",
  benefits_family_monthly: "https://subscription.dentasmart.ai/checkout?plan=benefits_family_monthly",
  benefits_family_yearly: "https://subscription.dentasmart.ai/checkout?plan=benefits_family_yearly",
};

describe("subscription-team eight-key allowlist", () => {
  it("contains exactly all eight supplied URLs, with plan only and no fragment", () => {
    expect(CHECKOUT_LINKS).toEqual(expected);
    expect(Object.isFrozen(CHECKOUT_LINKS)).toBe(true);
    for (const [key, url] of Object.entries(expected)) {
      expect(getCheckoutLink(key)).toBe(url);
      expect([...new URL(url).searchParams]).toEqual([["plan", key]]);
      expect(new URL(url).hash).toBe("");
    }
  });
  it.each([undefined, null, "", "quick_check", "individual", "family", "monthly", "toString", "constructor", "__proto__", {}, [], 0,
    "benefits_family_yearly&email=private", "second_review#private", "https://private.invalid/checkout", "SECOND_REVIEW", " second_review"])("fails closed for %j", value => {
    expect(getCheckoutLink(value)).toBeUndefined();
  });
  it("requires explicit, valid household AND billing, without coercion or default inference", () => {
    for (const plan of ["individual", "family"]) for (const billing of ["monthly", "yearly"]) {
      expect(getBenefitsCheckoutLink(plan, billing)).toBe(expected[`benefits_${plan}_${billing}` as keyof typeof expected]);
    }
    for (const plan of [undefined, "", "unknown", "benefits_family_yearly", "family&gclid=private", {}]) {
      expect(getBenefitsCheckoutLink(plan, "yearly")).toBeUndefined();
    }
    for (const billing of [undefined, "", "unknown", "yearly#private", {}]) {
      expect(getBenefitsCheckoutLink("family", billing)).toBeUndefined();
    }
  });
});

// Dependency-free DOM convention used in existing navigator/opt-in tests. This
// parses real page HTML and runs the complete exported initializer (not sliced
// function bodies). Native browser rendering and HTTP Referrer need browser QA.
class ElementDouble extends EventTarget {
  children: ElementDouble[] = [];
  parentElement: ElementDouble | null = null;
  attributes = new Map<string, string>();
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  hidden = false;
  disabled = false;
  open = false;
  required = false;
  selectedIndex = 0;
  defaultValue = "";
  validity = { valid: true };
  private text = "";
  private storedValue = "";
  private isChecked = false;
  tagName: string;
  classList = {
    add: (...names: string[]) => { this.className = [...new Set([...this.className.split(/\s+/), ...names])].join(" "); },
    remove: (...names: string[]) => { this.className = this.className.split(/\s+/).filter(n => !names.includes(n)).join(" "); },
    toggle: (name: string, on: boolean) => { if (on) this.classList.add(name); else this.classList.remove(name); },
  };
  constructor(public ownerDocument: DocumentDouble, tag: string) { super(); this.tagName = tag.toUpperCase(); }
  get textContent(): string { return this.text + this.children.map(c => c.textContent).join(""); }
  set textContent(value: string) { this.text = String(value); this.children = []; }
  get className() { return this.getAttribute("class") || ""; }
  set className(value: string) { this.attributes.set("class", value); }
  get id() { return this.getAttribute("id") || ""; }
  get value(): string { return this.tagName === "SELECT" ? this.options[this.selectedIndex]?.value ?? "" : this.storedValue; }
  set value(value: string) {
    this.storedValue = String(value);
    if (this.tagName === "SELECT") this.selectedIndex = this.options.findIndex(o => o.value === String(value));
  }
  get valueAsNumber() { return Number(this.value); }
  get options() { return this.children.filter(c => c.tagName === "OPTION"); }
  get selectedOptions() { return [this.options[this.selectedIndex]].filter(Boolean); }
  get checked() { return this.isChecked; }
  set checked(value: boolean) {
    this.isChecked = value;
    if (value && this.getAttribute("type") === "radio") {
      const root = this.parentElement?.parentElement;
      for (const other of root?.querySelectorAll("input") ?? []) {
        if (other !== this && other.getAttribute("name") === this.getAttribute("name")) other.isChecked = false;
      }
    }
  }
  get href() { return new URL(this.getAttribute("href") || "", this.ownerDocument.defaultView.location.href).href; }
  set href(value: string) { this.setAttribute("href", value); }
  get rel() { return this.getAttribute("rel") || ""; }
  set rel(value: string) { this.setAttribute("rel", value); }
  setAttribute(key: string, value: string) {
    this.attributes.set(key, String(value));
    if (key.startsWith("data-")) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    if (key === "hidden") this.hidden = true;
  }
  getAttribute(key: string) { return this.attributes.get(key) ?? null; }
  hasAttribute(key: string) { return this.attributes.has(key); }
  removeAttribute(key: string) { this.attributes.delete(key); if (key === "hidden") this.hidden = false; }
  all(): ElementDouble[] { return this.children.flatMap(c => [c, ...c.all()]); }
  matches(selector: string): boolean {
    if (selector.includes(",")) return selector.split(",").some(s => this.matches(s.trim()));
    const parts = selector.trim().split(/\s+(?![^\[]*\])/);
    if (parts.length > 1) {
      if (!this.matches(parts.pop()!)) return false;
      let ancestor = this.parentElement;
      while (ancestor) { if (ancestor.matches(parts.join(" "))) return true; ancestor = ancestor.parentElement; }
      return false;
    }
    const not = selector.match(/:not\(([^)]+)\)/);
    if (not) { if (this.matches(not[1])) return false; selector = selector.replace(not[0], ""); }
    if (selector.includes(":checked")) { if (!this.checked) return false; selector = selector.replace(":checked", ""); }
    for (const [, key, value] of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
      if (key === "hidden" ? !this.hidden : !this.hasAttribute(key)) return false;
      if (value !== undefined && this.getAttribute(key) !== value) return false;
    }
    selector = selector.replace(/\[[^\]]+\]/g, "");
    for (const [, cls] of selector.matchAll(/\.([\w-]+)/g)) if (!this.className.split(/\s+/).includes(cls)) return false;
    const id = selector.match(/#([\w-]+)/); if (id && this.id !== id[1]) return false;
    const tag = selector.match(/^[\w-]+/); return !tag || this.tagName === tag[0].toUpperCase();
  }
  querySelectorAll(selector: string): ElementDouble[] { return this.all().filter(c => c.matches(selector)); }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector: string): ElementDouble | null { return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null; }
  contains(node: ElementDouble) { return this === node || this.all().includes(node); }
  append(...nodes: ElementDouble[]) {
    for (const node of nodes) {
      if (node.tagName === "#FRAGMENT") { this.append(...[...node.children]); continue; }
      node.remove(); node.parentElement = this; this.children.push(node);
    }
  }
  before(node: ElementDouble) {
    if (!this.parentElement) return;
    node.remove(); node.parentElement = this.parentElement;
    this.parentElement.children.splice(this.parentElement.children.indexOf(this), 0, node);
  }
  replaceChildren(...nodes: ElementDouble[]) { this.children.forEach(c => { c.parentElement = null; }); this.children = []; this.text = ""; this.append(...nodes); }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(c => c !== this); this.parentElement = null; }
  set innerHTML(markup: string) { this.replaceChildren(...parse(this.ownerDocument, markup).children); }
  insertRow() { const row = this.ownerDocument.createElement("tr"); this.append(row); return row; }
  focus() { this.ownerDocument.activeElement = this; }
  scrollIntoView() {}
  reportValidity() { return true; }
  override dispatchEvent(event: Event): boolean {
    const originalTarget = event.target ?? this;
    Object.defineProperty(event, "target", { value: originalTarget, configurable: true });
    const result = super.dispatchEvent(event);
    if (event.bubbles && !event.cancelBubble) this.parentElement?.dispatchEvent(event);
    return result;
  }
}
class ViewDouble extends EventTarget {
  location = new URL("https://dentasmart.ai/us/pricing/");
  historyEntries: string[] = [];
  history = { pushState: (_state: unknown, _unused: string, path: string) => {
    this.location.href = new URL(path, this.location).href; this.historyEntries.push(this.location.href);
  } };
  setTimeout = setTimeout;
  clearTimeout = clearTimeout;
  setInterval = setInterval;
  clearInterval = clearInterval;
  URL = URL;
  DOMException = DOMException;
  AbortController = AbortController;
  navigator = {};
  consent = "rejected";
  fetch = vi.fn(async () => ({ ok: true, json: async () => [] }));
  matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  MutationObserver = class { observe() {} disconnect() {} };
  Option: any;
  constructor(doc: DocumentDouble) {
    super();
    this.Option = class extends ElementDouble {
      constructor(text: string, value: string) { super(doc, "option"); this.textContent = text; this.value = value; }
    };
  }
}
class DocumentDouble extends EventTarget {
  defaultView = new ViewDouble(this);
  activeElement: ElementDouble | null = null;
  createElement(tag: string) { return new ElementDouble(this, tag); }
  createDocumentFragment() { return this.createElement("#fragment"); }
}
function parse(doc: DocumentDouble, markup: string) {
  const root = doc.createElement("div"), stack = [root];
  const decode = (s: string) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&#36;", "$");
  for (const token of markup.match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g) ?? []) {
    if (token.startsWith("<!--")) continue;
    if (token.startsWith("</")) { if (stack.length > 1) stack.pop(); continue; }
    if (!token.startsWith("<")) {
      const text = doc.createElement("#text"); text.textContent = decode(token); stack.at(-1)!.append(text); continue;
    }
    const tag = token.match(/^<([\w-]+)/)?.[1]; if (!tag) continue;
    const element = doc.createElement(tag);
    for (const [, key, raw = ""] of token.slice(tag.length + 1, -1).matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
      element.setAttribute(key, decode(raw));
      if (["hidden", "disabled", "checked", "required"].includes(key)) (element as any)[key] = true;
      if (key === "value") { element.value = decode(raw); element.defaultValue = decode(raw); }
    }
    stack.at(-1)!.append(element);
    if (!["input", "br", "img", "meta", "link", "source", "hr", "path", "circle", "rect", "ellipse", "line", "polyline", "polygon", "use"].includes(tag) && !token.endsWith("/>")) stack.push(element);
  }
  return root;
}
const disposals: Array<() => void> = [];
afterEach(() => { for (const dispose of disposals.splice(0)) dispose(); permissionFixture.read = undefined; vi.unstubAllGlobals(); });
function harness(path: keyof typeof pages, search = "", consent = "rejected", configure?: (doc: DocumentDouble) => void) {
  const doc = new DocumentDouble();
  doc.defaultView.location.href = `https://dentasmart.ai${path}/${search}`;
  doc.defaultView.consent = consent;
  configure?.(doc);
  const root = parse(doc, pages[path].html);
  for (const [key, value] of Object.entries(pages[path].attrs)) root.setAttribute(key, value);
  const dispose = initializeRedesign(root as unknown as HTMLElement); disposals.push(dispose);
  const click = (node: ElementDouble) => {
    const event = new Event("click", { bubbles: true, cancelable: true }); node.dispatchEvent(event); return event;
  };
  const changeBilling = (billing: string) => {
    const input = root.querySelector(`[name="billing"][value="${billing}"]`)!;
    input.checked = true; input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  return { doc, root, dispose, click, changeBilling };
}
function safeAnchor(link: ElementDouble, destination: string) {
  expect(link.href).toBe(destination);
  expect(link.rel).toBe("noreferrer");
  expect(link.getAttribute("referrerpolicy")).toBe("no-referrer");
}

describe("real U.S. initializer: paid selection, history and consent independence", () => {
  it.each(["/us", "/us/pricing"] as const)("keeps monthly initial static hrefs and matching monthly runtime on %s", path => {
    const html = pages[path].html;
    for (const plan of ["individual", "family"]) expect(html).toContain(`href="${getBenefitsCheckoutLink(plan, "monthly")}"`);
    const h = harness(path, "?gclid=private&email=private#health");
    for (const plan of ["individual", "family"]) safeAnchor(h.root.querySelector(`[data-plan-card="${plan}"] [data-plan-link]`)!, getBenefitsCheckoutLink(plan, "monthly")!);
    h.changeBilling("yearly");
    for (const plan of ["individual", "family"]) {
      const link = h.root.querySelector(`[data-plan-card="${plan}"] [data-plan-link]`)!;
      safeAnchor(link, getBenefitsCheckoutLink(plan, "yearly")!);
      expect(h.click(link).defaultPrevented).toBe(false);
    }
    expect(h.doc.defaultView.historyEntries).toHaveLength(1);
    expect(h.doc.defaultView.location.search).toContain("billing=yearly");
    h.doc.defaultView.location.search = "?billing=monthly&plan=family&quote=private";
    h.doc.defaultView.dispatchEvent(new Event("popstate"));
    safeAnchor(h.root.querySelector('[data-plan-card="family"] [data-plan-link]')!, expected.benefits_family_monthly);
    h.doc.defaultView.dispatchEvent(new Event("pageshow"));
    safeAnchor(h.root.querySelector('[data-plan-card="family"] [data-plan-link]')!, expected.benefits_family_monthly);
    h.doc.defaultView.location.search = "?billing=yearly";
    h.doc.defaultView.dispatchEvent(new Event("popstate"));
    safeAnchor(h.root.querySelector('[data-plan-card="individual"] [data-plan-link]')!, expected.benefits_individual_yearly);
    h.dispose();
    h.doc.defaultView.location.search = "?billing=monthly";
    h.doc.defaultView.dispatchEvent(new Event("popstate"));
    safeAnchor(h.root.querySelector('[data-plan-card="individual"] [data-plan-link]')!, expected.benefits_individual_yearly);
  });
  it.each(["rejected", "accepted"])("natively navigates all eight paid keys repeatedly with %s consent", consent => {
    const h = harness("/us/pricing", "?plan=unknown&billing=invalid&gclid=private#health", consent);
    const seen = new Set<string>();
    for (const billing of ["monthly", "yearly"]) {
      h.changeBilling(billing);
      for (const plan of ["individual", "family"]) {
        const link = h.root.querySelector(`[data-plan-card="${plan}"] [data-plan-link]`)!;
        safeAnchor(link, getBenefitsCheckoutLink(plan, billing)!);
        seen.add(new URL(link.href).searchParams.get("plan")!);
        for (let i = 0; i < 3; i++) expect(h.click(link).defaultPrevented).toBe(false);
      }
    }
    for (const link of h.root.querySelectorAll("[data-checkout-plan]")) {
      safeAnchor(link, getCheckoutLink(link.dataset.checkoutPlan)!);
      seen.add(new URL(link.href).searchParams.get("plan")!);
      for (let i = 0; i < 3; i++) expect(h.click(link).defaultPrevented).toBe(false);
    }
    expect([...seen].sort()).toEqual(Object.keys(expected).sort());
    const link = h.root.querySelector("[data-checkout-plan]")!;
    link.dataset.checkoutPlan = "second_review&email=private";
    h.doc.defaultView.dispatchEvent(new Event("pageshow")); safeAnchor(link, login);
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled();
    expect(h.root.querySelector('.app-choice')!.href).toBe("https://dentasmart.ai/pricing/#download-cta");
  });
  it.each(["/us/resources", "/us/treatment-plan-review"] as const)("routes only explicitly paid review CTAs on %s", path => {
    const h = harness(path, "?plan=family&billing=monthly&patient=private#health");
    const links = h.root.querySelectorAll("[data-checkout-plan]"); expect(links).toHaveLength(2);
    for (const link of links) { safeAnchor(link, expected.second_review); expect(h.click(link).defaultPrevented).toBe(false); }
    expect(h.root.querySelector('a[href="https://subscription.dentasmart.ai/login"]')!.href).toBe(login);
  });
  it.each(["individual", "family"])("binds legacy join only with explicit %s and valid billing, clears stale history", plan => {
    for (const billing of ["monthly", "yearly"]) {
      const h = harness("/us/join", `?plan=${plan}&billing=${billing}&email=private&gclid=private#health`);
      const link = h.root.querySelector("[data-join-checkout]")!;
      safeAnchor(link, getBenefitsCheckoutLink(plan, billing)!);
      expect(h.root.querySelector("[data-join-summary]")!.hidden).toBe(false);
      expect(h.click(link).defaultPrevented).toBe(false);
      h.doc.defaultView.location.search = "?plan=unknown&billing=yearly";
      h.doc.defaultView.dispatchEvent(new Event("popstate")); safeAnchor(link, login);
      expect(h.root.querySelector("[data-join-summary]")!.hidden).toBe(true);
      expect(h.root.querySelector("[data-choose-prompt]")!.hidden).toBe(false);
      h.doc.defaultView.location.search = `?plan=${plan}&billing=${billing}`;
      h.doc.defaultView.dispatchEvent(new Event("pageshow")); safeAnchor(link, getBenefitsCheckoutLink(plan, billing)!);
    }
  });
  it.each(["", "?plan=family", "?billing=yearly", "?plan=bogus&billing=yearly", "?plan=family&billing=bogus", "?plan=benefits_family_yearly&billing=yearly"])("keeps unselected/invalid legacy join generic for %s", search => {
    const h = harness("/us/join", search);
    safeAnchor(h.root.querySelector("[data-join-checkout]")!, login);
    expect(h.root.querySelector("[data-join-summary]")!.hidden).toBe(true);
  });
  it("preserves informational Family exploration, login/profile/download destinations", () => {
    expect(pages["/us/personal-ai-dentist"].html).toContain('href="https://dentasmart.ai/pricing/?plan=family#complete-care"');
    for (const page of Object.values(pages)) {
      expect(page.html).toContain('href="https://subscription.dentasmart.ai/login">Log in</a>');
      expect(page.html).toContain('href="https://subscription.dentasmart.ai/login">Member login</a>');
    }
    expect(pages["/us/download"].html).toContain('href="https://subscription.dentasmart.ai/login">web profile</a>');
  });
  it("executes actual calculator result binding for all four selected Benefits plans without opt-in", async () => {
    const h = harness("/us/compare-dental-costs", "?plan=bogus&billing=monthly&quote=private#health");
    // Empty inert catalog triggers the existing manual fallback; no external service.
    await new Promise(resolve => setTimeout(resolve, 0));
    const calc = h.root.querySelector("[data-annual]")!;
    const type = calc.querySelector("[data-type]")!; type.value = "cash"; (type as any).onchange();
    for (const family of [false, true]) {
      const person = calc.querySelectorAll("[data-person]")[Number(family)]; (person as any).onclick();
      for (const billing of ["monthly", "yearly"]) {
        const payment = calc.querySelector("[data-payment]")!; payment.value = billing;
        payment.dispatchEvent(new Event("change", { bubbles: true }));
        const link = calc.querySelector("[data-continue]")!;
        safeAnchor(link, getBenefitsCheckoutLink(family ? "family" : "individual", billing)!);
        expect(h.click(link).defaultPrevented).toBe(false);
        h.doc.defaultView.dispatchEvent(new Event("pageshow"));
        h.doc.defaultView.dispatchEvent(new Event("popstate"));
        safeAnchor(link, getBenefitsCheckoutLink(family ? "family" : "individual", billing)!);
      }
    }
    expect(calc.querySelector('[data-calculator-opt-in-consent]')!.checked).toBe(false);
    expect(calc.querySelectorAll("[data-step]")).toHaveLength(4);
    h.doc.defaultView.location.search = "?plan=individual&billing=monthly&patient=private";
    h.doc.defaultView.dispatchEvent(new Event("popstate"));
    safeAnchor(calc.querySelector("[data-continue]")!, expected.benefits_individual_monthly);
    expect(calc.querySelectorAll("[data-person]")[0].getAttribute("aria-pressed")).toBe("true");
  });
});

describe("global pricing checkout source contract", () => {
  const source = readFileSync(new URL("../client/src/pages/Pricing.tsx", import.meta.url), "utf8");
  it("uses native anchors and original GA4 event IDs, never assigning paid destinations", () => {
    for (const key of ["quick_checkup", "second_review", "insights_individual_yearly", "insights_family_yearly"]) expect(source).toContain(`CHECKOUT_LINKS.${key}`);
    for (const id of ["full_quick_check", "treatment_plan_review", "complete_care_individual", "complete_care_family"]) expect(source).toContain(`"${id}"`);
    expect(source).toContain('trackConversionEvent("pricing_plan_selected"');
    expect(source).toContain('trackConversionEvent("checkout_started"');
    expect(source).not.toContain("create-saas-account");
    expect(source).not.toMatch(/location\.(?:href\s*=\s*destination|assign\()/);
    expect(source).toContain('window.addEventListener("pageshow", syncSelection)');
    expect(source).toContain('window.addEventListener("popstate", syncSelection)');
  });
});


describe("real initializer with local trusted Benefits policy fixtures only", () => {
  const clickReference = "synthetic_runtime_reference";
  function allowed(path: keyof typeof pages, extra = "") {
    const timestamp = new Date(Date.now() - 1000).toISOString();
    let marketing = true;
    permissionFixture.read = () => ({regionalAdvertisingAllowed: true, privacyOptOut: false,
      consentUpdatedAt: timestamp, consentValidUntil: new Date(Date.now() + 86400000).toISOString()});
    const h = harness(path, `?fbclid=${clickReference}${extra}`, "accepted", doc => {
      Object.assign(doc.defaultView, {
        document: doc,
        localStorage: { getItem: () => JSON.stringify({ version: 1, analytics: false, marketing,
          decided_at: timestamp, updated_at: timestamp }) },
        performance: {now: () => performance.now(), getEntriesByType: () => [{type: "navigate"}]},
      });
      vi.stubGlobal("window", doc.defaultView);
    });
    return { ...h, withdraw: () => {
      marketing = false;
      h.doc.defaultView.dispatchEvent(new Event("dentasmart:consent-changed"));
    } };
  }
  function withReference(original: string) { return `${original}&fbclid=${clickReference}`; }
  it("all eight runtime routes retain native navigation and no-referrer; only Benefits get the reference", () => {
    const h = allowed("/us/pricing", "&gclid=synthetic_other&token=synthetic_other");
    const seen = new Set<string>();
    for (const billing of ["monthly", "yearly"]) {
      h.changeBilling(billing);
      for (const plan of ["individual", "family"]) {
        const original = getBenefitsCheckoutLink(plan, billing)!;
        const link = h.root.querySelector(`[data-plan-card="${plan}"] [data-plan-link]`)!;
        safeAnchor(link, withReference(original));
        for (let i = 0; i < 3; i++) expect(h.click(link).defaultPrevented).toBe(false);
        safeAnchor(link, withReference(original));
        seen.add(new URL(original).searchParams.get("plan")!);
      }
    }
    for (const link of h.root.querySelectorAll("[data-checkout-plan]")) {
      const original = getCheckoutLink(link.dataset.checkoutPlan)!;
      safeAnchor(link, original); expect(h.click(link).defaultPrevented).toBe(false);
      seen.add(link.dataset.checkoutPlan);
    }
    expect([...seen].sort()).toEqual(Object.keys(expected).sort());
    expect(h.root.querySelector(`a[href="${login}"]`)!.href).toBe(login);
    expect(h.doc.defaultView.fetch).not.toHaveBeenCalled();
    h.withdraw();
    for (const plan of ["individual", "family"]) safeAnchor(h.root.querySelector(`[data-plan-card="${plan}"] [data-plan-link]`)!, getBenefitsCheckoutLink(plan, "yearly")!);
  });
  it("legacy selected Benefits link rechecks at click and never decorates missing selection/login", () => {
    const h = allowed("/us/join", "&plan=family&billing=monthly");
    const link = h.root.querySelector("[data-join-checkout]")!;
    safeAnchor(link, withReference(expected.benefits_family_monthly));
    h.doc.defaultView.location.search = "?plan=family&billing=yearly";
    h.doc.defaultView.dispatchEvent(new Event("popstate"));
    safeAnchor(link, withReference(expected.benefits_family_yearly));
    h.doc.defaultView.location.search = "?plan=invalid";
    h.doc.defaultView.dispatchEvent(new Event("popstate")); safeAnchor(link, login);
    h.withdraw(); expect(h.click(link).defaultPrevented).toBe(false); safeAnchor(link, login);
  });
  it("home/private-route guard remains closed even with synthetic trusted permission", () => {
    const h = allowed("/us");
    for (const plan of ["individual", "family"]) safeAnchor(h.root.querySelector(`[data-plan-card="${plan}"] [data-plan-link]`)!, getBenefitsCheckoutLink(plan, "monthly")!);
  });
});
