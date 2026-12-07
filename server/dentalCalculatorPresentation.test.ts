import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Results } from "../client/src/components/us/calculator/Results";
import { calculateScenario, createDefaultScenario } from "../shared/dentalCalculator";
import { UNPRICED_INSURANCE_CANDIDATES } from "../shared/dentalCalculator/data";

function rendered(selectedOptionId = "benefit", ai = false) {
  const scenario = createDefaultScenario();
  scenario.growth = { premiumPercent: 0, treatmentPercent: 0, membershipPercent: 0, capPercent: 0 };
  scenario.aiWhatIf.enabled = ai;
  const base = calculateScenario(scenario);
  return renderToStaticMarkup(createElement(Results, {
    scenario, base, whatIf: ai ? calculateScenario(scenario, "aiWhatIf") : null,
    view: { screen: "comparison", selectedOptionId, perspective: "member" },
    onView: () => undefined, update: () => undefined, manual: true, onAutomatic: () => undefined,
  }));
}
function hero(html: string) { return html.match(/<section[^>]*data-testid="calculator-results"[\s\S]*?<\/section>/)?.[0] ?? ""; }
function planning(html: string) { return html.split("Five-year planning")[1]?.split("</details>")[0] ?? ""; }

describe("calculator public comparison presentation", () => {
  it("surfaces six named unpriced candidates outside priced option selectors", () => {
    const html = rendered();
    expect(html).toContain("Six additional insurance candidates need matching quotes");
    for (const candidate of UNPRICED_INSURANCE_CANDIDATES) {
      expect(html).toContain(candidate.engineConfig.name);
      expect(html).not.toContain(`value="insurance:${candidate.id}"`);
    }
    expect(html).toContain("Unknown prices and benefits have not been turned into zero");
  });
  it("shows dated research and the exact-policy limitations beside the register", () => {
    const html = rendered();
    expect(html).toContain("Ten priced illustrations");
    expect(html).toContain("December 6 Eastern / December 7 UTC, 2026");
    expect(html).toContain("not an exact conversion of 90 days");
    expect(html).toContain("rolling service intervals");
    expect(html).toContain("separate out-of-network preventive deductibles");
  });
  it("retains unmatched illustration costs without available-offer annual or five-year savings", () => {
    const html = rendered("insurance:cigna", true);
    expect(hero(html)).toContain("Check inputs before comparing savings");
    expect(hero(html)).toContain("matching local quote and policy details are needed");
    expect(hero(html)).not.toContain("Estimated annual savings");
    expect(planning(html)).toContain("Cannot compare yet");
    expect(planning(html)).not.toContain("$270.00");
  });
  it("preserves independent routine household savings and five-year totals for an eligible benefits route", () => {
    const html = rendered();
    expect(hero(html)).toContain("Estimated annual savings");
    expect(hero(html)).toContain("$127");
    const five = planning(html);
    expect(five).toContain("$2,550.00");
    expect(five).toContain("$1,915.00");
    expect(five).toContain("$635.00");
    expect(five).not.toContain("Cannot compare yet");
  });
});
