import * as React from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { US_BENEFITS_LOGIN_URL } from "../shared/usBenefits";
import { US_CUSTOMER_GROUPS, US_PARTNER_GROUPS } from "../shared/usPartnerPages";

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
function hamburger(runner: HookRunner) {
  return find(runner, e => e.type === "button" && e.props["aria-controls"] === "us-mobile-navigation");
}
function click(runner: HookRunner, element: Element) {
  element.props.onClick();
  return runner.render();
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

const mainLinks = [
  { href: "/us/benefit-plan/", label: "Benefits Plan" },
  { href: "/us/pricing/", label: "Pricing" },
  { href: "/us/compare-dental-costs/", label: "Calculator" },
  { href: "/?view=app", label: "Personal AI Dentist" },
  { href: "/us/partners/businesses-organizations/", label: "For businesses" },
  { href: "/us/partners/", label: "Partners" },
];
const expectedGroups = [
  { href: "/us/partners/businesses-organizations/", children: ["employers", "self-funded-employers", "associations", "unions"] },
  { href: "/us/partners/brokers-consultants/", children: ["brokers", "consultants"] },
  { href: "/us/partners/dentists-dsos/", children: ["dental-clinics", "dsos"] },
];
const contracts = [
  { kind: "benefits", hub: "/us/benefit-plan/", label: "Benefits Plan", pages: "Benefits Plan pages", groups: [], labels: ["How it works", "FAQs", "Download app"], hrefs: ["/us/how-it-works/", "/us/faqs/", "/us/download/"] },
  { kind: "customer", hub: "/us/partners/businesses-organizations/", label: "For businesses", pages: "business and organization pages", groups: US_CUSTOMER_GROUPS, labels: ["Employers", "Self-funded employers", "Associations", "Unions"], hrefs: expectedGroups.slice(0, 1).flatMap(g => g.children.map(slug => `${g.href}${slug}/`)) },
  { kind: "partner", hub: "/us/partners/", label: "Partners", pages: "partner pages", groups: US_PARTNER_GROUPS, labels: ["Brokers & consultants", "Brokers", "Consultants", "Dentists & DSOs", "Dental clinics", "DSOs"], hrefs: expectedGroups.slice(1).flatMap(g => [g.href, ...g.children.map(slug => `${g.href}${slug}/`)]) },
] as const;
const cases = contracts.flatMap(contract => (["desktop", "mobile"] as const).map(surface => ({ ...contract, surface })));
function mainNavigation(runner: HookRunner, surface: Surface) {
  return find(runner, e => e.type === "nav" && e.props["aria-label"] === (surface === "desktop" ? "U.S. main navigation" : "U.S. mobile navigation"));
}
function disclosureParts(runner: HookRunner, kind: string, surface: Surface) {
  const button = find(runner, e => e.type === "button" && e.props["aria-controls"] === `us-${kind}-pages-${surface}`);
  const content = find(runner, e => e.props.id === `us-${kind}-pages-${surface}`);
  const container = find(runner, e => e.props.className === `us-partner-navigation us-partner-navigation-${surface} us-disclosure-${kind}`);
  return { button, content, container };
}
function openDisclosure(runner: HookRunner, kind: string, surface: Surface) {
  if (surface === "mobile" && !hamburger(runner).props["aria-expanded"]) click(runner, hamburger(runner));
  click(runner, disclosureParts(runner, kind, surface).button);
  return runner;
}
function topLinks(tree: React.ReactNode): Element[] {
  return React.Children.toArray(tree).flatMap(child => {
    if (!React.isValidElement<Record<string, any>>(child) || child.props.className === "us-partner-panel") return [];
    return child.type === "a" ? [child] : topLinks(child.props.children);
  });
}

describe("compact U.S. customer and partner navigation", () => {
  it("separates four customers from four partners and retains all eight exact audience routes", () => {
    expect(US_CUSTOMER_GROUPS.map(g => g.title)).toEqual(["Businesses & organizations"]);
    expect(US_PARTNER_GROUPS.map(g => g.title)).toEqual(["Brokers & consultants", "Dentists & DSOs"]);
    expect([...US_CUSTOMER_GROUPS, ...US_PARTNER_GROUPS].map(g => ({ href: g.href, children: g.items.map(item => item.href) }))).toEqual(expectedGroups.map(g => ({ href: g.href, children: g.children.map(slug => `${g.href}${slug}/`) })));
    expect(US_CUSTOMER_GROUPS.flatMap(g => g.items)).toHaveLength(4);
    expect(US_PARTNER_GROUPS.flatMap(g => g.items)).toHaveLength(4);
    expect(JSON.stringify(US_PARTNER_GROUPS)).not.toMatch(/businesses-organizations|individuals|families|\/us\/benefit-plan\//i);
  });

  it.each(["desktop", "mobile"] as const)("has six concise top-level %s destinations and useful Benefits Plan links", surface => {
    const runner = new HookRunner().render();
    const links = topLinks(mainNavigation(runner, surface)).filter(e => e.props.href !== "/us/" && !e.props.className?.split(" ").includes("us-button"));
    expect(links.map(e => ({ href: e.props.href, label: text(e.props.children) }))).toEqual(mainLinks);
    const htmlText = text(runner.tree);
    expect(htmlText).not.toMatch(/Explore App|Explore the app website/i);
    expect(htmlText).toContain("Personal AI Dentist");
    expect(elements(runner.tree).filter(e => e.props.className?.split(" ").includes("us-nav-shell"))).toHaveLength(1);
    expect(elements(runner.tree).filter(e => e.type === "nav")).toHaveLength(2);
  });

  it.each(mainLinks)("marks $label current in both top-level menus", ({ href }) => {
    mocks.route = href;
    const runner = new HookRunner().render();
    for (const surface of ["desktop", "mobile"] as const) {
      expect(topLinks(mainNavigation(runner, surface)).find(e => e.props.href === href)?.props["aria-current"]).toBe("page");
    }
  });

  it.each(cases)("renders concise $kind labels on $surface without descriptions", ({ kind, surface, labels, hrefs, groups }) => {
    const runner = new HookRunner().render();
    const { content } = disclosureParts(runner, kind, surface);
    const nodes = elements(content);
    expect(nodes.filter(e => e.type === "a").map(e => text(e.props.children))).toEqual(labels);
    expect(nodes.filter(e => e.type === "a").map(e => e.props.href)).toEqual(hrefs);
    expect(nodes.filter(e => e.type === "p")).toHaveLength(0);
    expect(nodes.filter(e => e.type === "section")).toHaveLength(groups.length);
    if (kind === "customer") expect(nodes.filter(e => e.type === "h2").map(e => text(e.props.children))).toEqual(["Businesses & organizations"]);
    for (const category of groups) {
      expect(category.description.length).toBeGreaterThan(0);
      expect(text(content)).not.toContain(category.description);
      for (const item of category.items) {
        expect(item.description.length).toBeGreaterThan(0);
        expect(text(content)).not.toContain(item.description);
      }
    }
  });

  it.each(cases)("keeps the $kind hub independent of an accessible $surface disclosure", ({ kind, surface, hub, label, pages }) => {
    const runner = new HookRunner().render();
    const { button, content, container } = disclosureParts(runner, kind, surface);
    expect(button.type).toBe("button");
    expect(button.props.type).toBe("button");
    expect(button.props["aria-label"]).toBe(`Open ${pages}`);
    expect(button.props["aria-expanded"]).toBe(false);
    expect(button.props["aria-controls"]).toBe(content.props.id);
    expect(content.props.hidden).toBe(true);
    const link = topLinks(container).find(e => e.props.href === hub)!;
    expect(text(link)).toBe(label);
    expect(link.props["aria-expanded"]).toBeUndefined();
    openDisclosure(runner, kind, surface);
    expect(disclosureParts(runner, kind, surface).button.props["aria-label"]).toBe(`Close ${pages}`);
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(false);
    click(runner, disclosureParts(runner, kind, surface).button);
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
  });

  it.each(cases)("keeps native Tab/Shift+Tab for $kind on $surface", ({ kind, surface }) => {
    const runner = openDisclosure(new HookRunner().render(), kind, surface);
    const tab = key("Tab");
    const shiftTab = { key: "Tab", shiftKey: true, defaultPrevented: false, preventDefault: vi.fn() };
    [...windowListeners.get("keydown") ?? []].forEach(listener => listener(shiftTab));
    expect(tab.preventDefault).not.toHaveBeenCalled();
    expect(shiftTab.preventDefault).not.toHaveBeenCalled();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(false);
    for (const node of elements(disclosureParts(runner, kind, surface).container)) {
      expect(node.props.role ?? "").not.toMatch(/^(menu|menubar|menuitem)$/);
      expect(node.props.tabIndex).toBeUndefined();
    }
  });

  it.each(cases)("closes $kind on $surface Escape and restores focus, then closes mobile navigation", ({ kind, surface }) => {
    const runner = openDisclosure(new HookRunner().render(), kind, surface);
    const focus = disclosureParts(runner, kind, surface).button.props.ref.current.focus;
    const event = key("Escape");
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(focus).toHaveBeenCalledOnce();
    runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
    if (surface === "mobile") {
      expect(hamburger(runner).props["aria-expanded"]).toBe(true);
      const hamburgerFocus = hamburger(runner).props.ref.current.focus;
      key("Escape"); runner.render();
      expect(hamburgerFocus).toHaveBeenCalledOnce();
      expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    }
  });

  it.each(cases)("closes $kind on $surface only for outside pointers, without stealing focus", ({ kind, surface }) => {
    const runner = openDisclosure(new HookRunner().render(), kind, surface);
    const { button, container } = disclosureParts(runner, kind, surface);
    const focus = button.props.ref.current.focus;
    pointer(new TestNode(container.props.ref.current)); runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(false);
    pointer(new TestNode()); runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
    expect(focus).not.toHaveBeenCalled();
    expect(documentListeners.get("pointerdown")?.size).toBe(0);
  });

  it.each(cases)("retains $kind focus inside on $surface, then closes on lost/outside focus", ({ kind, surface }) => {
    const runner = openDisclosure(new HookRunner().render(), kind, surface);
    let { container } = disclosureParts(runner, kind, surface);
    container.props.onBlur({ currentTarget: container.props.ref.current, relatedTarget: new TestNode(container.props.ref.current) }); runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(false);
    container = disclosureParts(runner, kind, surface).container;
    container.props.onBlur({ currentTarget: container.props.ref.current, relatedTarget: new TestNode() }); runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
    openDisclosure(runner, kind, surface);
    container = disclosureParts(runner, kind, surface).container;
    container.props.onBlur({ currentTarget: container.props.ref.current, relatedTarget: null }); runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
  });

  it.each(cases)("closes $kind on $surface from every main, hub, category and child link", ({ kind, surface, hub, hrefs }) => {
    const runner = new HookRunner().render();
    for (const href of [...mainLinks.map(link => link.href), hub, ...hrefs]) {
      openDisclosure(runner, kind, surface);
      const link = elements(mainNavigation(runner, surface)).find(e => e.type === "a" && e.props.href === href)!;
      click(runner, link);
      expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
      expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    }
  });

  it.each(cases)("closes $kind on $surface on route change and marks the destination current", ({ kind, surface, hrefs }) => {
    const runner = openDisclosure(new HookRunner().render(), kind, surface);
    mocks.route = hrefs[hrefs.length - 1]; runner.render();
    expect(disclosureParts(runner, kind, surface).content.props.hidden).toBe(true);
    expect(hamburger(runner).props["aria-expanded"]).toBe(false);
    const current = elements(disclosureParts(runner, kind, surface).content).find(e => e.type === "a" && e.props.href === mocks.route)!;
    expect(current.props["aria-current"]).toBe("page");
    expect(windowListeners.get("keydown")?.size).toBe(0);
    expect(documentListeners.get("pointerdown")?.size).toBe(0);
  });

  it.each(["desktop", "mobile"] as const)("opens only one %s disclosure at a time", surface => {
    const runner = new HookRunner().render();
    for (const contract of contracts) {
      openDisclosure(runner, contract.kind, surface);
      for (const other of cases) expect(disclosureParts(runner, other.kind, other.surface).content.props.hidden).toBe(other.kind !== contract.kind || other.surface !== surface);
    }
  });

  it("keeps every mobile destination unique, with no customer links inside Partners", () => {
    const runner = new HookRunner().render();
    const hrefs = elements(mainNavigation(runner, "mobile")).filter(e => e.type === "a" && !e.props.className?.split(" ").includes("us-button")).map(e => e.props.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    const cta = elements(mainNavigation(runner, "mobile")).find(e => e.props.className?.split(" ").includes("us-button"));
    expect(cta?.props.href).toBe("/us/pricing/");
    expect(text(cta?.props.children)).toContain("Explore Dental Benefits Plan");
    expect(text(disclosureParts(runner, "partner", "mobile").content)).not.toMatch(/Employers|Associations|Unions|Businesses/);
  });

  it("preserves branding, U.S. return, calculator, download and both region selectors", () => {
    const runner = new HookRunner().render();
    const nodes = elements(runner.tree);
    const hrefs = nodes.filter(e => e.type === "a").map(e => e.props.href);
    for (const href of ["/us/", "/us/benefit-plan/", "/us/pricing/", "/us/compare-dental-costs/", "/us/download/", "/us/how-it-works/", "/us/faqs/", "/?view=app"]) expect(hrefs).toContain(href);
    expect(nodes.filter(e => e.type === RegionSelector)).toHaveLength(2);
    expect(nodes.find(e => e.props.className === "us-brand")?.props.href).toBe("/us/");
    expect(nodes.find(e => e.type === "img")?.props).toMatchObject({ src: "/images/logo.png", alt: "DentaSmart", width: "178", height: "50" });
    expect(nodes.some(e => e.type === "span" && e.props.children === "Better Teeth. Lower Costs")).toBe(true);
    expect(nodes.some(e => e.type === "a" && e.props.children === "Calculator")).toBe(true);
    expect(nodes.some(e => e.type === "a" && e.props.children === "Download app")).toBe(true);
  });

  it("scopes opaque two-column partner/compact customer styles and responsive header safety", () => {
    const css = readFileSync(new URL("../client/src/components/us/UsPartnerNavigation.css", import.meta.url), "utf8");
    for (const fragment of [".us-experience .us-header .us-partner-panel", "grid-template-columns: repeat(2, minmax(0, 1fr))", "grid-template-columns: minmax(0, 1fr)", "background: #fff", "flex-wrap: nowrap", "white-space: normal", "prefers-reduced-motion: no-preference", "@media (max-width: 1439px)", "@media (min-width: 1440px)", ".us-mobile-navigation:not([hidden])", "display: block !important"]) expect(css).toContain(fragment);
    expect(css).not.toMatch(/us-partner-(?:group|item)-description/);
  });
});
