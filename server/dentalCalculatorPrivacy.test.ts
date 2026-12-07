import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { isDentalCalculatorPath, isEmailUnsubscribePath } from "../shared/privacyRoutes";
import { canTrackCurrentPath } from "../client/src/lib/consent";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("Dental calculator local-only privacy boundary", () => {
  it.each([
    "/us/compare-dental-costs", "/us/compare-dental-costs/",
    "/us/compare-dental-costs/#scenario=care-assumptions", "/us/compare-dental-costs/?utm_source=search",
  ])("excludes the exact calculator route %s", path => {
    expect(isDentalCalculatorPath(path)).toBe(true);
  });

  it.each(["/", "/us/", "/us/pricing/", "/us/compare-dental-costs/extra", "/us/compare-dental-costs-other"])("does not extend the exclusion to %s", path => {
    expect(isDentalCalculatorPath(path)).toBe(false);
  });

  it("preserves the original unsubscribe route exclusion independently", () => {
    expect(isEmailUnsubscribePath("/email/unsubscribe/private-token")).toBe(true);
    expect(isEmailUnsubscribePath("/us/compare-dental-costs/")).toBe(false);
  });

  it("blocks all calculator events even with analytics and marketing consent already accepted", () => {
    vi.stubGlobal("window", { location: { pathname: "/us/compare-dental-costs/" } });
    try { expect(canTrackCurrentPath()).toBe(false); } finally { vi.unstubAllGlobals(); }
  });

  it("keeps ordinary website routes eligible for their existing consent checks", () => {
    vi.stubGlobal("window", { location: { pathname: "/us/pricing/" } });
    try { expect(canTrackCurrentPath()).toBe(true); } finally { vi.unstubAllGlobals(); }
  });

  it("never instantiates the visitor SDK on a fresh calculator document", () => {
    const html = source("client/index.html");
    const bootstrap = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
    expect(bootstrap).toBeTruthy();
    const createElement = vi.fn();
    const window = { location: { pathname: "/us/compare-dental-costs/" } };
    vm.runInNewContext(bootstrap!, { window, document: { createElement } });
    expect(createElement).not.toHaveBeenCalled();
    expect(window).not.toHaveProperty("origami");
    expect(html).toMatch(/<template id="dentasmart-visitor-script">[\s\S]*?src="\/_ov\/o\.js"[\s\S]*?<\/template>/);
  });

  it("preserves the existing pending-consent visitor loader outside the calculator", () => {
    const bootstrap = source("client/index.html").match(/<script>\s*([\s\S]*?)<\/script>/)![1];
    const attrs = [
      { name: "src", value: "/_ov/o.js" }, { name: "data-consent", value: "pending" },
      { name: "data-endpoint", value: "/_ov" }, { name: "data-dentasmart-active-origami", value: "" },
    ];
    const appended: unknown[] = [];
    const copied: Record<string, string> = {};
    const window: Record<string, unknown> = { location: { pathname: "/us/pricing/" } };
    vm.runInNewContext(bootstrap, { window, document: {
      getElementById: () => ({ content: { querySelector: () => ({ attributes: attrs }) } }),
      createElement: () => ({ setAttribute: (key: string, value: string) => { copied[key] = value; } }),
      body: { appendChild: (item: unknown) => { appended.push(item); } },
    } });
    expect(window.origami).toBeTypeOf("function");
    expect(copied.src).toBe("/_ov/o.js");
    expect(copied["data-consent"]).toBe("pending");
    expect(appended).toHaveLength(1);
  });

  it("uses a fresh document instead of assuming removed SDK scripts remove their listeners", () => {
    const hook = source("client/src/hooks/usePageTracking.ts");
    expect(hook).toContain("isDentalCalculatorPath(location)");
    expect(hook).toContain("isDentalCalculatorPath(previous)");
    expect(hook).toContain("window.location.reload()");
    const analytics = source("client/src/lib/analytics.ts");
    expect(analytics).toContain("isEmailUnsubscribePath(path) || isDentalCalculatorPath(path)");
    expect(analytics).toContain("!canTrackCurrentPath()");
  });
});
