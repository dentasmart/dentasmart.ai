import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decideResourceLinks,
  installResourceNavigator,
  RESOURCE_INTENTS,
  US_RESOURCE_STATES,
  type ResourceSelections,
} from "../client/src/pages/us/resourceNavigator";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/us/resourceNavigator.ts"), "utf8");
const adapter = readFileSync(resolve(import.meta.dirname, "../client/src/pages/us/UsRedesignExperience.tsx"), "utf8");
const css = readFileSync(resolve(import.meta.dirname, "../client/src/pages/us/resource-navigator.css"), "utf8");
const excluded = ["UT", "VT", "WA"];
const contexts = ["", "no", "have", "not-sure", "prefer-not-to-say"] as const;
const estimates = ["", "yes", "no", "skip"] as const;
const expectedKnown = {
  review: ["/us/treatment-plan-review/", "https://subscription.dentasmart.ai/login"],
  compare: ["/us/compare-dental-costs/", "/us/find-a-dentist/"],
  check: ["/us/download/"],
  team: ["/us/organizations/"],
};
const input = (overrides: Partial<ResourceSelections> = {}): ResourceSelections => ({
  intent: "review", insurance: "prefer-not-to-say", estimate: "skip", state: "CA", ...overrides,
});
const destinations = (choices: ResourceSelections) => decideResourceLinks(choices).links.map(link => link.href);

// A small DOM double runs the actual installer without adding a browser package.
// Browser rendering, native keyboard behavior and screen-reader speech are not
// simulated; those still need a real-browser accessibility check.
class ElementDouble extends EventTarget {
  children: ElementDouble[] = [];
  parentElement: ElementDouble | null = null;
  attributes = new Map<string, string>();
  tagName: string;
  textContent = "";
  className = "";
  value = "";
  type = "";
  name = "";
  checked = false;
  required = false;
  tabIndex = 0;
  rel = "";
  constructor(public ownerDocument: DocumentDouble, tag: string) {
    super();
    this.tagName = tag.toUpperCase();
  }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  append(...nodes: ElementDouble[]) {
    for (const node of nodes) { node.remove(); node.parentElement = this; this.children.push(node); }
  }
  replaceChildren(...nodes: ElementDouble[]) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    this.parentElement = null;
  }
  matches(selector: string) { return selector === "[data-resource-navigator]" && this.attributes.has("data-resource-navigator"); }
  querySelectorAll(selector: string) { return this.all().filter(node => node.matches(selector)); }
  all(): ElementDouble[] { return this.children.flatMap(child => [child, ...child.all()]); }
  focus() { this.ownerDocument.activeElement = this; }
  override dispatchEvent(event: Event): boolean {
    const result = super.dispatchEvent(event);
    if (event.bubbles && !event.cancelBubble) this.parentElement?.dispatchEvent(event);
    return result;
  }
}
class ViewDouble extends EventTarget {
  listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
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
  createElement(tag: string) { return new ElementDouble(this, tag); }
  createTextNode(text: string) { const node = new ElementDouble(this, "#text"); node.textContent = text; return node; }
}
function harness() {
  const doc = new DocumentDouble();
  const root = doc.createElement("div");
  const direct = doc.createElement("a");
  direct.setAttribute("href", "https://subscription.dentasmart.ai/login");
  const mount = doc.createElement("div");
  mount.setAttribute("data-resource-navigator", "");
  root.append(direct, mount);
  const dispose = installResourceNavigator(root as unknown as HTMLElement);
  const all = (tag: string) => mount.all().filter(node => node.tagName === tag.toUpperCase());
  const click = (text: string) => {
    const control = all("button").find(button => button.textContent === text);
    if (!control) throw new Error(`Missing button: ${text}`);
    return control.dispatchEvent(new Event("click", { bubbles: true, cancelable: true }));
  };
  const choose = (goal = "review") => {
    const radio = all("input").find(node => node.value === goal)!;
    radio.checked = true;
    radio.dispatchEvent(new Event("change", { bubbles: true }));
    click("Continue");
  };
  const context = (state = "CA") => {
    for (const [i, value] of ["prefer-not-to-say", "skip", state].entries()) {
      const select = all("select")[i];
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    click("Show resources");
  };
  return { doc, root, direct, mount, dispose, all, click, choose, context };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("resource navigator conservative pure decisions", () => {
  it("offers all 50 state codes plus DC with no duplicates", () => {
    const expected = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
    expect(US_RESOURCE_STATES.map(([code]) => code)).toEqual(expected);
    expect(new Set(US_RESOURCE_STATES.map(([code]) => code)).size).toBe(51);
  });

  it.each(US_RESOURCE_STATES)("routes %s (%s) conservatively for every intent and context", state => {
    for (const intent of RESOURCE_INTENTS) for (const insurance of contexts) for (const estimate of estimates) {
      const choices = Object.freeze(input({ state, intent, insurance, estimate }));
      const result = decideResourceLinks(choices);
      expect(result.region).toBe(excluded.includes(state) ? "excluded" : "known");
      expect(result.links.map(link => link.href)).toEqual(excluded.includes(state)
        ? ["/pricing/", "/us/download/"] : expectedKnown[intent]);
      expect(choices).toEqual(input({ state, intent, insurance, estimate }));
    }
  });

  it.each(["non-us", "", "not-sure", "ZZ", "ca", " CA ", "PR", "<script>"])("handles non-U.S./unknown state %j without enrollment or network options", state => {
    for (const intent of RESOURCE_INTENTS) for (const insurance of contexts) for (const estimate of estimates) {
      const result = decideResourceLinks(input({ state, intent, insurance, estimate }));
      expect(result.region).toBe(state === "non-us" ? "non-us" : "unknown");
      expect(result.links.map(link => link.href)).toEqual([
        state === "non-us" ? "/pricing/" : "/us/pricing/", "/us/download/",
      ]);
      expect(result.links.some(link => /login|join|find-a-dentist|organizations|compare-dental-costs/.test(link.href))).toBe(false);
      if (state !== "non-us") expect(result.message).toContain("has not been verified");
    }
  });

  it("points known-state review to the official existing sign-in, not a new enrollment flow", () => {
    const result = decideResourceLinks(input());
    expect(result.message).toContain("choose Benefits");
    expect(result.message).toContain("not an eligibility guarantee");
    expect(result.links[1]).toEqual({ label: "Official sign-in: choose Benefits", href: "https://subscription.dentasmart.ai/login" });
  });

  it("has a harmless missing-intent fallback and never embeds selections into destinations", () => {
    expect(destinations(input({ intent: "" }))).toEqual(["/us/download/"]);
    for (const state of [...US_RESOURCE_STATES.map(([code]) => code), "non-us", "not-sure"]) {
      for (const intent of RESOURCE_INTENTS) {
        for (const link of decideResourceLinks(input({ state, intent })).links) {
          expect(link.href).not.toMatch(/[?#]/);
          expect(link.href).toMatch(/^(\/[^?#]+\/|https:\/\/subscription\.dentasmart\.ai\/login)$/);
        }
      }
    }
  });
});

describe("resource navigator accessible optional lifecycle", () => {
  it("is a no-op without an explicit mount", () => {
    const doc = new DocumentDouble();
    const root = doc.createElement("div");
    const original = doc.createElement("a");
    root.append(original);
    const dispose = installResourceNavigator(root as unknown as HTMLElement);
    expect(root.children).toEqual([original]);
    expect(doc.defaultView.listeners.size).toBe(0);
    dispose();
  });

  it("renders labeled fields, live step status and focuses headings on transitions", () => {
    const h = harness();
    expect(h.all("fieldset")[0].children[0].tagName).toBe("LEGEND");
    expect(h.all("input")).toHaveLength(4);
    for (const radio of h.all("input")) expect(radio.parentElement?.tagName).toBe("LABEL");
    const status = h.all("p").find(node => node.getAttribute("role") === "status")!;
    expect(status.getAttribute("aria-live")).toBe("polite");
    h.click("Continue");
    expect(status.textContent).toContain("Choose a goal before continuing");
    expect(h.doc.activeElement).toBe(h.all("input")[0]);
    h.choose("compare");
    expect(status.textContent).toContain("Step 2 of 3");
    expect(h.doc.activeElement).toBe(h.all("h3")[0]);
    expect(h.all("fieldset")).toHaveLength(3);
    for (const select of h.all("select")) {
      expect(select.parentElement?.tagName).toBe("LABEL");
      expect(select.getAttribute("autocomplete")).toBe("off");
    }
    expect(h.all("select")[2].children.map(option => option.value)).toEqual(["", ...US_RESOURCE_STATES.map(([code]) => code), "non-us", "not-sure"]);
    h.click("Show resources");
    expect(status.textContent).toContain("Choose an option for each question");
    h.context();
    expect(status.textContent).toContain("Step 3 of 3");
    expect(h.doc.activeElement).toBe(h.all("h3")[0]);
    expect(h.all("a").map(link => link.getAttribute("href"))).toEqual(expectedKnown.compare);
    h.dispose();
  });

  it("retains choices on widget Back, clears them on Clear, and leaves the direct CTA untouched", () => {
    const h = harness();
    h.choose("team"); h.context("TX");
    h.click("Back");
    expect(h.all("select").map(select => select.value)).toEqual(["prefer-not-to-say", "skip", "TX"]);
    h.click("Back");
    expect(h.all("input").find(input => input.checked)?.value).toBe("team");
    h.click("Clear");
    expect(h.all("input").every(input => !input.checked)).toBe(true);
    h.choose();
    expect(h.all("select").every(select => select.value === "")).toBe(true);
    expect(h.direct.getAttribute("href")).toBe("https://subscription.dentasmart.ai/login");
    expect(h.direct.parentElement).toBe(h.root);
    h.dispose();
  });

  it.each(["pageshow", "popstate"])("resets all choices on %s and removes reset listeners on disposal", type => {
    const h = harness();
    h.choose(); h.context();
    h.doc.defaultView.dispatchEvent(new Event(type));
    expect(h.all("h3")[0].textContent).toBe("Choose your goal");
    expect(h.all("input").every(input => !input.checked)).toBe(true);
    h.choose();
    expect(h.all("select").every(select => select.value === "")).toBe(true);
    const oldButton = h.all("button")[0];
    h.dispose(); h.dispose();
    expect(h.mount.children).toEqual([]);
    for (const listeners of h.doc.defaultView.listeners.values()) expect(listeners.size).toBe(0);
    oldButton.dispatchEvent(new Event("click"));
    h.doc.defaultView.dispatchEvent(new Event(type));
    expect(h.mount.children).toEqual([]);
    expect(h.direct.parentElement).toBe(h.root);
  });

  it("contains widget events without preventing native resource navigation", () => {
    const h = harness();
    const parentClick = vi.fn();
    const parentChange = vi.fn();
    h.root.addEventListener("click", parentClick);
    h.root.addEventListener("change", parentChange);
    h.choose(); h.context();
    const link = h.all("a")[0];
    const event = new Event("click", { bubbles: true, cancelable: true });
    expect(link.dispatchEvent(event)).toBe(true);
    expect(event.defaultPrevented).toBe(false);
    expect(parentClick).not.toHaveBeenCalled();
    expect(parentChange).not.toHaveBeenCalled();
    expect(link.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(link.rel).toBe("noreferrer");
    h.direct.dispatchEvent(new Event("click", { bubbles: true }));
    expect(parentClick).toHaveBeenCalledTimes(1);
    h.dispose();
  });

  it("initializes and cleans up from the adapter without replacing existing integrations", () => {
    for (const text of [
      'import "./resource-navigator.css"', "installResourceNavigator(element)", "disposeNavigator()",
      "initializeRedesign(element)", "dispose()", "installAgeControls(element)", "disposeAges()",
      "rememberUsJourney()", "trackAppDownload", "RegionSelector", "Tracking preferences", "<SEO",
    ]) expect(adapter).toContain(text);
    expect(css).toContain(".ds-us-redesign .ds-resource-navigator :focus");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("flex-wrap: wrap");
    expect(css.split("}\n").filter(rule => rule.trim()).every(rule => rule.trim().startsWith(".ds-us-redesign .ds-resource-navigator"))).toBe(true);
  });
});

describe("resource navigator privacy boundary", () => {
  it("prohibits persistence, transmission, analytics, URLs, logging, free text, forms and unsafe HTML in navigator source", () => {
    expect(source).not.toMatch(/\b(?:localStorage|sessionStorage|indexedDB|cookie|history|URL|URLSearchParams|fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|console|gtag|dataLayer|analytics|pixel|trackEvent|FormData)\b/);
    expect(source).not.toMatch(/\b(?:innerHTML|outerHTML|insertAdjacentHTML|eval)\b/);
    expect(source).not.toMatch(/(?:node|createElement)\("(?:form|textarea|iframe|img|script)"\)/);
    expect(source).not.toMatch(/\.type\s*=\s*"(?:email|file|text)"/);
    expect(source).not.toMatch(/^import\s/m);
    expect(source).not.toContain("preventDefault");
    expect(source).not.toContain("window.location");
    expect(source).toContain("Choices stay in memory for this page only");
    expect(source).toContain("does not provide clinical triage");
    expect(source).toContain("is not an eligibility guarantee");
  });

  it("completes choices, resets and disposal with all prohibited global APIs throwing", () => {
    const forbidden = vi.fn(() => { throw new Error("Navigator used a prohibited API"); });
    for (const name of ["localStorage", "sessionStorage", "indexedDB", "history", "location", "dataLayer"]) {
      vi.stubGlobal(name, new Proxy({}, { get: forbidden, set: forbidden }));
    }
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "gtag"]) vi.stubGlobal(name, forbidden);
    const h = harness();
    for (const intent of RESOURCE_INTENTS) for (const state of ["CA", "UT", "VT", "WA", "non-us", "not-sure"]) {
      h.click("Clear"); h.choose(intent); h.context(state);
      expect(h.all("a").map(link => link.getAttribute("href"))).toEqual(destinations(input({ intent, state })));
      h.doc.defaultView.dispatchEvent(new Event("pageshow"));
    }
    h.dispose();
    expect(forbidden).not.toHaveBeenCalled();
  });
});
