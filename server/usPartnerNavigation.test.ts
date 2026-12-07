import * as React from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { US_BENEFITS_LOGIN_URL } from "../shared/usBenefits";
import { US_PARTNER_GROUPS } from "../shared/usPartnerPages";

// Exercise real component callbacks using the repository's node-only hook-runner
// pattern. Browser layout / actual Tab traversal remain integration QA concerns.
const mocks = vi.hoisted(() => ({ active: null as any, route: "/us/" }));
vi.mock("react", async importOriginal => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => mocks.active.useState(initial),
  useRef: (initial: unknown) => mocks.active.useRef(initial),
  useEffect: (effect: () => void | (() => void), deps?: unknown[]) => mocks.active.useEffect(effect, deps),
}));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => [mocks.route, vi.fn()] }));
import UsNavigation from "../client/src/components/us/UsNavigation";
import { RegionSelector } from "../client/src/components/us/RegionSelector";

type Element = React.ReactElement<Record<string, any>>;
type Surface = "desktop" | "mobile";
type Listener = (event: any) => void;
const runners: HookRunner[] = [];

class TestNode {
  focus = vi.fn();
  constructor(readonly parent: TestNode | null = null) {}
  contains(candidate: TestNode | null): boolean {
    for (let node = candidate; node; node = node.parent) if (node === this) return true;
    return false;
  }
}

class HookRunner {
  slots: any[] = [];
  effects = new Map<number, { deps?: unknown[]; cleanup?: () => void }>();
  pending: Array<() => void> = [];
  cursor = 0;
  dirty = false;
  tree: React.ReactNode;
  constructor() { runners.push(this); }
  useState(initial: unknown) {
    const i = this.cursor++;
    if (!(i in this.slots)) this.slots[i] = typeof initial === "function" ? initial() : initial;
    return [this.slots[i], (next: any) => {
      const value = typeof next === "function" ? next(this.slots[i]) : next;
      if (!Object.is(value, this.slots[i])) { this.slots[i] = value; this.dirty = true; }
    }];
  }
  useRef(initial: unknown) {
    const i = this.cursor++;
    if (!(i in this.slots)) this.slots[i] = { current: initial };
    return this.slots[i];
  }
  useEffect(effect: () => void | (() => void), deps?: unknown[]) {
    const i = this.cursor++;
    const prior = this.effects.get(i);
    if (prior && deps && prior.deps && deps.length === prior.deps.length && deps.every((v, j) => Object.is(v, prior.deps![j]))) return;
    this.pending.push(() => { prior?.cleanup?.(); this.effects.set(i, { deps, cleanup: effect() || undefined }); });
  }
  render() {
    let count = 0;
    do {
      if (++count > 20) throw new Error("Navigation hook runner failed to settle");
      this.cursor = 0; this.dirty = false; mocks.active = this;
      try { this.tree = UsNavigation(); } finally { mocks.active = null; }
      this.attachRefs(this.tree);
      this.pending.splice(0).forEach(effect => effect());
    } while (this.dirty);
    return this;
  }
  attachRefs(tree: React.ReactNode, parent: TestNode | null = null) {
    React.Children.forEach(tree, child => {
      if (!React.isValidElement<Record<string, any>>(child)) return;
      const node = new TestNode(parent);
      if (child.props.ref && typeof child.props.ref === "object") child.props.ref.current = node;
      this.attachRefs(child.props.children, node);
    });
  }
  dispose() { this.effects.forEach(effect => effect.cleanup?.()); }
}

function elements(tree: React.ReactNode): Element[] {
  const result: Element[] = [];
  React.Children.forEach(tree, child => {
    if (!React.isValidElement<Record<string, any>>(child)) return;
    result.push(child, ...elements(child.props.children));
  });
  return result;
}
function text(tree: React.ReactNode): string {
  return React.Children.toArray(tree).map(child => {
    if (typeof child === "string" || typeof child === "number") return String(child);
    return React.isValidElement<Record<string, any>>(child) ? text(child.props.children) : "";
  }).join("");
}
function find(runner: HookRunner, match: (element: Element) => boolean): Element {
  const element = elements(runner.tree).find(match);
  if (!element) throw new Error("Expected navigation element was not found");
  return element;
}
function group(runner: HookRunner, surface: Surface) {
  return find(runner, e => e.props.className === `us-partner-navigation us-partner-navigation-${surface}`);
}
function disclosure(runner: HookRunner, surface: Surface) {
  return find(runner, e => e.type === "button" && e.props["aria-controls"] === `us-partner-pages-${surface}`);
}
function panel(runner: HookRunner, surface: Surface) {
  return find(runner, e => e.props.id === `us-partner-pages-${surface}`);
}
function hamburger(runner: HookRunner) {
  return find(runner, e => e.type === "button" && e.props["aria-controls"] === "us-mobile-navigation");
}
function click(runner: HookRunner, element: Element) {
  element.props.onClick();
  return runner.render();
}
function openPartners(runner: HookRunner, surface: Surface) {
  if (surface === "mobile" && !hamburger(runner).props["aria-expanded"]) click(runner, hamburger(runner));
  return click(runner, disclosure(runner, surface));
}
let windowListeners: Map<string, Set<Listener>>;
let documentListeners: Map<string, Set<Listener>>;
function eventTarget(listeners: Map<string, Set<Listener>>) {
  return {
    addEventListener: (name: string, listener: Listener) => {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name)!.add(listener);
    },
    removeEventListener: (name: string, listener: Listener) => listeners.get(name)?.delete(listener),
  };
}
function key(key: string) {
  const event = { key, defaultPrevented: false, preventDefault: vi.fn() };
  [...windowListeners.get("keydown") ?? []].forEach(listener => listener(event));
  return event;
}
function pointer(target: TestNode) {
  [...documentListeners.get("pointerdown") ?? []].forEach(listener => listener({ target }));
}

beforeEach(() => {
  mocks.route = "/us/";
  windowListeners = new Map(); documentListeners = new Map();
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", eventTarget(windowListeners));
  vi.stubGlobal("document", eventTarget(documentListeners));
});
afterEach(() => {
  runners.splice(0).forEach(runner => runner.dispose());
  vi.unstubAllGlobals();
});

const expectedGroups = [
  { href: "/us/partners/businesses-organizations/", children: ["employers", "self-funded-employers", "associations", "unions"] },
  { href: "/us/partners/brokers-consultants/", children: ["brokers", "consultants"] },
  { href: "/us/partners/dentists-dsos/", children: ["dental-clinics", "dsos"] },
];
const partnerHrefs = ["/us/partners/", ...expectedGroups.flatMap(item => [item.href, ...item.children.map(slug => `${item.href}${slug}/`)])];

const mainLinks = [
  { href: "/us/benefit-plan/", label: "Benefits Plan" },
  { href: "/us/pricing/", label: "Pricing" },
  { href: "/us/compare-dental-costs/", label: "Calculator" },
  { href: "/us/download/", label: "Download app" },
  { href: "/us/how-it-works/", label: "How it works" },
  { href: "/us/faqs/", label: "FAQs" },
  { href: "/?view=app", label: "Explore App" },
  { href: "/us/partners/", label: "Partners" },
];
function mainNavigation(runner: HookRunner, surface: Surface) {
  return find(runner, e => e.type === "nav" && e.props["aria-label"] === (surface === "desktop" ? "U.S. main navigation" : "U.S. mobile navigation"));
}

describe("U.S. Partners navigation contract", () => {
  it("imports the shared three-group source and exactly eight nested business pages, with no consumer submenu", () => {
    const source = readFileSync(new URL("../client/src/components/us/UsNavigation.tsx", import.meta.url), "utf8");
    expect(source).toContain('import { US_PARTNER_GROUPS } from "@shared/usPartnerPages"');
    expect(US_PARTNER_GROUPS.map(item => item.title.toLowerCase())).toEqual([
      "businesses & organizations", "brokers & consultants", "dentists & dsos",
    ]);
    expect(US_PARTNER_GROUPS.map(item => ({ href: item.href, children: item.items.map(child => child.href) }))).toEqual(
      expectedGroups.map(item => ({ href: item.href, children: item.children.map(slug => `${item.href}${slug}/`) })),
    );
    expect(US_PARTNER_GROUPS.flatMap(item => item.items)).toHaveLength(8);
    const runner = new HookRunner().render();
    for (const surface of ["desktop", "mobile"] as const) {
      const links = elements(group(runner, surface)).filter(e => e.type === "a");
      expect(links.map(e => e.props.href)).toEqual(partnerHrefs);
      expect(JSON.stringify(group(runner, surface))).not.toMatch(/individual|famil(?:y|ies)|\/us\/benefit-plan\//i);
      expect(elements(panel(runner, surface)).filter(e => e.type === "section")).toHaveLength(3);
    }
  });

  it.each(["desktop", "mobile"] as const)("renders concise %s categories and eight audience labels, without descriptions or paragraphs", surface => {
    const runner = new HookRunner().render();
    const nodes = elements(panel(runner, surface));
    expect(nodes.filter(e => e.type === "a").map(e => text(e.props.children))).toEqual([
      "Businesses & organizations", "Employers", "Self-funded employers", "Associations", "Unions",
      "Brokers & consultants", "Brokers", "Consultants",
      "Dentists & DSOs", "Dental clinics", "DSOs",
    ]);
    expect(nodes.filter(e => e.type === "p")).toHaveLength(0);
    expect(nodes.some(e => /description/.test(e.props.className ?? ""))).toBe(false);
    const renderedText = text(panel(runner, surface).props.children);
    for (const category of US_PARTNER_GROUPS) {
      expect(category.description.length).toBeGreaterThan(0);
      expect(renderedText).not.toContain(category.description);
      for (const audience of category.items) {
        expect(audience.description.length).toBeGreaterThan(0);
        expect(renderedText).not.toContain(audience.description);
      }
    }
  });

  it("uses a single desktop main row, with How it works, FAQs and exact Explore App in both menus", () => {
    const runner = new HookRunner().render();
    const nodes = elements(runner.tree);
    expect(nodes.filter(e => e.props.className?.split(" ").includes("us-nav-shell"))).toHaveLength(1);
    expect(nodes.some(e => e.props.className?.split(" ").includes("us-utility-nav"))).toBe(false);
    expect(nodes.filter(e => e.type === "nav")).toHaveLength(2);
    for (const surface of ["desktop", "mobile"] as const) {
      const main = elements(mainNavigation(runner, surface)).filter(e => e.type === "a" && mainLinks.some(link => link.href === e.props.href));
      expect(main.map(e => ({ href: e.props.href, label: text(e.props.children) }))).toEqual(mainLinks);
      expect(new Set(main.map(e => e.props.href)).size).toBe(mainLinks.length);
    }
    expect(text(runner.tree)).not.toContain("Explore Personal AI Dentist");
  });

  it.each(["desktop", "mobile"] as const)("closes navigation from every %s main link, with no duplicate mobile destinations", surface => {
    const runner = new HookRunner().render();
    for (const { href } of mainLinks) {
      openPartners(runner, surface);
      const link = elements(mainNavigation(runner, surface)).find(e => e.type === "a" && e.props.href === href)!;
      click(runner, link);
      expect(panel(runner, surface).props.hidden).toBe(true);
      expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    }
    const mobileHrefs = elements(mainNavigation(runner, "mobile")).filter(e => e.type === "a").map(e => e.props.href);
    expect(new Set(mobileHrefs).size).toBe(mobileHrefs.length);
  });

  it.each(mainLinks)("marks the $label destination current in both main menus", ({ href }) => {
    mocks.route = href;
    const runner = new HookRunner().render();
    for (const surface of ["desktop", "mobile"] as const) {
      const link = elements(mainNavigation(runner, surface)).find(e => e.type === "a" && e.props.href === href)!;
      expect(link.props["aria-current"]).toBe("page");
    }
  });

  it("keeps the Partners hub link independent of a real, labelled disclosure button", () => {
    const runner = new HookRunner().render();
    for (const surface of ["desktop", "mobile"] as const) {
      const button = disclosure(runner, surface);
      expect(button.type).toBe("button");
      expect(button.props.type).toBe("button");
      expect(button.props["aria-label"]).toBe("Open partner pages");
      expect(button.props["aria-expanded"]).toBe(false);
      expect(button.props["aria-controls"]).toBe(panel(runner, surface).props.id);
      expect(panel(runner, surface).props.hidden).toBe(true);
      const hub = elements(group(runner, surface)).find(e => e.type === "a" && e.props.href === "/us/partners/")!;
      expect(hub.props.children).toBe("Partners");
      expect(hub.props["aria-expanded"]).toBeUndefined();
    }
    openPartners(runner, "desktop");
    expect(disclosure(runner, "desktop").props["aria-label"]).toBe("Close partner pages");
    expect(disclosure(runner, "desktop").props["aria-expanded"]).toBe(true);
    expect(panel(runner, "desktop").props.hidden).toBe(false);
    expect(panel(runner, "mobile").props.hidden).toBe(true);
    click(runner, disclosure(runner, "desktop"));
    expect(panel(runner, "desktop").props.hidden).toBe(true);
  });

  it.each(["desktop", "mobile"] as const)("leaves Tab and Shift+Tab native in the %s disclosure", surface => {
    const runner = openPartners(new HookRunner().render(), surface);
    const tab = key("Tab");
    const shiftTab = { key: "Tab", shiftKey: true, defaultPrevented: false, preventDefault: vi.fn() };
    [...windowListeners.get("keydown") ?? []].forEach(listener => listener(shiftTab));
    expect(tab.preventDefault).not.toHaveBeenCalled();
    expect(shiftTab.preventDefault).not.toHaveBeenCalled();
    expect(panel(runner, surface).props.hidden).toBe(false);
    for (const node of elements(group(runner, surface))) {
      expect(node.props.role ?? "").not.toMatch(/^(menu|menubar|menuitem)$/);
      expect(node.props.tabIndex).toBeUndefined();
    }
  });

  it.each(["desktop", "mobile"] as const)("closes %s on Escape and restores its disclosure button focus", surface => {
    const runner = openPartners(new HookRunner().render(), surface);
    const focus = disclosure(runner, surface).props.ref.current.focus;
    const event = key("Escape");
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
    runner.render();
    expect(panel(runner, surface).props.hidden).toBe(true);
    if (surface === "mobile") {
      expect(hamburger(runner).props["aria-expanded"]).toBe(true);
      const hamburgerFocus = hamburger(runner).props.ref.current.focus;
      key("Escape"); runner.render();
      expect(hamburgerFocus).toHaveBeenCalledOnce();
      expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    }
  });

  it.each(["desktop", "mobile"] as const)("closes %s only for an outside pointer, without stealing focus", surface => {
    const runner = openPartners(new HookRunner().render(), surface);
    const focus = disclosure(runner, surface).props.ref.current.focus;
    pointer(new TestNode(group(runner, surface).props.ref.current));
    runner.render();
    expect(panel(runner, surface).props.hidden).toBe(false);
    pointer(new TestNode()); runner.render();
    expect(panel(runner, surface).props.hidden).toBe(true);
    expect(focus).not.toHaveBeenCalled();
    expect(documentListeners.get("pointerdown")?.size).toBe(0);
  });

  it.each(["desktop", "mobile"] as const)("retains %s focus inside, then closes for outside or lost focus", surface => {
    const runner = openPartners(new HookRunner().render(), surface);
    let container = group(runner, surface);
    container.props.onBlur({ currentTarget: container.props.ref.current, relatedTarget: new TestNode(container.props.ref.current) });
    runner.render();
    expect(panel(runner, surface).props.hidden).toBe(false);
    container = group(runner, surface);
    container.props.onBlur({ currentTarget: container.props.ref.current, relatedTarget: new TestNode() });
    runner.render();
    expect(panel(runner, surface).props.hidden).toBe(true);
    openPartners(runner, surface);
    container = group(runner, surface);
    container.props.onBlur({ currentTarget: container.props.ref.current, relatedTarget: null });
    runner.render();
    expect(panel(runner, surface).props.hidden).toBe(true);
  });

  it.each(["desktop", "mobile"] as const)("closes %s and the hamburger on a route change", surface => {
    const runner = openPartners(new HookRunner().render(), surface);
    mocks.route = "/us/partners/businesses-organizations/employers/";
    runner.render();
    expect(panel(runner, surface).props.hidden).toBe(true);
    expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    const current = elements(panel(runner, surface)).find(e => e.type === "a" && e.props.href === mocks.route)!;
    expect(current.props["aria-current"]).toBe("page");
    expect(windowListeners.get("keydown")?.size).toBe(0);
    expect(documentListeners.get("pointerdown")?.size).toBe(0);
  });

  it.each(["desktop", "mobile"] as const)("closes %s for every hub, category and child link", surface => {
    const runner = new HookRunner().render();
    for (const href of partnerHrefs) {
      openPartners(runner, surface);
      const link = elements(group(runner, surface)).find(e => e.type === "a" && e.props.href === href)!;
      click(runner, link);
      expect(panel(runner, surface).props.hidden).toBe(true);
      expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    }
  });

  it("preserves core destinations, branding, U.S. return and both region selectors", () => {
    const runner = new HookRunner().render();
    const nodes = elements(runner.tree);
    const hrefs = nodes.filter(e => e.type === "a").map(e => e.props.href);
    for (const href of ["/us/", "/us/benefit-plan/", "/us/pricing/", "/us/compare-dental-costs/", "/us/download/", "/us/how-it-works/", "/us/faqs/", "/?view=app", US_BENEFITS_LOGIN_URL]) expect(hrefs).toContain(href);
    expect(nodes.filter(e => e.type === RegionSelector)).toHaveLength(2);
    expect(nodes.find(e => e.props.className === "us-brand")?.props.href).toBe("/us/");
    expect(nodes.find(e => e.type === "img")?.props).toMatchObject({ src: "/images/logo.png", alt: "DentaSmart", width: "178", height: "50" });
    expect(nodes.some(e => e.type === "span" && e.props.children === "Better Teeth. Lower Costs")).toBe(true);
    expect(nodes.some(e => e.type === "a" && e.props.children === "Calculator")).toBe(true);
    expect(nodes.some(e => e.type === "a" && e.props.children === "Download app")).toBe(true);
  });

  it("scopes opaque, three-column desktop styles and preserves responsive header safety", () => {
    const css = readFileSync(new URL("../client/src/components/us/UsPartnerNavigation.css", import.meta.url), "utf8");
    expect(css).toContain(".us-experience .us-header .us-partner-panel");
    expect(css).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(css).toContain("background: #fff");
    expect(css).toContain("flex-wrap: nowrap");
    expect(css).toContain("white-space: normal");
    expect(css).toContain("prefers-reduced-motion: no-preference");
    expect(css).toContain("@media (max-width: 1439px)");
    expect(css).toContain("@media (min-width: 1440px)");
    expect(css).toContain(".us-mobile-navigation:not([hidden])");
    expect(css).toContain("display: block !important");
    expect(css).not.toMatch(/us-partner-(?:group|item)-description/);
  });
});
