import vm from "node:vm";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getBenefitsCheckoutLink } from "../shared/checkoutLinks";

const runtime = readFileSync(resolve(process.env.QA_ROOT || process.cwd(), "client/src/pages/us/redesignRuntime.js"), "utf8");
function section(start: string, end: string) {
  const from = runtime.indexOf(start), to = runtime.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`Missing runtime section: ${start}`);
  return runtime.slice(from, to);
}

// Execute the real functions and event registrations. DOM/rate population are
// stubs: this suite tests synchronous invalidation, not a rendered/build UI.
function quoteHarness(pending = false) {
  const fields = new Map<string, any>();
  const field = (key: string) => {
    if (!fields.has(key)) fields.set(key, {
      value: "", tagName: "INPUT", dataset: {}, focus() {},
      hasAttribute(name: string) { return name === `data-${key}`; },
      closest() { return null; },
    });
    return fields.get(key);
  };
  field("quote").value = "700";
  field("member").value = "480";
  field("needs").value = "filling";
  field("area").value = "0";
  const buttons = [{}, {}];
  const listeners = new Map<string, (event: any) => void>();
  const calls: Array<{ operation: string; quote: string; member: string; args: any[] }> = [];
  const record = (operation: string, ...args: any[]) => calls.push({ operation, quote: field("quote").value, member: field("member").value, args });
  const root = {};
  const context = vm.createContext({
    root, family: false, selected: { key: "same-plan" }, pins: new Map([["same-plan", {}]]),
    $: field, $v: (key: string) => field(key).value,
    write: (key: string, value: any) => { field(key).value = String(value); },
    all: (key: string) => key === "person" ? buttons : [],
    __setHandler: (target: any, name: string, callback: any) => { target[name] = callback; },
    __listen: (_target: any, event: string, callback: any) => { listeners.set(event, callback); },
    demographics: () => record("demographics"), preset: () => record("preset"),
    populate: (...args: any[]) => { record(pending ? "pending-populate" : "populate", ...args); },
    geography: () => record("geography"), load: () => record("load"), update: () => record("update"),
    people: () => ["Adult 1", "Adult 2", "Child 1", "Child 2"],
    options() {}, choose() {}, usePlan: () => record("usePlan"), addService() {}, fees: [], mode: "quotes", customRate: false, rulesEdited: false,
    rememberCheckoutSelection: () => record("rememberCheckoutSelection"),
  });
  vm.runInContext(section(" function clearCareQuotes()", ' __setHandler($("print")'), context);
  return { field, buttons: buttons as any[], listeners, calls, context };
}

describe("redesign annual care quote invalidation", () => {
  it.each([
    ["Individual to Family", (h: ReturnType<typeof quoteHarness>) => h.buttons[1].onclick()],
    ["Family to Individual", (h: ReturnType<typeof quoteHarness>) => { vm.runInContext("family=true", h.context); h.buttons[0].onclick(); }],
    ["family composition", (h: ReturnType<typeof quoteHarness>) => h.field("family").onchange()],
    ["adult age", (h: ReturnType<typeof quoteHarness>) => h.field("age").onchange()],
    ["year", (h: ReturnType<typeof quoteHarness>) => h.field("year").onchange()],
    ["state", (h: ReturnType<typeof quoteHarness>) => h.field("state").onchange()],
    ["county", (h: ReturnType<typeof quoteHarness>) => h.field("county").onchange()],
    ["rate area", (h: ReturnType<typeof quoteHarness>) => h.field("area").onchange()],
    ["child age input", (h: ReturnType<typeof quoteHarness>) => h.listeners.get("input")!({ target: h.field("child-age") })],
    ["child age change", (h: ReturnType<typeof quoteHarness>) => h.listeners.get("change")!({ target: h.field("child-age") })],
  ])("clears both actual quote selectors before recalculation on %s", (_name, trigger) => {
    const h = quoteHarness();
    trigger(h);
    expect(h.field("quote").value).toBe("");
    expect(h.field("member").value).toBe("");
    expect(h.calls.length).toBeGreaterThan(0);
    for (const call of h.calls) expect([call.quote, call.member]).toEqual(["", ""]);
  });

  it("clears quotes even when plan population is pending or the plan key stays the same", () => {
    const h = quoteHarness(true);
    h.field("age").onchange();
    expect(h.calls.at(-1)).toEqual({ operation: "pending-populate", quote: "", member: "", args: ["same-plan", "0"] });
  });

  it("does not rebuild itemized care on adult or child age changes", () => {
    const h = quoteHarness();
    h.field("age").onchange();
    h.listeners.get("input")!({ target: h.field("child-age") });
    expect(h.calls.some(call => call.operation === "preset")).toBe(false);
    expect(h.field("needs").value).toBe("filling");
  });

  it("keeps the existing composition-change preset behavior", () => {
    const h = quoteHarness();
    h.field("family").onchange();
    expect(h.calls.filter(call => call.operation === "preset")).toHaveLength(1);
  });

  it("retains quotes on a no-op household selection and unrelated care edits", () => {
    const h = quoteHarness();
    h.buttons[0].onclick();
    h.listeners.get("input")!({ target: h.field("sponsor") });
    expect(h.field("quote").value).toBe("700");
    expect(h.field("member").value).toBe("480");
    expect(h.calls.map(call => call.operation)).toEqual(["update"]);
  });
});

function pricingHarness(search: string) {
  const radio: Record<string, any> = {};
  let active = "monthly";
  for (const billing of ["monthly", "yearly"]) radio[billing] = {
    value: billing,
    get checked() { return active === billing; },
    set checked(value: boolean) { if (value) active = billing; },
  };
  const cardFields = new Map<string, any>();
  let destination = "https://dentasmart.ai/us/join/?plan=family&billing=monthly";
  const anchor = {
    attributes: new Map<string, string>(),
    setAttribute(name: string, value: string) { this.attributes.set(name, value); },
    hasAttribute() { return false; },
    get href() { return destination; },
    set href(value: string) { destination = new URL(value, "https://dentasmart.ai/").href; },
  };
  const card = {
    dataset: { planCard: "family", monthly: "30", yearly: "300" },
    querySelector(selector: string) {
      if (!cardFields.has(selector)) cardFields.set(selector, selector === "[data-plan-link]"
        ? anchor
        : { textContent: "" });
      return cardFields.get(selector);
    },
  };
  const picker = { hidden: true, querySelector: (selector: string) => selector === ":checked" ? radio[active] : radio[selector.match(/value="(monthly|yearly)"/)![1]] };
  const note = { textContent: "Billed monthly" };
  const pricing = {
    dataset: {} as Record<string, string>,
    querySelector: (selector: string) => selector === "[data-billing-picker]" ? picker : note,
    querySelectorAll: () => [card],
  };
  const initial: string[] = [];
  const listeners = new Map<string, (event: any) => void>();
  const location = { search, href: "https://dentasmart.ai/us/pricing/" + search };
  const context = vm.createContext({
    location, URL, URLSearchParams, getBenefitsCheckoutLink,
    window: { history: { pushState(_state: unknown, _title: string, url: string) {
      location.href = new URL(url, location.href).href;
      location.search = new URL(location.href).search;
    } } },
    money: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 0 }),
    offerMoney: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }), offerMultiplier: 0.75,
    document: { querySelectorAll: () => [pricing] },
    __listen: (_target: any, event: string, callback: any) => {
      if (event === "pageshow") initial.push(card.querySelector("[data-plan-price]").textContent);
      listeners.set(event, callback);
    },
  });
  vm.runInContext(section("function bindCheckout(", "function __cleanup("), context);
  vm.runInContext(section("function showBilling(", "const joinSummary ="), context);
  return { radio, card, note, initial, listeners };
}

describe("redesign billing query and Change plan adapter", () => {
  it.each([
    ["?billing=yearly", "yearly", "$300"],
    ["?billing=monthly", "monthly", "$30"],
    ["?billing=invalid", "monthly", "$30"],
    ["", "monthly", "$30"],
  ])("renders correct pricing on the first sync for %s", (search, billing, price) => {
    const h = pricingHarness(search);
    expect(h.radio[billing].checked).toBe(true);
    expect(h.initial).toEqual([price]);
    expect(h.card.querySelector("[data-plan-price]").textContent).toBe(price);
    expect(h.card.querySelector("[data-plan-link]").href).toBe(getBenefitsCheckoutLink("family", billing));
    expect(h.card.querySelector("[data-plan-link]").attributes.get("referrerpolicy")).toBe("no-referrer");
    expect(h.card.querySelector("[data-plan-link]").attributes.get("rel")).toBe("noreferrer");
    h.listeners.get("pageshow")!({});
    expect(h.card.querySelector("[data-plan-price]").textContent).toBe(price);
  });

  it("keeps the interactive billing control functional after query initialization", () => {
    const h = pricingHarness("?billing=yearly");
    h.radio.monthly.checked = true;
    h.listeners.get("change")!({ target: h.radio.monthly });
    expect(h.card.querySelector("[data-plan-price]").textContent).toBe("$30");
    expect(h.note.textContent).toBe("Billed monthly");
  });

  it.each(["individual", "family"])("preserves valid %s plan and billing, fragment, and no quote data", plan => {
    for (const billing of ["monthly", "yearly"]) {
      const link = { href: "https://dentasmart.ai/us/pricing/?quote=old#benefit-membership" };
      const search = `?plan=${plan}&billing=${billing}&quote=700&member=480&query=private`;
      vm.runInNewContext(section("// Keep the chosen billing cycle", "// Question panels"), {
        previousBilling: billing, location: { search }, URL, URLSearchParams,
        document: { querySelector: () => link },
      });
      expect(link.href).toBe(`/us/pricing/?plan=${plan}&billing=${billing}#benefit-membership`);
    }
  });

  it.each(["?plan=bogus&billing=yearly", "?plan=family&billing=bogus", "?plan=family", "?billing=yearly", ""])("ignores invalid or missing selection on Change plan: %s", search => {
    const link = { href: "https://dentasmart.ai/us/pricing/#benefit-membership" };
    vm.runInNewContext(section("// Keep the chosen billing cycle", "// Question panels"), {
      previousBilling: new URLSearchParams(search).get("billing"), location: { search }, URL, URLSearchParams,
      document: { querySelector: () => link },
    });
    expect(link.href).toBe("https://dentasmart.ai/us/pricing/#benefit-membership");
  });
});
