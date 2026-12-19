import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";
import { JWT_SECRET } from "./adminAuth";
import { leadsRouter } from "./leadsRouter";
import { CALCULATOR_CONSENT, CALCULATOR_CONSENT_VERSION, CALCULATOR_SIGNUP_SOURCE } from "../shared/calculatorOptIn";
import { listCalculatorSignups, exportConfirmedCalculatorSignups, reconcileCalculatorSignup, CALCULATOR_CONSENT_MESSAGE_PREFIX } from "./calculatorOptIn";

vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn().mockResolvedValue(false) }));
vi.mock("./calculatorOptIn", async importOriginal => {
  const actual = await importOriginal<typeof import("./calculatorOptIn")>();
  return { ...actual, listCalculatorSignups: vi.fn(), exportConfirmedCalculatorSignups: vi.fn(), reconcileCalculatorSignup: vi.fn() };
});

function context(cookie = "") { return { user: null, req: { headers: { cookie }, protocol: "http" }, res: {} } as any; }
async function adminContext() {
  const token = await new SignJWT({ adminId: 1001, username: "synthetic-admin" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("5m").sign(JWT_SECRET);
  return context(`blog_admin_session=${token}`);
}
beforeEach(() => vi.clearAllMocks());
describe("existing admin calculator collection", () => {
  it("rejects anonymous listing", async () => {
    await expect(leadsRouter.createCaller(context()).calculatorList({ page: 1, limit: 50 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(listCalculatorSignups).not.toHaveBeenCalled();
  });
  it("rejects anonymous export", async () => {
    await expect(leadsRouter.createCaller(context()).calculatorExport()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(exportConfirmedCalculatorSignups).not.toHaveBeenCalled();
  });
  it("passes authenticated source-specific confirmation filters to storage", async () => {
    vi.mocked(listCalculatorSignups).mockResolvedValue({ leads: [], total: 0 });
    const result = await leadsRouter.createCaller(await adminContext()).calculatorList({ status: "confirmed", search: "synthetic", page: 2, limit: 20 });
    expect(result).toEqual({ leads: [], total: 0 });
    expect(listCalculatorSignups).toHaveBeenCalledWith({ status: "confirmed", search: "synthetic", page: 2, limit: 20 });
  });
  it("exposes only the confirmed-safe exporter to authenticated admin", async () => {
    vi.mocked(exportConfirmedCalculatorSignups).mockResolvedValue({ csv: "Email,Source", count: 0 });
    expect(await leadsRouter.createCaller(await adminContext()).calculatorExport()).toEqual({ csv: "Email,Source", count: 0 });
  });
  it.each([{ page: 0, limit: 50 }, { page: 1, limit: 101 }, { page: 1.5, limit: 50 }, { page: 1, limit: 50, status: "send" }])("rejects invalid admin filters %j", async input => {
    await expect(leadsRouter.createCaller(await adminContext()).calculatorList(input as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("does not offer a manual confirmation or email sending procedure", () => {
    expect(Object.keys(leadsRouter._def.procedures)).not.toContain("calculatorConfirm");
    expect(Object.keys(leadsRouter._def.procedures)).not.toContain("calculatorSend");
  });
  it("rejects anonymous confirmation reconciliation", async () => {
    await expect(leadsRouter.createCaller(context()).calculatorReconcile({ email: "synthetic@example.test", confirmedAt: "2026-12-19T16:10:00.000Z", evidenceReference: "zoho_record_1", providerConfirmed: true, providerNotSuppressed: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(reconcileCalculatorSignup).not.toHaveBeenCalled();
  });
  it("takes the reconciliation actor from the authenticated session", async () => {
    vi.mocked(reconcileCalculatorSignup).mockResolvedValue({ success: true });
    const input = { email: "synthetic@example.test", confirmedAt: "2026-12-19T16:10:00.000Z", evidenceReference: "zoho_record_1", providerConfirmed: true as const, providerNotSuppressed: true as const };
    expect(await leadsRouter.createCaller(await adminContext()).calculatorReconcile(input)).toEqual({ success: true });
    expect(reconcileCalculatorSignup).toHaveBeenCalledWith(input, { actorAdminId: 1001 });
  });
});

import { getDb } from "./db";
import { getAllLeadsForExport, deleteLeads } from "./leadsDb";
import { waitlistRouter } from "./waitlistRouter";
vi.mock("./db", () => ({ getDb: vi.fn() }));
const consent = { kind: "calculator-email-consent", source: CALCULATOR_SIGNUP_SOURCE, state: "CA", consentWording: CALCULATOR_CONSENT, consentVersion: CALCULATOR_CONSENT_VERSION, consentAt: "2026-12-19T16:00:00.000Z", confirmationStatus: "pending", confirmedAt: null, suppressionStatus: "unverified", benefitsMarketingEligible: true, attribution: {} };
describe("generic lead exports cannot bypass consent", () => {
  it("rejects forged consent envelopes through the legacy public form", async () => {
    await expect(waitlistRouter.createCaller(context()).joinBenefits({ name: "Synthetic", email: "synthetic@example.test", message: "  " + CALCULATOR_CONSENT_MESSAGE_PREFIX + JSON.stringify({ calculatorConsent: consent }) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(getDb).not.toHaveBeenCalled();
  });
  function fakeDb(message: string, extraRows: any[] = []) {
    const rows = [{ id: 42, email: "synthetic@example.test", name: null, phone: null, message, createdAt: new Date("2026-12-19T16:00:00Z") }, ...extraRows];
    const query: any = { where: () => query, orderBy: async () => rows, then: (resolve: any) => Promise.resolve(rows).then(resolve) };
    const deleteWhere = vi.fn().mockResolvedValue([{ affectedRows: 1 }]);
    const db = { select: () => ({ from: () => query }), delete: vi.fn(() => ({ where: deleteWhere })) };
    vi.mocked(getDb).mockResolvedValue(db as any);
    return db;
  }
  it("excludes pending calculator consent from both generic exports", async () => {
    fakeDb(CALCULATOR_CONSENT_MESSAGE_PREFIX + JSON.stringify({ calculatorConsent: consent }));
    expect(await getAllLeadsForExport({ source: "benefits-waitlist" })).toEqual([]);
  });
  it("retains ordinary legacy leads in generic exports", async () => {
    fakeDb("Existing group inquiry");
    expect(await getAllLeadsForExport({ source: "benefits-waitlist" })).toHaveLength(1);
  });
  it.each(["benefits-waitlist", "quiz", "android-waitlist"] as const)("excludes case-equivalent calculator identities from filtered %s export", async source => {
    fakeDb(CALCULATOR_CONSENT_MESSAGE_PREFIX + JSON.stringify({ calculatorConsent: consent }), [
      { id: 43, email: "SYNTHETIC@example.test", name: "Legacy duplicate", message: "Historical inquiry", createdAt: new Date("2026-12-18T16:00:00Z") },
      { id: 44, email: "unrelated@example.test", name: "Unrelated", message: "Ordinary inquiry", createdAt: new Date("2026-12-18T16:00:00Z") },
    ]);
    const exported = await getAllLeadsForExport({ source, search: "Legacy", dateTo: new Date("2026-12-18T23:00:00Z") });
    expect(exported.map(row => row.email)).toEqual(["unrelated@example.test"]);
  });
  it("returns the same legacy Benefits response for existing and new addresses", async () => {
    const existingQuery: any = { where: () => existingQuery, limit: async () => [{ email: "synthetic@example.test" }] };
    const insert = vi.fn(() => ({ values: vi.fn().mockResolvedValue(undefined) }));
    vi.mocked(getDb).mockResolvedValue({ select: () => ({ from: () => existingQuery }), insert } as any);
    const input = { name: "Synthetic", email: "synthetic@example.test" };
    const existing = await waitlistRouter.createCaller(context()).joinBenefits(input);
    expect(insert).not.toHaveBeenCalled();
    existingQuery.limit = async () => [];
    const fresh = await waitlistRouter.createCaller(context()).joinBenefits({ ...input, email: "new-synthetic@example.test" });
    expect(existing).toEqual({ success: true, alreadyExists: undefined });
    expect(fresh).toEqual(existing);
  });
  it("protects calculator consent from legacy bulk deletion", async () => {
    const db = fakeDb(CALCULATOR_CONSENT_MESSAGE_PREFIX + JSON.stringify({ calculatorConsent: consent }));
    expect(await deleteLeads([{ source: "benefits-waitlist", id: 42 }])).toBe(0);
    expect(db.delete).not.toHaveBeenCalled();
  });
  it("keeps legacy bulk deletion available for ordinary leads", async () => {
    const db = fakeDb("Existing group inquiry");
    expect(await deleteLeads([{ source: "benefits-waitlist", id: 42 }])).toBe(1);
    expect(db.delete).toHaveBeenCalledOnce();
  });
});
