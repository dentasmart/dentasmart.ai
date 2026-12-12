import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultScenario, calculateScenario } from "../shared/dentalCalculator";
import { DATA_VERSION } from "../shared/dentalCalculator/data";
import {
  AUTOSAVE_KEY, BROWSER_SAVE_KEY, MAX_JSON_BYTES, MAX_SHARE_CHARACTERS, SHARE_PRIVACY_CAUTION,
  clearBrowserScenario, createDocument, createShareLink, downloadBlob, exportScenarioJson,
  makeSnapshot, normalizeScenario, parseScenarioDocument, readShareFragment, restoreAutosave,
  restoreFromBrowser, saveAutosave, saveInBrowser,
} from "../client/src/lib/dentalCalculator/state";

const make = () => createDocument(createDefaultScenario());
const parse = (raw: unknown) => parseScenarioDocument(JSON.stringify(raw));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("strict version-2 scenario schema", () => {
  it("uses complete fresh engine defaults", () => {
    const output = normalizeScenario({}); expect(output.ok).toBe(true); expect(output.scenario).toEqual(createDefaultScenario());
    const employer = normalizeScenario({ audience: "employer" }); expect(employer.scenario).toEqual(createDefaultScenario("employer"));
  });
  it("deep-merges incomplete current inputs without discarding supplied fields", () => {
    const result = normalizeScenario({ household: { employerPremiumPercent: 33.333333333333336 } });
    expect(result.ok).toBe(true); expect(result.scenario?.household.members).toHaveLength(1); expect(result.scenario?.household.employerPremiumPercent).toBe(33.333333333333336);
  });
  it("round trips a complete version-2 document and view", () => {
    const document = createDocument(createDefaultScenario(), { screen: "comparison", selectedOptionId: "insurance:cigna", perspective: "combined" });
    expect(parseScenarioDocument(exportScenarioJson(document))).toEqual({ ok: true, document, migrationNotes: [] });
  });
  it.each([null, [], "CA", 2, true])("rejects non-object scenario %j", value => { expect(normalizeScenario(value).ok).toBe(false); });
  it.each([
    { audience: "clinic" }, { state: "ZZ" }, { country: "CA" }, { currentPlanId: "evil" },
    { currentPolicyYear: 0 }, { currentPolicyYear: 1.2 }, { neededMonth: 13 },
    { aiWhatIf: { reductionPercent: 21 } }, { aiWhatIf: { reductionPercent: 1.5 } },
    { household: { employerPremiumPercent: 101 } }, { household: { employerPremiumPercent: "80" } },
    { household: { members: [] } }, { household: { members: [{ id: "a", age: 121, care: "routine" }] } },
    { household: { members: [{ id: "a", age: 40, care: "custom" }] } },
    { household: { members: [{ id: "a", age: 40, care: "routine", name: "Private" }] } },
    { household: { members: [{ id: "a", age: 40, care: "routine", customProcedures: [{ code: "D99999", quantity: 1 }] }] } },
    { household: { members: [{ id: "a", age: 40, care: "routine", customProcedures: [{ code: "D0120", quantity: -1 }] }] } },
    { household: { members: [{ id: "a", age: 40, care: "routine", customProcedures: [{ code: "D0120", quantity: 1.5 }] }] } },
    { household: { members: [{ id: "constructor", age: 40, care: "routine" }] } },
    { household: { members: [{ id: "a.b", age: 40, care: "routine" }] } },
    { household: { family: false, members: [{ id: "a", age: 40, care: "routine" }, { id: "b", age: 38, care: "routine" }] } },
    { workforce: { employees: 1_000_001 } }, { workforce: { employees: 3.5 } },
    { workforce: { familySize: 6 } }, { workforce: { careMix: { routine: -1 } } },
    { policyOverrides: { evil: { monthly: 30 } } }, { policyOverrides: { cigna: { basic: 80 } } },
    { policyOverrides: { cigna: { verified: true } } },
    { allowedFeeOverrides: { cigna: { D99999: 25 } } },
    { secret: "api-key" }, { household: { unexpected: true } },
  ])("rejects malformed/unknown input %j", value => { expect(normalizeScenario(value).ok).toBe(false); });
  it.each([NaN, Infinity, -Infinity])("rejects non-finite number %s before cloning", value => { expect(normalizeScenario({ deductibleAlreadyMet: value }).ok).toBe(false); });
  it("rejects duplicate member IDs and excessive members", () => {
    const member = { id: "a", age: 40, care: "routine" }; expect(normalizeScenario({ household: { members: [member, { ...member }] } }).ok).toBe(false);
    expect(normalizeScenario({ household: { members: Array.from({ length: 21 }, (_, i) => ({ ...member, id: `m${i}` })) } }).ok).toBe(false);
  });
  it.each(["javascript:alert(1)", "http://example.com", "data:text/html,hi", "//example.com", "https://user:pass@example.com", "https://example.com/\nprivate"])('rejects unsafe source URL "%s"', sourceUrl => {
    expect(normalizeScenario({ benefitFullFamilyQuote: { annual: 400, sourceUrl, sourceDate: "2026-12-06" } }).ok).toBe(false);
  });
  it("preserves verified custom quote provenance and safe plain text", () => {
    const result = normalizeScenario({ benefitFullFamilyQuote: { annual: 400.321, sourceUrl: "https://example.com/quote", sourceDate: "2026-12-06" }, policyOverrides: { cigna: { name: "<script>alert(1)</script>", monthly: 41.12, verified: true, sourceUrl: "https://example.com/policy", sourceDate: "2026-12-06" } } });
    expect(result.ok).toBe(true); expect(result.scenario?.benefitFullFamilyQuote?.annual).toBe(400.321); expect(result.scenario?.policyOverrides.cigna.name).toBe("<script>alert(1)</script>");
  });
  it.each(["2026-02-30", "2026-13-06", "not a date"])('rejects invalid provenance date "%s"', sourceDate => {
    expect(normalizeScenario({ benefitFullFamilyQuote: { annual: 400, sourceUrl: "https://example.com/quote", sourceDate } }).ok).toBe(false);
  });
  it("requires all fields for a strict version-2 file (no disguised legacy defaults)", () => {
    expect(parse({ version: 2, dataVersion: DATA_VERSION, scenario: {}, view: make().view }).ok).toBe(false);
    expect(parse({ ...make(), state: {} }).ok).toBe(false);
    expect(parse({ ...make(), view: { ...make().view, selectedOptionId: "insurance:unknown" } }).ok).toBe(false);
    expect(parse({ ...make(), apiKey: "secret" }).ok).toBe(false);
  });
  it("discloses changed dataset instead of preserving stale price math", () => {
    const result = parse({ ...make(), dataVersion: "old-dataset" }); expect(result.ok).toBe(true);
    if (result.ok) { expect(result.document.dataVersion).toBe(DATA_VERSION); expect(result.migrationNotes.join(" ")).toContain("old-dataset"); }
  });
  it.each([0, 3, "2", null])("rejects unsupported version %j", version => { expect(parse({ ...make(), version }).ok).toBe(false); });
  it("rejects malformed JSON and oversize UTF-8 payload", () => {
    expect(parseScenarioDocument("{").ok).toBe(false); expect(parseScenarioDocument(" ".repeat(MAX_JSON_BYTES + 1)).ok).toBe(false);
    expect(parseScenarioDocument(JSON.stringify({ secret: "ü".repeat(MAX_JSON_BYTES / 2) })).ok).toBe(false);
  });
  it.each(["__proto__", "constructor", "prototype"])('rejects dangerous key "%s" at any depth', key => {
    const text = `{"household":{"${key}":{"polluted":true}}}`; expect(parseScenarioDocument(text).ok).toBe(false); expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
  it("does not invoke accessors or accept class/date/cycle/prototype objects", () => {
    const getter = vi.fn(() => 1); const raw = Object.defineProperty({}, "state", { enumerable: true, get: getter }); expect(normalizeScenario(raw).ok).toBe(false); expect(getter).not.toHaveBeenCalled();
    expect(normalizeScenario(new Date()).ok).toBe(false); expect(normalizeScenario(Object.create({ state: "CA" })).ok).toBe(false);
    const cycle: { self?: unknown } = {}; cycle.self = cycle; expect(normalizeScenario(cycle).ok).toBe(false);
  });
  it("rejects hidden array properties and array subclasses before JSON can drop them", () => {
    const members = [{ id: "a", age: 40, care: "routine" }]; Object.assign(members, { privateKey: "hidden" }); expect(normalizeScenario({ household: { members } }).ok).toBe(false);
    class CustomArray extends Array {} expect(normalizeScenario({ household: { members: new CustomArray() } }).ok).toBe(false);
  });
});

describe("safe legacy migration", () => {
  it("distinguishes wrapped state object from flat state CA", () => {
    const wrapped = parse({ state: { state: "NY", age: 38, care: "light" } }); const flat = parse({ state: "CA", age: 40 });
    expect(wrapped.ok && wrapped.document.scenario.state).toBe("NY"); expect(flat.ok && flat.document.scenario.state).toBe("CA");
  });
  it("accepts version-1 scenario wrapper and rejects ambiguous/unknown wrapper fields", () => {
    expect(parse({ version: 1, scenario: { state: "CA" } }).ok).toBe(true);
    expect(parse({ state: {}, scenario: {} }).ok).toBe(false); expect(parse({ state: {}, secret: true }).ok).toBe(false);
  });
  it("converts legacy dollar help using supplied full premium, retains precision and clamps", () => {
    const result = normalizeScenario({ employerMonthlyHelp: 30, fullMonthlyPremium: 38 }); expect(result.ok).toBe(true);
    expect(result.scenario?.household.employerPremiumPercent).toBe(30 / 38 * 100); expect(result.scenario?.household.employerPremiumPercent).not.toBe(30);
    expect(normalizeScenario({ employerMonthlyHelp: 300, fullMonthlyPremium: 38 }).scenario?.household.employerPremiumPercent).toBe(100);
  });
  it("uses explicitly supplied actual premium override, not a historical seeded premium", () => {
    const withPolicy = normalizeScenario({ employerHelp: 30, policyOverrides: { cigna: { monthly: 38 } } });
    expect(withPolicy.scenario?.household.employerPremiumPercent).toBe(30 / 38 * 100);
    const noPremium = normalizeScenario({ employerHelp: 30, currentPlanId: "cigna" }); expect(noPremium.ok).toBe(true); expect(noPremium.scenario?.household.employerPremiumPercent).toBe(0); expect(noPremium.migrationNotes.join(" ")).toContain("REVIEW REQUIRED");
  });
  it("does not guess support percentage when premium is zero or absent", () => {
    const result = normalizeScenario({ employerPremiumHelp: 30, monthlyPremium: 0 }); expect(result.scenario?.household.employerPremiumPercent).toBe(0); expect(result.migrationNotes.join(" ")).toContain("No subsidy was inferred");
    expect(normalizeScenario({ employerHelp: "30", fullMonthlyPremium: 38 }).ok).toBe(false);
    expect(normalizeScenario({ employerHelp: 30, fullMonthlyPremium: "38" }).ok).toBe(false);
  });
  it("does not convert AI importance into clinical savings", () => {
    const result = normalizeScenario({ aiImportance: 35, aiEnabled: true }); expect(result.ok).toBe(true); expect(result.scenario?.aiWhatIf).toEqual({ enabled: false, reductionPercent: 10 }); expect(result.migrationNotes.join(" ")).toContain("not converted");
  });
  it("updates obsolete standard prices, flags all-family terms and preserves verified quote", () => {
    const quote = { annual: 442.192, sourceUrl: "https://example.com/verified-quote", sourceDate: "2026-12-06" };
    const result = normalizeScenario({ family: true, familySize: 6, appIndividualPrice: 75, appFamilyPrice: 150, benefitFamilyUnlimited: true, monthlyEquivalent: 25, benefitFullFamilyQuote: quote });
    expect(result.ok).toBe(true); expect(result.scenario?.household.members).toHaveLength(6); expect(result.scenario?.benefitFullFamilyQuote).toEqual(quote);
    expect(result.migrationNotes.join(" ")).toContain("current product configuration"); expect(result.migrationNotes.join(" ")).toContain("not a verified quote");
    expect(result.migrationNotes.join(" ")).toContain("Monthly Benefit billing has no 12-month commitment; comparisons assume 12 months of use.");
    expect(result.migrationNotes.join(" ")).not.toContain("12 actual installments");
  });
  it("never accepts unknown legacy secrets or procedures", () => {
    expect(normalizeScenario({ age: 40, privateKey: "secret" }).ok).toBe(false);
    expect(normalizeScenario({ age: 40, members: [{ id: "m1", age: 40, care: "routine", customProcedures: [{ code: "D99999", quantity: 2 }] }] }).ok).toBe(false);
  });
  it("rejects ambiguous dollar-support modes instead of reading their values as percentages", () => {
    expect(normalizeScenario({ premiumSupportMode: "dollars", employerPremiumPercent: 30 }).ok).toBe(false);
    expect(normalizeScenario({ premiumSupportMode: "guessed", employerHelp: 30 }).ok).toBe(false);
  });
});

describe("frozen authoritative snapshots", () => {
  it("freezes a clone and calculates base/optional cases only through the engine", () => {
    const document = make(); document.scenario.aiWhatIf.enabled = true;
    const snapshot = makeSnapshot(document, "2026-12-06T12:00:00.000Z");
    expect(snapshot.base).toEqual(calculateScenario(document.scenario, "base")); expect(snapshot.whatIf).toEqual(calculateScenario(document.scenario, "aiWhatIf"));
    expect(Object.isFrozen(snapshot)).toBe(true); expect(Object.isFrozen(snapshot.document.scenario.household.members[0])).toBe(true); expect(Object.isFrozen(snapshot.base.rows[0].years[0])).toBe(true);
    document.scenario.household.members[0].age = 51; expect(snapshot.document.scenario.household.members[0].age).toBe(40);
  });
  it("does not compute a hidden optional scenario when the toggle is off", () => { expect(makeSnapshot(make()).whatIf).toBeNull(); });
  it("rejects invalid snapshot date and document", () => { expect(() => makeSnapshot(make(), "bad date")).toThrow(); const doc = make(); doc.scenario.state = "ZZ"; expect(() => makeSnapshot(doc)).toThrow(); });
  it("does not invoke a snapshot document accessor before validation", () => {
    const getter = vi.fn(() => make().scenario); const document = Object.defineProperty({ version: 2 }, "scenario", { enumerable: true, get: getter });
    expect(() => makeSnapshot(document as ReturnType<typeof make>)).toThrow(); expect(getter).not.toHaveBeenCalled();
  });
});

describe("separate explicit backup and autosave", () => {
  function storage() { const store = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) }); return store; }
  it("autosave never replaces explicit backup; explicit reset clears only calculator keys", () => {
    const store = storage(); const explicit = make(); const auto = make(); auto.scenario.state = "NY";
    expect(BROWSER_SAVE_KEY).not.toBe(AUTOSAVE_KEY); expect(saveInBrowser(explicit).ok).toBe(true); expect(saveAutosave(auto).ok).toBe(true);
    const one = restoreFromBrowser(), two = restoreAutosave(); expect(one.ok && one.document.scenario.state).toBe("CA"); expect(two.ok && two.document.scenario.state).toBe("NY");
    store.set("unrelated", "keep"); clearBrowserScenario(); expect(store.has(BROWSER_SAVE_KEY)).toBe(false); expect(store.has(AUTOSAVE_KEY)).toBe(false); expect(store.get("unrelated")).toBe("keep");
  });
  it("restoring/importing does not clear explicit save or autosave", () => {
    const store = storage(); saveInBrowser(make()); saveAutosave(make()); restoreFromBrowser(); parseScenarioDocument(exportScenarioJson(make())); expect(store.size).toBe(2);
  });
  it("handles missing, unavailable, corrupt and full browser storage", () => {
    const store = storage(); expect(restoreFromBrowser().ok).toBe(false); store.set(BROWSER_SAVE_KEY, "bad"); expect(restoreFromBrowser().ok).toBe(false);
    vi.stubGlobal("localStorage", { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("quota"); }, removeItem() { throw new Error("blocked"); } });
    expect(saveInBrowser(make()).ok).toBe(false); expect(saveAutosave(make()).ok).toBe(false); expect(restoreFromBrowser().ok).toBe(false); expect(restoreAutosave().ok).toBe(false); expect(() => clearBrowserScenario()).not.toThrow();
  });
});

describe("input-only fragment share links", () => {
  it("round trips input and view without query tracking or computed results", () => {
    const document = make(); const result = createShareLink(document, "https://dentasmart.ai/us/cost-comparison?private=1#old"); expect(result.ok).toBe(true);
    if (!result.ok) return; const url = new URL(result.url); expect(url.search).toBe(""); expect(url.hash.length).toBeLessThanOrEqual(MAX_SHARE_CHARACTERS);
    const decoded = decodeURIComponent(url.hash); expect(decoded).not.toContain("claimAudit"); expect(decoded).not.toContain("private=1");
    const restored = readShareFragment(url.hash); expect(restored.ok && restored.document).toEqual(document);
  });
  it("removes user labels and identifiers without sharing private keys or files", () => {
    const document = make(); document.scenario.household.members[0].id = "Private-person"; document.scenario.policyOverrides.cigna = { name: "Private employer" };
    const result = createShareLink(document, "https://dentasmart.ai/calculator"); expect(result.ok).toBe(true); if (!result.ok) return;
    expect(decodeURIComponent(result.url)).not.toContain("Private"); expect(decodeURIComponent(result.url)).not.toContain("apiKey"); expect(SHARE_PRIVACY_CAUTION).toContain("not encrypted");
  });
  it("anonymizes visit labels but preserves same-visit grouping used by policy copays", () => {
    const document = make(); document.scenario.household.members[0].customProcedures = [{ code: "D0120", quantity: 1, visitId: "Private-visit" }, { code: "D0274", quantity: 1, visitId: "Private-visit" }];
    const result = createShareLink(document, "https://dentasmart.ai/calculator"); expect(result.ok).toBe(true); if (!result.ok) return;
    expect(decodeURIComponent(result.url)).not.toContain("Private-visit"); const read = readShareFragment(new URL(result.url).hash); expect(read.ok).toBe(true);
    if (read.ok) { const procedures = read.document.scenario.household.members[0].customProcedures!; expect(procedures[0].visitId).toBe(procedures[1].visitId); expect(procedures[0].visitId).toBe("visit-1"); }
  });
  it.each(["javascript:alert(1)", "http://example.com", "//example.com", "data:text/plain,test", "https://user:pass@example.com"])('rejects unsafe base URL "%s"', url => { expect(createShareLink(make(), url).ok).toBe(false); });
  it("rejects potentially secret signed quote URLs in a share but permits local JSON backup", () => {
    const document = make(); document.scenario.benefitFullFamilyQuote = { annual: 400, sourceUrl: "https://example.com/quote?token=secret", sourceDate: "2026-12-06" };
    expect(createShareLink(document, "https://dentasmart.ai/calculator").ok).toBe(false); expect(parseScenarioDocument(exportScenarioJson(document)).ok).toBe(true);
  });
  it("offers JSON for oversize links, without truncation", () => {
    const document = make(); document.scenario.household.members[0].customProcedures = Array.from({ length: 100 }, (_, i) => ({ code: "D0120", quantity: 1, normalFee: i + 1, benefitFee: 20, month: 3, visitId: `visit-${i}` }));
    const result = createShareLink(document, "https://dentasmart.ai/calculator"); expect(result.ok).toBe(false); if (!result.ok) expect(result.error).toContain("JSON");
    expect(readShareFragment("#ds-calc=" + "a".repeat(MAX_SHARE_CHARACTERS)).ok).toBe(false);
  });
  it.each(["#other=1", "#ds-calc=%ZZ", "#ds-calc=%7B", "#ds-calc=" + encodeURIComponent('{"__proto__":{}}')])("rejects malformed fragment %s", fragment => { expect(readShareFragment(fragment).ok).toBe(false); });
});

describe("real download fallback", () => {
  it("clicks an anchor, returns a usable object URL and never immediately revokes it", () => {
    const click = vi.fn(), remove = vi.fn(), appendChild = vi.fn(), revoke = vi.fn(); const anchor = { click, remove, href: "", download: "", rel: "" };
    vi.stubGlobal("document", { createElement: vi.fn(() => anchor), body: { appendChild } });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test"); vi.spyOn(URL, "revokeObjectURL").mockImplementation(revoke);
    expect(downloadBlob(new Blob(["hi"]), "safe.csv")).toEqual({ url: "blob:test" }); expect(click).toHaveBeenCalledOnce(); expect(remove).toHaveBeenCalledOnce(); expect(appendChild).toHaveBeenCalledWith(anchor); expect(revoke).not.toHaveBeenCalled(); expect(anchor.download).toBe("safe.csv");
  });
  it("still returns manual URL when the browser blocks the anchor action", () => {
    vi.stubGlobal("document", { createElement() { throw new Error("blocked"); } }); vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:fallback"); expect(downloadBlob(new Blob(["hi"]), "safe.csv")).toEqual({ url: "blob:fallback" });
  });
});
