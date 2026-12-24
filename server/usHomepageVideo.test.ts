import vm from "node:vm";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getUsRedesignPage } from "../shared/usRedesign";
import { getBenefitsCheckoutLink } from "../shared/checkoutLinks";

const root = process.env.QA_ROOT || process.cwd();
const runtime = readFileSync(resolve(root, "client/src/pages/us/redesignRuntime.js"), "utf8");
const home = getUsRedesignPage("/us")!.html;

describe("approved homepage Short and preventive-visit study", () => {
  it("keeps the approved check-in point free of a product savings promise", () => {
    const hero = home.match(/<p class="hero-check">([\s\S]*?)<\/p>/)![1].replace(/<[^>]*>/g, "");
    expect(hero).toBe("Make regular oral-health check-ins a habit. Use Quick Check to review submitted mouth photos and compare your reports over time.");
    expect(hero).not.toMatch(/43%|save teeth|prevent disease/i);
  });
  it("uses the exact supplied video, local existing artwork and a no-script fallback", () => {
    expect(home).toContain('href="https://www.youtube.com/shorts/r3hr3qm84gQ"');
    expect(home).toContain('src="/us/assets/bill-keeps-care-waiting.jpg"');
    expect(existsSync(resolve(root, "client/public/us/assets/bill-keeps-care-waiting.jpg"))).toBe(true);
    expect(home).toContain('aria-describedby="home-video-privacy" hidden');
    expect(home).toContain("YouTube may collect viewing data");
    expect(home).not.toMatch(/<iframe|src="https:\/\/(?:www\.)?youtube|autoplay/i);
    expect(home).toContain("Better Teeth. Lower Costs.");
  });
  it("labels the precise 2019 comparison and its limitations independently of Quick Check", () => {
    const study = home.match(/<aside class="research">[\s\S]*?<\/aside>/)![0];
    for (const term of ["43%", "adult Medicaid", "2014–2018", "2019", "$263.22", "$464.08", "observational association", "not proof", "all six years", "spent more in total", "did not test Quick Check", "does not guarantee savings", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9303757/"]) expect(study).toContain(term);
    expect(study).not.toContain("40%");
  });
});

// Execute the actual runtime registrations; the small DOM double isolates
// browser/external navigation. Built-browser QA verifies native DOM behavior.
function videoHarness() {
  const events = new Map<any, Map<string, () => void>>();
  const resets: Array<() => void> = [];
  const play = { hidden: true, focusCount: 0, focus() { this.focusCount++; } };
  const close = { hidden: true, focusCount: 0, focus() { this.focusCount++; } };
  const poster = { hidden: false };
  const player = {
    hidden: true, firstChild: null as any,
    append(frame: any) { this.firstChild = frame; },
    replaceChildren() { this.firstChild = null; },
  };
  const nodes: Record<string, any> = { "[data-video-load]": play, "[data-video-close]": close, "[data-video-poster]": poster, "[data-video-player]": player };
  const video = { querySelector: (selector: string) => nodes[selector] };
  const from = runtime.indexOf('for (const video of root.querySelectorAll("[data-home-video]"))');
  const to = runtime.indexOf("// BEGIN PACKAGE SCRIPTS", from);
  if (from < 0 || to < 0) throw new Error("Video runtime boundary missing");
  const frames: any[] = [];
  vm.runInNewContext(runtime.slice(from, to), {
    root: { querySelectorAll: () => [video] }, __videoResets: resets,
    __document: { createElement: (tag: string) => { expect(tag).toBe("iframe"); const frame = {}; frames.push(frame); return frame; } },
    __listen: (target: any, type: string, callback: () => void) => { if (!events.has(target)) events.set(target, new Map()); events.get(target)!.set(type, callback); },
  });
  return { play, close, poster, player, resets, frames, clickPlay: () => events.get(play)!.get("click")!(), clickClose: () => events.get(close)!.get("click")!() };
}

describe("explicit player activation and lifecycle", () => {
  it("creates no iframe or external player until the play action", () => {
    const h = videoHarness();
    expect(h.play.hidden).toBe(false);
    expect(h.frames).toHaveLength(0);
    expect(h.player.hidden).toBe(true);
    h.clickPlay();
    expect(h.frames).toHaveLength(1);
    expect(h.player.firstChild.src).toBe("https://www.youtube-nocookie.com/embed/r3hr3qm84gQ?playsinline=1");
    expect(h.player.firstChild.title).toContain("The Bill Keeps Care Waiting");
    expect(h.player.firstChild.src).not.toContain("autoplay");
    expect(h.player.firstChild.referrerPolicy).toBe("strict-origin-when-cross-origin");
    expect(h.poster.hidden).toBe(true);
    expect(h.player.hidden).toBe(false);
    expect(h.close.hidden).toBe(false);
    expect(h.close.focusCount).toBe(1);
    h.clickPlay();
    expect(h.frames).toHaveLength(1);
  });
  it("closes and restores the poster/focus, and removes the player on root disposal", () => {
    const h = videoHarness(); h.clickPlay(); h.clickClose();
    expect(h.player.firstChild).toBeNull();
    expect(h.player.hidden).toBe(true);
    expect(h.poster.hidden).toBe(false);
    expect(h.close.hidden).toBe(true);
    expect(h.play.focusCount).toBe(1);
    h.clickPlay(); h.resets.forEach(reset => reset());
    expect(h.player.firstChild).toBeNull();
    expect(runtime).toContain("for (const reset of __videoResets) reset()");
  });
});

describe("pricing checkout matches billing changes", () => {
  it.each(["monthly", "yearly"])("binds the selected direct checkout on %s while updating prices", billing => {
    const attributes = new Map<string, string>();
    const link = { href: "https://subscription.dentasmart.ai/login", setAttribute: (name: string, value: string) => attributes.set(name, value) };
    const values = new Map<string, any>();
    const card = { dataset: { planCard: "individual", monthly: "15", yearly: "150" }, querySelector: (selector: string) => {
      if (selector === "[data-plan-link]") return link;
      if (!values.has(selector)) values.set(selector, { textContent: "" }); return values.get(selector);
    } };
    const pricing = { dataset: { monthlyNote: "Monthly" }, querySelectorAll: () => [card], querySelector: () => ({ textContent: "" }) };
    const from = runtime.indexOf("function showBilling(pricing, billing)");
    const to = runtime.indexOf("const previousBilling", from);
    const binder = runtime.slice(runtime.indexOf("function bindCheckout("), runtime.indexOf("function __cleanup("));
    vm.runInNewContext(binder + runtime.slice(from, to) + "showBilling(pricing, billing);", { pricing, billing, getBenefitsCheckoutLink, URL, money: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }), offerMoney: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }), offerMultiplier: 0.75 });
    expect(link.href).toBe(getBenefitsCheckoutLink("individual", billing));
    expect(attributes.get("rel")).toBe("noreferrer");
    expect(attributes.get("referrerpolicy")).toBe("no-referrer");
    expect(values.get("[data-plan-price]").textContent).toBe(billing === "yearly" ? "$150" : "$15");
  });
});
