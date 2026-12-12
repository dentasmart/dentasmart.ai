import { afterEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PDFDocument, PDFName, PDFDict } from "pdf-lib";
import { buildSavingsBridge, createDefaultScenario, SOURCE_REGISTER } from "../shared/dentalCalculator";
import type { CalculatorSnapshot, ComparisonRow } from "../shared/dentalCalculator/types";
import { createDocument, makeSnapshot } from "../client/src/lib/dentalCalculator/state";
import { csvCell, eligibilityNotes, exportCsv, exportSelection, fiveYearTotal, moneyText, YEAR_FIELDS } from "../client/src/lib/dentalCalculator/exports";
import { exportPdf } from "../client/src/lib/dentalCalculator/pdf";

const snapshot = (audience: "household" | "employer" = "household", whatIf = false) => {
  const input = createDefaultScenario(audience); input.benefitNetwork = "participating"; input.insuranceNetwork = "participating"; input.workforce.eligibilityConfirmed = true; input.aiWhatIf.enabled = whatIf;
  return makeSnapshot(createDocument(input, { selectedOptionId: audience === "employer" ? "benefit-budget" : "benefit", screen: "comparison" }), "2026-12-06T12:00:00.000Z");
};
/** Independent RFC4180 reader, including embedded newlines, to test actual cells rather than string fragments. */
function readCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) { if (char === '"') { if (input[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += char; }
    else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\r" && input[i + 1] === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; }
    else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("CSV field representation and formula safety", () => {
  it.each(["=1+2", "+SUM(A1)", "-1+2", "@SUM(A1)", "  =HYPERLINK(\"bad\")", "\t+1", "\n-2", "\r@SUM(A1)", "\uFEFF=1"])('neutralizes formula prefix in user text "%s"', text => { expect(csvCell(text).startsWith('"\'')).toBe(true); });
  it("does not corrupt real numeric negatives or ordinary text", () => { expect(csvCell(-1.25)).toBe('"-1.25"'); expect(csvCell("ordinary")).toBe('"ordinary"'); });
  it("escapes commas, quotes, CRLF and unicode in real parsed cells", () => {
    const value = 'A, B "quoted"\r\nsecond line café'; const output = readCsv(`${csvCell(value)},${csvCell(12.3456789)}\r\n`);
    expect(output).toEqual([[value, "12.3456789"]]);
  });
  it("marks missing totals distinctly from actual zero", () => { expect(csvCell(null)).toContain("Unknown / not priced"); expect(csvCell(0)).toBe('"0"'); expect(moneyText(null)).toBe("Unknown / not priced"); expect(moneyText(0)).toBe("$0.00"); });
  it("makes actual user policy text formula-safe and fully escaped", () => {
    const input = createDefaultScenario(); input.policyOverrides.cigna = { name: ' \t=HYPERLINK("bad","Name, test")' };
    const rows = readCsv(exportCsv(makeSnapshot(createDocument(input))));
    const name = rows.find(row => row[5] === "scenario.policyOverrides.cigna.name"); expect(name?.[6]).toBe('\' \t=HYPERLINK("bad","Name, test")');
  });
});

describe("CSV frozen engine parity", () => {
  it("labels monthly full-year totals as assumptions, not a commitment", () => {
    const input = createDefaultScenario(); input.benefitBilling = "monthly";
    const frozen = makeSnapshot(createDocument(input));
    const csv = exportCsv(frozen);
    const rows = readCsv(csv);
    expect(rows.find(row => row[5] === "planningPeriod")?.[6]).toBe("Each result assumes 12 months of use; monthly Benefit billing has no 12-month commitment");
    expect(eligibilityNotes(frozen).join(" ")).toContain("monthly with no 12-month commitment; comparisons assume 12 months of use");
    expect(csv).not.toMatch(/is a 12-month commitment|a 12-month commitment \(not month-to-month\)/);
  });

  it.each(["household", "employer"] as const)("exports every exact money field of every row and all five years for %s", audience => {
    const frozen = snapshot(audience, true); const rows = readCsv(exportCsv(frozen));
    expect(rows[0]).toHaveLength(10); expect(rows.every(row => row.length === 10)).toBe(true);
    const costRows = new Map(rows.filter(row => row[0] === "year_cost").map(row => [`${row[1]}/${row[2]}/${row[4]}/${row[5]}`, row]));
    for (const result of [frozen.base, frozen.whatIf!]) for (const option of result.rows) {
      expect(option.years).toHaveLength(5);
      for (const year of option.years) for (const { key } of YEAR_FIELDS) {
        const exported = costRows.get(`${result.caseType}/${option.id}/${year.year}/${key}`);
        expect(exported, `${audience}/${result.caseType}/${option.id}/${year.year}/${key}`).toBeDefined();
        expect(exported?.[6]).toBe(year[key] === null ? "Unknown / not priced" : String(year[key]));
      }
    }
  });
  it("includes metadata, geography, family, billing, funding, contributions, source dates and quantities", () => {
    const frozen = snapshot("employer"); const rows = readCsv(exportCsv(frozen));
    for (const field of ["documentVersion", "dataVersion", "createdAt", "currency", "scenario.country", "scenario.state", "scenario.workforce.familySize", "scenario.benefitBilling", "scenario.funding", "scenario.workforce.insuranceContributionIndividualPercent", "scenario.workforce.insuranceContributionFamilyPercent", "scenario.workforce.membershipContributionPercent"]) expect(rows.some(row => row[5] === field), field).toBe(true);
    expect(rows.some(row => row[0] === "procedure_quantity_fee" && row[5].endsWith(".quantity"))).toBe(true);
    expect(rows.some(row => row[0] === "claim_audit" && row[5].endsWith(".deductibleApplied"))).toBe(true);
    expect(rows.some(row => row[0] === "claim_audit" && row[5].endsWith(".capRoom"))).toBe(true);
    expect(rows.some(row => row[0] === "claim_audit" && row[5].endsWith(".cohortWeight"))).toBe(true);
    expect(rows.some(row => row[0] === "source" && row[5].endsWith(".checkedDate"))).toBe(true);
    expect(rows.some(row => row[0] === "policy_reference" && row[5] === "cap")).toBe(true);
    expect(rows.some(row => row[0] === "option" && row[5] === "limitRule")).toBe(true);
    expect(rows.some(row => row[0] === "payment")).toBe(true);
  });
  it("exports exact weighted allowance use and every independently priced five-year total", () => {
    const frozen = snapshot("employer"); const rows = readCsv(exportCsv(frozen));
    for (const option of frozen.base.rows) {
      for (const key of ["memberCost", "employerCost", "combinedCost"] as const) {
        const expected = option.years.some(year => !year.priced || year[key] === null) ? null : option.years.reduce((sum, year) => sum + year[key]!, 0);
        expect(fiveYearTotal(option, key)).toBe(expected);
        const exported = rows.find(row => row[0] === "five_year_total" && row[2] === option.id && row[5] === key);
        expect(exported?.[6]).toBe(expected === null ? "Unknown / not priced" : String(expected));
      }
    }
    const row = frozen.base.rows.find(row => row.id === "benefit-budget")!; const actual = row.years[0].careAllowanceUsed;
    const exported = rows.find(value => value[0] === "year_cost" && value[2] === row.id && Number(value[4]) === 1 && value[5] === "careAllowanceUsed");
    expect(exported?.[6]).toBe(String(actual)); expect(Number(exported?.[6])).toBe(actual);
  });
  it("keeps base/what-if cases explicit and recommendations/bridge authoritative", () => {
    const frozen = snapshot("employer", true); const rows = readCsv(exportCsv(frozen));
    const base = rows.find(row => row[0] === "case" && row[1] === "base"); const hypothetical = rows.find(row => row[0] === "case" && row[1] === "aiWhatIf");
    expect(base?.[6]).toBe("0"); expect(hypothetical?.[6]).toBe("10");
    const selected = exportSelection(frozen); expect(selected.bridge).toEqual(buildSavingsBridge(selected.before!, selected.after!));
    expect(rows.find(row => row[0] === "savings_bridge" && row[1] === "base" && row[5] === "combinedSavings")?.[6]).toBe(String(selected.bridge?.combinedSavings));
    expect(rows.some(row => row[0] === "recommendation" && row[1] === "base" && row[6] === frozen.base.recommendation.headline)).toBe(true);
  });
  it("represents ineligible/unknown costs without manufactured zeros", () => {
    const input = createDefaultScenario(); input.state = "WA"; const frozen = makeSnapshot(createDocument(input, { selectedOptionId: "benefit" }));
    const rows = readCsv(exportCsv(frozen)); expect(exportSelection(frozen).savings).toBeNull(); expect(exportSelection(frozen).headline).toBe("Check inputs before comparing savings");
    const benefit = rows.find(row => row[0] === "year_cost" && row[2] === "benefit" && row[5] === "memberCost"); expect(benefit?.[6]).toBe("Unknown / not priced"); expect(benefit?.[8]).toContain("ineligible");
  });
  it("does not turn a manually selected unmatched illustration into an export savings claim", () => {
    const frozen = makeSnapshot(createDocument(createDefaultScenario(), { selectedOptionId: "insurance:cigna", screen: "comparison" }));
    const selected = exportSelection(frozen);
    expect(selected.after?.priced).toBe(true); expect(selected.after?.availability).toBe("unmatched");
    expect(selected.savings).toBeNull(); expect(selected.bridge).toBeNull(); expect(selected.headline).toBe("Check inputs before comparing savings");
    const rows = readCsv(exportCsv(frozen));
    expect(rows.find(row => row[0] === "selected" && row[5] === "annualSavings")?.[6]).toBe("Unknown / not priced");
    expect(rows.some(row => row[0] === "year_cost" && row[2] === "insurance:cigna" && row[5] === "memberCost" && row[6] !== "Unknown / not priced")).toBe(true);
  });
  it("uses result totals even if a deliberately supplied result differs from input assumptions", () => {
    // Deliberate fixture proves no independent export engine math, not an acceptable production snapshot mutation.
    const input = JSON.parse(JSON.stringify(snapshot())) as CalculatorSnapshot;
    const benefit = input.base.rows.find(row => row.id === "benefit")!;
    benefit.years[0].memberCost = 9876.54321; benefit.years[0].combinedCost = 9876.54321; benefit.years[0].patientTreatment = 9726.54321;
    const rows = readCsv(exportCsv(input)); expect(rows.find(row => row[0] === "year_cost" && row[2] === "benefit" && row[4] === "1" && row[5] === "memberCost")?.[6]).toBe("9876.54321");
    expect(exportSelection(input).after?.memberCost).toBe(9876.54321);
  });
  it("does not mutate the snapshot during CSV presentation", () => { const frozen = snapshot("employer", true); const before = JSON.stringify(frozen); exportCsv(frozen); expect(JSON.stringify(frozen)).toBe(before); });
  it("does not multiply year 1 by five or coerce an incomplete five-year row", () => {
    const frozen = snapshot(); const benefit = frozen.base.rows.find(row => row.id === "benefit")!; expect(fiveYearTotal(benefit, "memberCost")).not.toBe(benefit.years[0].memberCost! * 5);
    const incomplete = { ...benefit, years: benefit.years.slice(0, 4) } as ComparisonRow; expect(fiveYearTotal(incomplete, "memberCost")).toBeNull();
  });
  it("preserves geography and independent network cautions including international unknowns", () => {
    const input = createDefaultScenario(); input.country = "other"; const frozen = makeSnapshot(createDocument(input));
    expect(eligibilityNotes(frozen).join(" ")).toContain("local treatment totals are unknown"); expect(eligibilityNotes(frozen).join(" ")).toContain("Benefit network: unknown; insurance network: unknown");
  });
});

function mockLocalBranding() {
  const allowed = new Set(["/calculator-assets/poppins-regular.ttf", "/calculator-assets/poppins-semibold.ttf", "/images/dentasmart_logo_official.png"]);
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (!allowed.has(url)) throw new Error(`Unexpected network read: ${url}`);
    expect(init?.mode).toBe("same-origin"); expect(init?.redirect).toBe("error"); expect(init?.credentials).toBe("omit");
    const data = await readFile(path.resolve(import.meta.dirname, "../client/public", `.${url}`));
    return { ok: true, url: "", arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) };
  });
  vi.stubGlobal("fetch", fetchMock); return fetchMock;
}
/** Poppler's actual word geometry catches footer intrusion and substantial overlapping text, not just page count. */
function expectReadablePdfGeometry(bytes: Uint8Array) {
  const xml = execFileSync("pdftotext", ["-bbox-layout", "-", "-"], { input: Buffer.from(bytes), encoding: "utf8" });
  const pages = Array.from(xml.matchAll(/<page\b[^>]*>([\s\S]*?)<\/page>/g));
  expect(pages.length).toBeGreaterThan(0);
  for (const [pageIndex, match] of pages.entries()) {
    const words = Array.from(match[1].matchAll(/<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([\s\S]*?)<\/word>/g), word => ({ x: +word[1], y: +word[2], right: +word[3], bottom: +word[4], text: word[5] })).filter(word => word.y < 760).sort((a, b) => a.y - b.y);
    for (const [index, word] of words.entries()) {
      expect(word.x, `page ${pageIndex + 1}: ${word.text}`).toBeGreaterThanOrEqual(37);
      expect(word.right, `page ${pageIndex + 1}: ${word.text}`).toBeLessThanOrEqual(575);
      expect(word.bottom, `page ${pageIndex + 1}: ${word.text} enters footer`).toBeLessThanOrEqual(752);
      for (let next = index + 1; next < words.length && words[next].y < word.bottom; next++) {
        const other = words[next];
        const overlapX = Math.min(word.right, other.right) - Math.max(word.x, other.x);
        const overlapY = Math.min(word.bottom, other.bottom) - Math.max(word.y, other.y);
        expect(overlapX > 0.5 && overlapY > Math.min(word.bottom - word.y, other.bottom - other.y) * 0.3, `page ${pageIndex + 1}: ${word.text} overlaps ${other.text}`).toBe(false);
      }
    }
  }
}
describe("real branded text PDF bytes (local static asset mock, not browser download QA)", () => {
  it.each(["household", "employer"] as const)("generates parseable PDF with embedded logo/fonts for %s", async audience => {
    const fetchMock = mockLocalBranding(); const frozen = snapshot(audience, true); const before = JSON.stringify(frozen);
    const bytes = await exportPdf(frozen); expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const document = await PDFDocument.load(bytes); expect(document.getTitle()).toContain("DentaSmart");
    // Unchanged main already produces seven employer pages; keep the limit bounded and check actual text geometry below.
    expect(document.getPageCount()).toBeGreaterThanOrEqual(5); expect(document.getPageCount()).toBeLessThanOrEqual(audience === "employer" ? 7 : 6);
    const resources = document.getPage(0).node.Resources()!; const fonts = resources.lookup(PDFName.of("Font"), PDFDict); const images = resources.lookup(PDFName.of("XObject"), PDFDict);
    expect(fonts.keys().length).toBeGreaterThanOrEqual(2); expect(images.keys().length).toBeGreaterThanOrEqual(1); expect(fetchMock).toHaveBeenCalledTimes(3);
    const selectable = execFileSync("pdftotext", ["-", "-"], { input: Buffer.from(bytes), encoding: "utf8" });
    expect(selectable).toContain(exportSelection(frozen).headline);
    expect(selectable).toContain("Members / employees and families"); expect(selectable).toContain("Together");
    expect(selectable).toContain("base case: 0% AI care savings"); expect(selectable).toContain("hypothetical");
    const normalized = selectable.replace(/\s+/g, " ");
    expect(normalized).toContain("no 12-month commitment");
    expect(normalized).toContain("Comparisons assume 12 months of use.");
    expect(normalized).not.toMatch(/is a 12-month commitment|not month-to-month/);
    expect(selectable).toContain("2026-12-06");
    const bridge = exportSelection(frozen).bridge!; expect(selectable).toContain(moneyText(bridge.combinedSavings));
    for (const option of frozen.base.rows) expect(selectable.replace(/\s+/g, " ")).toContain(option.name);
    expect(selectable).not.toMatch(/\?eligible|\?unmatched|\?Normal/);
    const chosen = exportSelection(frozen);
    for (const year of [chosen.before!, chosen.after!]) for (const key of ["memberCost", "employerCost", "combinedCost"] as const) expect(selectable).toContain(moneyText(year[key]));
    const activeIds = new Set([chosen.baseline!, chosen.selected!].flatMap(row => [...row.sourceIds, ...row.years.flatMap(year => year.sourceIds)]));
    const compact = selectable.replace(/\s+/g, "");
    for (const source of SOURCE_REGISTER.filter(source => activeIds.has(source.id) && !!source.url)) expect(compact).toContain(source.url!.replace(/\s+/g, ""));
    expect(compact).toContain("https://dentasmart.ai/us/compare-dental-costs/");
    expectReadablePdfGeometry(bytes);
    expect(JSON.stringify(frozen)).toBe(before);
  }, 30_000);
  it("retains unmatched illustrative costs but suppresses every annual and aggregate five-year savings claim", async () => {
    mockLocalBranding();
    const frozen = makeSnapshot(createDocument(createDefaultScenario(), { selectedOptionId: "insurance:cigna", screen: "comparison" }));
    const selected = exportSelection(frozen); expect(selected.after?.availability).toBe("unmatched");
    const bytes = await exportPdf(frozen);
    const text = execFileSync("pdftotext", ["-layout", "-", "-"], { input: Buffer.from(bytes), encoding: "utf8" });
    const planning = text.split("Five-year planning and AI sensitivity")[1].split("Dental work and separate AI what-if")[0];
    expect(planning.replace(/\s+/g, " ")).toContain(`Five-year ${selected.perspective} savings: Unknown / not priced`);
    expect(planning).toContain("Unmatched, ineligible or unpriced selected years");
    const annual = planning.split("All options: five independently priced years")[0];
    expect(annual.match(/Unknown \/ not/g)).toHaveLength(5);
    expect(planning).toContain(moneyText(fiveYearTotal(selected.selected, selected.key)));
    expectReadablePdfGeometry(bytes);
  }, 30_000);
  it("requires all five selected years to be eligible before publishing aggregate savings", async () => {
    mockLocalBranding();
    // Deliberate result fixture proves later-year status is checked, not just year one's exportSelection gate.
    const frozen = JSON.parse(JSON.stringify(snapshot())) as CalculatorSnapshot;
    const selected = exportSelection(frozen); selected.selected!.years[4].availability = "unmatched";
    const bytes = await exportPdf(frozen);
    const text = execFileSync("pdftotext", ["-layout", "-", "-"], { input: Buffer.from(bytes), encoding: "utf8" });
    const planning = text.split("Five-year planning and AI sensitivity")[1].split("Dental work and separate AI what-if")[0];
    expect(planning.replace(/\s+/g, " ")).toContain("Five-year member savings: Unknown / not priced");
    expect(planning.split("All options: five independently priced years")[0].match(/Unknown \/ not/g)).toHaveLength(1);
    expect(planning).toContain(moneyText(selected.before![selected.key]! - selected.after![selected.key]!));
  }, 30_000);
  it("continues valid custom procedure groups and long provenance without overlap or lost rows", async () => {
    mockLocalBranding();
    const input = createDefaultScenario();
    const sourceUrl = `https://example.invalid/${"provenance-".repeat(150)}end`;
    input.policyOverrides.cigna = { sourceUrl, sourceDate: "2026-12-06", verified: false };
    input.household.members[0].customProcedures = Array.from({ length: 45 }, (_, index) => ({ code: "D2392", quantity: 1, normalFee: 300 + index, benefitFee: 160 + index }));
    const frozen = makeSnapshot(createDocument(input, { selectedOptionId: "benefit", screen: "comparison" }));
    const before = JSON.stringify(frozen); const bytes = await exportPdf(frozen);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(6);
    // Default Poppler reading mode removes apparent line-end hyphens in long URLs; preserve actual layout text.
    const text = execFileSync("pdftotext", ["-layout", "-", "-"], { input: Buffer.from(bytes), encoding: "utf8" });
    expect(text).toContain("(continued)"); expect(text).toContain("Normal $344.00");
    expect(text.replace(/\s+/g, "")).toContain(sourceUrl);
    expect(text.replace(/\s+/g, " ")).toContain("No scenario data was transmitted");
    expectReadablePdfGeometry(bytes); expect(JSON.stringify(frozen)).toBe(before);
  }, 30_000);
  it("splits an exceptionally tall supplied result row safely instead of drawing past the footer", async () => {
    mockLocalBranding();
    // Synthetic robustness fixture: ordinary user policy names are not used as route names by the engine.
    const frozen = JSON.parse(JSON.stringify(snapshot())) as CalculatorSnapshot;
    frozen.base.rows.find(row => row.id === "insurance:cigna")!.name = `${"X\n".repeat(90)}CUSTOM-END`;
    const bytes = await exportPdf(frozen);
    const text = execFileSync("pdftotext", ["-", "-"], { input: Buffer.from(bytes), encoding: "utf8" });
    expect(text).toContain("CUSTOM-END"); expect(text).toContain("(continued)"); expectReadablePdfGeometry(bytes);
  }, 30_000);
  it("fails clearly instead of making a fake PDF when branding is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 404 }))); await expect(exportPdf(snapshot())).rejects.toThrow("branding asset unavailable");
  });
  it("fails clearly on malformed branding bytes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, url: "", arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }))); await expect(exportPdf(snapshot())).rejects.toThrow("Unable to embed");
  });
  it("rejects an unexpected cross-origin asset response", async () => {
    vi.stubGlobal("location", { href: "https://dentasmart.ai/calculator", origin: "https://dentasmart.ai" });
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, url: "https://unexpected.example/logo.png", arrayBuffer: async () => new Uint8Array([1]).buffer }))); await expect(exportPdf(snapshot())).rejects.toThrow("this website only");
  });
});
