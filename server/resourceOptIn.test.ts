import type { Request, Response } from "express";
import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CALCULATOR_CONSENT,
  CALCULATOR_CONSENT_VERSION,
  CALCULATOR_SIGNUP_SOURCE,
  RESOURCE_CONSENT,
  RESOURCE_CONSENT_VERSION,
  RESOURCE_IDS,
  RESOURCE_LABELS,
  RESOURCE_SIGNUP_SOURCE,
  type CalculatorConsentRecord,
  type ResourceId,
} from "../shared/calculatorOptIn";
import {
  CALCULATOR_CONSENT_MESSAGE_PREFIX,
  CALCULATOR_EMAIL_INTEGRATION,
  CALCULATOR_OPT_IN_SUCCESS,
  CalculatorOptInUnavailableError,
  CalculatorReconciliationError,
  calculatorOptInInputSchema,
  calculatorReconciliationInputSchema,
  calculatorSignupsInputSchema,
  createCalculatorOptInHandler,
  exportConfirmedCalculatorSignups,
  listCalculatorSignups,
  parseCalculatorConsent,
  reconcileCalculatorSignup,
  type CalculatorOptInDependencies,
  type CalculatorWaitlistRow,
} from "./calculatorOptIn";
import { getDb } from "./db";
import { getAllLeadsForExport, deleteLeads } from "./leadsDb";
import { leadsRouter } from "./leadsRouter";
import { JWT_SECRET } from "./adminAuth";
import { waitlistRouter } from "./waitlistRouter";

// Only external boundaries are mocked; handlers, schemas, SQL predicates, admin
// authorization, persistence, parser, reconciliation and export execute real code.
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(false),
}));
const NOW = new Date("2026-12-29T16:00:00.000Z");
const CHECKED_AT = new Date("2026-12-29T16:02:00.000Z");
const INPUT = {
  email: "synthetic@example.test",
  state: "CA",
  consent: true as const,
};
const RECONCILE = {
  email: INPUT.email,
  confirmedAt: "2026-12-29T16:01:00.000Z",
  evidenceReference: "synthetic-resource-evidence-001",
  providerConfirmed: true as const,
  providerNotSuppressed: true as const,
};
const RESOURCE_RECONCILE = {
  ...RECONCILE,
  providerConsentWording: RESOURCE_CONSENT,
};
const ADMIN = { actorAdminId: 7, now: () => CHECKED_AT };
function calculatorRecord(
  overrides: Partial<CalculatorConsentRecord> = {}
): CalculatorConsentRecord {
  return {
    kind: "calculator-email-consent",
    source: CALCULATOR_SIGNUP_SOURCE,
    state: "CA",
    consentWording: CALCULATOR_CONSENT,
    consentVersion: CALCULATOR_CONSENT_VERSION,
    consentAt: NOW.toISOString(),
    confirmationStatus: "pending",
    confirmedAt: null,
    suppressionStatus: "unverified",
    benefitsMarketingEligible: true,
    attribution: {},
    ...overrides,
  };
}
function resourceRecord(
  resource: ResourceId = "quote-worksheet",
  overrides: Partial<CalculatorConsentRecord> = {}
): CalculatorConsentRecord {
  return calculatorRecord({
    source: RESOURCE_SIGNUP_SOURCE,
    resource,
    consentWording: RESOURCE_CONSENT,
    consentVersion: RESOURCE_CONSENT_VERSION,
    ...overrides,
  });
}
function encoded(
  consent: unknown,
  extra: Record<string, unknown> = {}
): string {
  return (
    CALCULATOR_CONSENT_MESSAGE_PREFIX +
    JSON.stringify({ calculatorConsent: consent, ...extra })
  );
}
function row(
  id: number,
  message: string | null,
  email = INPUT.email
): CalculatorWaitlistRow {
  return { id, email, message, createdAt: NOW };
}

/** Existing calculator-test DB-double convention: compile actual Drizzle predicates,
 * serialize transaction locks and roll back writes. No consent logic in the double. */
class FakeDatabase {
  rows: CalculatorWaitlistRow[] = [];
  events: string[] = [];
  transactionOptions: unknown[] = [];
  failRead: unknown = null;
  failWrite: unknown = null;
  private dialect = new MySqlDialect();
  private nextId = 100;
  private tail: Promise<void> = Promise.resolve();
  select() {
    let condition: SQL | undefined;
    const execute = () => {
      if (this.failRead) throw this.failRead;
      this.events.push(condition ? "lower-email-read" : "list-read");
      let rows = this.rows;
      if (condition) {
        const query = this.dialect.sqlToQuery(condition);
        if (query.sql.includes("LOWER(")) {
          rows = rows.filter(
            item => item.email.toLowerCase() === query.params[0]
          );
        } else {
          expect(query.sql).toMatch(/`id` in \(/);
          rows = rows.filter(item => query.params.includes(item.id));
        }
      }
      return rows.map(item => ({ ...item })).sort((a, b) => a.id - b.id);
    };
    const chain: any = {
      from: () => chain,
      where: (value: SQL) => {
        condition = value;
        return chain;
      },
      orderBy: () => chain,
      for: (lock: string) => {
        expect(lock).toBe("update");
        return Promise.resolve().then(execute);
      },
      then: (resolve: any, reject: any) =>
        Promise.resolve().then(execute).then(resolve, reject),
    };
    return chain;
  }
  insert() {
    return {
      values: (values: { email: string; message: string }) => ({
        onDuplicateKeyUpdate: async (options: {
          set: Record<string, unknown>;
        }) => {
          expect(Object.keys(options.set)).toEqual(["id"]);
          if (this.failWrite) throw this.failWrite;
          this.events.push("upsert");
          if (
            !this.rows.some(
              item => item.email.toLowerCase() === values.email.toLowerCase()
            )
          )
            this.rows.push({ id: this.nextId++, ...values, createdAt: NOW });
        },
      }),
    };
  }
  update() {
    return {
      set: (values: Record<string, unknown>) => ({
        where: async (condition: SQL) => {
          expect(Object.keys(values)).toEqual(["message"]);
          if (this.failWrite) throw this.failWrite;
          const query = this.dialect.sqlToQuery(condition);
          const existing = this.rows.find(item => item.id === query.params[0]);
          expect(existing).toBeDefined();
          this.events.push("update");
          Object.assign(existing!, values);
        },
      }),
    };
  }
  async transaction(
    work: (tx: FakeDatabase) => Promise<void>,
    options: unknown
  ) {
    this.transactionOptions.push(options);
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>(resolve => {
      release = resolve;
    });
    await previous;
    const snapshot = this.rows.map(item => ({ ...item }));
    try {
      await work(this);
    } catch (error) {
      this.rows = snapshot;
      throw error;
    } finally {
      release();
    }
  }
}
let database: FakeDatabase;
function handler(dependencies: CalculatorOptInDependencies = {}) {
  return createCalculatorOptInHandler({ now: () => NOW, ...dependencies });
}
// Direct Request/Response doubles: no HTTP listener, network, real contacts or sends.
async function post(
  input: unknown,
  run = handler(),
  headers: Record<string, string> = {}
) {
  let status = 200;
  let body: any;
  const responseHeaders = new Map<string, unknown>();
  const req = {
    method: "POST",
    protocol: "https",
    socket: { remoteAddress: "192.0.2.1" },
    body: input,
    get: (key: string) =>
      ({ origin: "https://dentasmart.ai", ...headers })[key],
  } as unknown as Request;
  const res = {
    setHeader: (key: string, value: unknown) => responseHeaders.set(key, value),
    status: (code: number) => {
      status = code;
      return res;
    },
    json: (value: unknown) => {
      body = value;
      return res;
    },
  } as unknown as Response;
  await run(req, res, vi.fn());
  return { status, body, headers: responseHeaders };
}
const context = (cookie = "") =>
  ({
    user: null,
    req: { headers: { cookie }, protocol: "http" },
    res: {},
  }) as any;
async function adminContext() {
  const token = await new SignJWT({
    adminId: 1001,
    username: "synthetic-admin",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("5m")
    .sign(JWT_SECRET);
  return context(`blog_admin_session=${token}`);
}
beforeEach(() => {
  database = new FakeDatabase();
  vi.mocked(getDb)
    .mockReset()
    .mockResolvedValue(database as never);
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("External calls forbidden in this test");
    })
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("optional first-party resource email opt-in", () => {
  it("publishes the three identifiers, human labels and exact generic consent", () => {
    expect(RESOURCE_IDS).toEqual([
      "quote-worksheet",
      "estimate-questions",
      "plan-comparison",
    ]);
    expect(Object.keys(RESOURCE_LABELS)).toEqual([...RESOURCE_IDS]);
    expect(
      Object.values(RESOURCE_LABELS).every(
        label => typeof label === "string" && label.length > 0
      )
    ).toBe(true);
    expect(RESOURCE_CONSENT).toBe(
      "Yes, I want DentaSmart to email me dental-care tips and relevant DentaSmart offers. I can unsubscribe at any time."
    );
    expect(RESOURCE_CONSENT_VERSION).toBe("resource-email-20261229-v1");
    expect(RESOURCE_SIGNUP_SOURCE).toBe("US patient resources");
  });
  it.each(RESOURCE_IDS)(
    "saves %s pending/unverified through the same handler with no send",
    async resource => {
      const result = await post({
        ...INPUT,
        resource,
        email: " SYNTHETIC@EXAMPLE.TEST ",
      });
      expect(result).toMatchObject({
        status: 200,
        body: CALCULATOR_OPT_IN_SUCCESS,
      });
      expect(result.headers.get("Cache-Control")).toBe("no-store");
      expect(database.rows).toHaveLength(1);
      expect(database.rows[0].email).toBe(INPUT.email);
      expect(parseCalculatorConsent(database.rows[0].message)).toEqual(
        resourceRecord(resource)
      );
      expect(database.transactionOptions).toEqual([
        { isolationLevel: "serializable" },
      ]);
      expect(await exportConfirmedCalculatorSignups()).toMatchObject({
        count: 0,
      });
      expect(fetch).not.toHaveBeenCalled();
    }
  );
  it("leaves calculator-only requests and envelopes unchanged, with no inferred resource", async () => {
    expect(calculatorOptInInputSchema.parse(INPUT)).toEqual({
      ...INPUT,
      attribution: {},
    });
    await post(INPUT);
    expect(database.rows[0].message).toBe(encoded(calculatorRecord()));
    expect(parseCalculatorConsent(database.rows[0].message)).not.toHaveProperty(
      "resource"
    );
    expect(parseCalculatorConsent("legacy calculator signup")).toBeNull();
  });
  it.each([
    { resource: "other" },
    { resource: "Quote-worksheet" },
    { resource: " quote-worksheet" },
    { resource: null },
    { resource: 7 },
    { resource: [] },
    { resource: "" },
    { resource: "quote-worksheet", consent: false },
    { resource: "quote-worksheet", consent: "true" },
    { resource: "quote-worksheet", state: "" },
    { resource: "quote-worksheet", state: "PR" },
    { resource: "quote-worksheet", website: "bot" },
    { resource: "quote-worksheet", source: RESOURCE_SIGNUP_SOURCE },
    { resource: "quote-worksheet", consentWording: RESOURCE_CONSENT },
    { resource: "quote-worksheet", consentVersion: RESOURCE_CONSENT_VERSION },
    { resource: "quote-worksheet", treatment: "private-treatment" },
    { resource: "quote-worksheet", confirmationStatus: "confirmed" },
    { resource: "quote-worksheet", providerConsentWording: RESOURCE_CONSENT },
  ])(
    "rejects invalid or client-forged metadata before DB access (case %#)",
    async fields => {
      expect((await post({ ...INPUT, ...fields })).status).toBe(400);
      expect(getDb).not.toHaveBeenCalled();
    }
  );
  it("requires state and consent even for a resource; drops unapproved attribution without storing private text", async () => {
    expect(
      (await post({ email: INPUT.email, resource: "quote-worksheet" })).status
    ).toBe(400);
    await post({
      ...INPUT,
      resource: "quote-worksheet",
      attribution: {
        utm_source: "private-url",
        utm_medium: "private-treatment",
        utm_campaign: "private-identifier",
      },
    });
    expect(
      parseCalculatorConsent(database.rows[0].message)?.attribution
    ).toEqual({});
    expect(database.rows[0].message).not.toMatch(
      /private-url|private-treatment|private-identifier/
    );
  });
  it.each(["UT", "VT", "WA"])(
    "keeps %s resource signup pending and ineligible",
    async state => {
      await post({ ...INPUT, resource: "plan-comparison", state });
      expect(parseCalculatorConsent(database.rows[0].message)).toMatchObject({
        state,
        confirmationStatus: "pending",
        suppressionStatus: "unverified",
        benefitsMarketingEligible: false,
      });
      await expect(
        reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)
      ).rejects.toThrow(CalculatorReconciliationError);
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it("shares origin and email rate limits across calculator and resource submissions", async () => {
    expect(
      (
        await post({ ...INPUT, resource: "quote-worksheet" }, handler(), {
          origin: "https://untrusted.example.test",
        })
      ).status
    ).toBe(403);
    expect(getDb).not.toHaveBeenCalled();
    const run = handler({ rateLimit: { maxEmail: 1 } });
    expect((await post(INPUT, run)).status).toBe(200);
    expect(
      (await post({ ...INPUT, resource: "quote-worksheet" }, run)).status
    ).toBe(429);
    expect(database.rows).toHaveLength(1);
  });
  it("stays disabled regardless of provider-like flags and never invokes fetch", async () => {
    vi.stubEnv("ZOHO_CONNECTED", "true");
    vi.stubEnv("CALCULATOR_CONFIRMATION_ENABLED", "true");
    await post({ ...INPUT, resource: "quote-worksheet" });
    expect(CALCULATOR_EMAIL_INTEGRATION).toMatchObject({
      connected: false,
      confirmationEnabled: false,
      manualReconciliation: true,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("resource envelope coherence and immutable historical consent", () => {
  it.each([
    { source: CALCULATOR_SIGNUP_SOURCE },
    { consentWording: CALCULATOR_CONSENT },
    { consentVersion: CALCULATOR_CONSENT_VERSION },
    { resource: undefined },
    { resource: "unknown" },
    { resource: null },
    { source: "legacy" },
    { consentWording: "I agree" },
    { consentVersion: "future-version" },
  ])(
    "fails closed for a mixed/unknown stored resource combination (case %#)",
    async fields => {
      const message = encoded({ ...resourceRecord(), ...fields });
      expect(parseCalculatorConsent(message)).toBeNull();
      database.rows = [row(1, message)];
      await post({ ...INPUT, resource: "quote-worksheet" });
      expect(database.rows[0].message).toBe(message);
      expect((await listCalculatorSignups({ page: 1, limit: 50 })).total).toBe(
        0
      );
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it.each(RESOURCE_IDS)(
    "rejects calculator wording with a forged %s identity",
    resource => {
      expect(
        parseCalculatorConsent(encoded(calculatorRecord({ resource })))
      ).toBeNull();
    }
  );
  it.each([
    calculatorRecord(),
    resourceRecord(),
    resourceRecord("estimate-questions"),
  ])(
    "does not replace existing consent, source, resource or timestamp on same-state resubmission (case %#)",
    async existing => {
      const message = encoded(existing, {
        legacyMessage: "Synthetic historical note",
      });
      database.rows = [row(1, message, "SYNTHETIC@EXAMPLE.TEST")];
      await post({ ...INPUT, resource: "plan-comparison" });
      await post(INPUT);
      expect(database.rows[0].message).toBe(message);
      expect(database.events).not.toContain("update");
    }
  );
  it("preserves reconciled resource audit on cross-resource and calculator resubmission", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    await reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN);
    const message = database.rows[0].message;
    await post({ ...INPUT, resource: "estimate-questions" });
    await post(INPUT);
    expect(database.rows[0].message).toBe(message);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(1);
  });
  it("serializes concurrent calculator/resource duplicate submissions without changing the winner", async () => {
    const run = handler();
    const responses = await Promise.all([
      post(INPUT, run),
      post({ ...INPUT, resource: "quote-worksheet" }, run),
    ]);
    expect(responses.map(result => result.body)).toEqual([
      CALCULATOR_OPT_IN_SUCCESS,
      CALCULATOR_OPT_IN_SUCCESS,
    ]);
    expect(database.rows).toHaveLength(1);
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(
      calculatorRecord()
    );
  });
  it("does not infer resource consent for legacy records; explicit new consent preserves legacy text", async () => {
    const message = "Synthetic legacy inquiry";
    database.rows = [row(1, message)];
    expect(
      (
        await listCalculatorSignups({
          source: RESOURCE_SIGNUP_SOURCE,
          page: 1,
          limit: 50,
        })
      ).total
    ).toBe(0);
    await post({ ...INPUT, resource: "quote-worksheet" });
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(
      resourceRecord()
    );
    expect(
      JSON.parse(
        database.rows[0].message!.slice(
          CALCULATOR_CONSENT_MESSAGE_PREFIX.length
        )
      ).legacyMessage
    ).toBe(message);
  });
  it.each(["Unsubscribed", "do not email", "opt-out"])(
    "cannot clear historical suppression (case %#)",
    async legacyMessage => {
      database.rows = [row(1, legacyMessage)];
      await post({ ...INPUT, resource: "quote-worksheet" });
      const message = database.rows[0].message;
      expect(parseCalculatorConsent(message)?.suppressionStatus).toBe(
        "suppressed"
      );
      await expect(
        reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)
      ).rejects.toThrow(CalculatorReconciliationError);
      await post(INPUT);
      expect(database.rows[0].message).toBe(message);
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it("cannot clear a public changed-state downgrade and preserves original resource consent and audit", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    await reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN);
    const original = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    await post({ ...INPUT, resource: "plan-comparison", state: "NY" });
    const changed = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    expect(changed.reconciliationAudit).toEqual(original.reconciliationAudit);
    expect(changed.calculatorConsent).toEqual({
      ...original.calculatorConsent,
      suppressionStatus: "unverified",
    });
    expect(changed.stateChangeAudit).toEqual({
      submittedState: "NY",
      submittedAtUTC: NOW.toISOString(),
    });
    await expect(
      reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)
    ).rejects.toThrow(CalculatorReconciliationError);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
});

describe("manual resource confirmation evidence and safe export", () => {
  it("requires exact approved provider wording before reconciling a resource", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    const original = database.rows[0].message;
    await expect(reconcileCalculatorSignup(RECONCILE, ADMIN)).rejects.toThrow(
      CalculatorReconciliationError
    );
    expect(database.rows[0].message).toBe(original);
    for (const wording of [CALCULATOR_CONSENT, "I agree", true, null]) {
      const invalid = { ...RECONCILE, providerConsentWording: wording };
      expect(
        calculatorReconciliationInputSchema.safeParse(invalid).success
      ).toBe(false);
      await expect(
        reconcileCalculatorSignup(invalid as any, ADMIN)
      ).rejects.toThrow(CalculatorReconciliationError);
    }
    expect(await reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)).toEqual({
      success: true,
    });
    const envelope = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    expect(envelope.reconciliationAudit).toEqual({
      adminId: 7,
      checkedAtUTC: CHECKED_AT.toISOString(),
      confirmedAtUTC: RECONCILE.confirmedAt,
      provider: "Zoho Campaigns",
      list: "DentaSmart US Calculator Opt-ins",
      evidenceReference: RECONCILE.evidenceReference,
      providerConsentWording: RESOURCE_CONSENT,
    });
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(
      resourceRecord("quote-worksheet", {
        confirmationStatus: "confirmed",
        confirmedAt: RECONCILE.confirmedAt,
        suppressionStatus: "clear",
      })
    );
    expect(fetch).not.toHaveBeenCalled();
  });
  it("retains exact resource reconciliation audit on replay, rejecting missing or different evidence", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    await reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN);
    const message = database.rows[0].message;
    await reconcileCalculatorSignup(RESOURCE_RECONCILE, {
      actorAdminId: 8,
      now: () => CHECKED_AT,
    });
    await expect(reconcileCalculatorSignup(RECONCILE, ADMIN)).rejects.toThrow(
      CalculatorReconciliationError
    );
    await expect(
      reconcileCalculatorSignup(
        { ...RESOURCE_RECONCILE, evidenceReference: "synthetic-other" },
        ADMIN
      )
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(database.rows[0].message).toBe(message);
  });
  it("cannot confer resource confirmation using an old calculator audit or unaudited metadata", async () => {
    const consent = resourceRecord("quote-worksheet", {
      confirmationStatus: "confirmed",
      confirmedAt: RECONCILE.confirmedAt,
      suppressionStatus: "clear",
    });
    const audit = {
      adminId: 7,
      checkedAtUTC: CHECKED_AT.toISOString(),
      confirmedAtUTC: RECONCILE.confirmedAt,
      provider: "Zoho Campaigns",
      list: "DentaSmart US Calculator Opt-ins",
      evidenceReference: RECONCILE.evidenceReference,
    };
    for (const extra of [
      {},
      { reconciliationAudit: audit },
      {
        reconciliationAudit: {
          ...audit,
          providerConsentWording: CALCULATOR_CONSENT,
        },
      },
    ]) {
      database.rows = [row(1, encoded(consent, extra))];
      expect(parseCalculatorConsent(database.rows[0].message)).toBeNull();
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  });
  it("rejects resource attestation for calculator identity, preserving old reconciliation behavior", async () => {
    await post(INPUT);
    await expect(
      reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)
    ).rejects.toThrow(CalculatorReconciliationError);
    await reconcileCalculatorSignup(RECONCILE, ADMIN);
    const envelope = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    expect(envelope.reconciliationAudit).not.toHaveProperty(
      "providerConsentWording"
    );
    expect(
      (await exportConfirmedCalculatorSignups()).csv.split("\r\n")[0]
    ).toBe(
      '"email","state","source","consentAt","consentVersion","confirmedAt","suppressionStatus"'
    );
  });
  it("exports all confirmed eligible sources, adding resource column only when needed", async () => {
    await post(INPUT);
    await reconcileCalculatorSignup(RECONCILE, ADMIN);
    await post({
      ...INPUT,
      email: "synthetic-resource@example.test",
      resource: "plan-comparison",
    });
    await reconcileCalculatorSignup(
      { ...RESOURCE_RECONCILE, email: "synthetic-resource@example.test" },
      ADMIN
    );
    await post({
      ...INPUT,
      email: "synthetic-pending@example.test",
      resource: "estimate-questions",
    });
    const exported = await exportConfirmedCalculatorSignups();
    expect(exported.count).toBe(2);
    const lines = exported.csv.trim().split("\r\n");
    expect(lines[0]).toBe(
      '"email","state","source","consentAt","consentVersion","confirmedAt","suppressionStatus","resource"'
    );
    expect(
      lines.find(line => line.includes('"synthetic@example.test"'))
    ).toMatch(/,""$/);
    expect(
      lines.find(line => line.includes('"synthetic-resource@example.test"'))
    ).toContain('"US patient resources"');
    expect(
      lines.find(line => line.includes('"synthetic-resource@example.test"'))
    ).toMatch(/,"plan-comparison"$/);
    expect(exported.csv).not.toContain("synthetic-pending@example.test");
    expect(exported.csv).not.toContain(RESOURCE_CONSENT);
    expect(exported.csv).not.toContain(RECONCILE.evidenceReference);
  });
  it("deduplicates before source filtering so a legacy duplicate opt-out cannot disappear", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    await reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN);
    database.rows.push(row(200, "Unsubscribed", "SYNTHETIC@EXAMPLE.TEST"));
    const result = await listCalculatorSignups({
      source: RESOURCE_SIGNUP_SOURCE,
      status: "suppressed",
      page: 1,
      limit: 50,
    });
    expect(result.total).toBe(1);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    await expect(
      reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)
    ).rejects.toThrow(CalculatorReconciliationError);
  });
  it("fails safely on DB errors without logging data or returning empty success", async () => {
    const logs = [
      vi.spyOn(console, "log"),
      vi.spyOn(console, "warn"),
      vi.spyOn(console, "error"),
    ];
    database.failRead = new Error("synthetic-private-error");
    const result = await post({ ...INPUT, resource: "quote-worksheet" });
    expect(result.status).toBe(503);
    expect(JSON.stringify(result.body)).not.toContain(
      "synthetic-private-error"
    );
    await expect(exportConfirmedCalculatorSignups()).rejects.toThrow(
      CalculatorOptInUnavailableError
    );
    await expect(
      reconcileCalculatorSignup(RESOURCE_RECONCILE, ADMIN)
    ).rejects.toThrow(CalculatorOptInUnavailableError);
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });
});

describe("existing admin source filter and legacy protections", () => {
  it("filters both approved sources before pagination without inferring legacy resource signup", async () => {
    database.rows = [
      row(1, encoded(calculatorRecord())),
      row(2, encoded(resourceRecord()), "synthetic-resource@example.test"),
      row(3, "Legacy resource inquiry", "synthetic-legacy@example.test"),
    ];
    const admin = leadsRouter.createCaller(await adminContext());
    expect(
      (
        await admin.calculatorList({
          source: RESOURCE_SIGNUP_SOURCE,
          page: 1,
          limit: 1,
        })
      ).leads[0].consent.resource
    ).toBe("quote-worksheet");
    expect(
      (
        await admin.calculatorList({
          source: CALCULATOR_SIGNUP_SOURCE,
          page: 1,
          limit: 1,
        })
      ).total
    ).toBe(1);
    expect((await admin.calculatorList({ page: 1, limit: 50 })).total).toBe(2);
    await expect(
      admin.calculatorList({ source: "legacy" as any })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(
      calculatorSignupsInputSchema.safeParse({
        source: "legacy",
        page: 1,
        limit: 50,
      }).success
    ).toBe(false);
  });
  it("keeps listing, export and resource reconciliation admin-only", async () => {
    const publicCaller = leadsRouter.createCaller(context());
    await expect(
      publicCaller.calculatorList({ source: RESOURCE_SIGNUP_SOURCE })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(publicCaller.calculatorExport()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(
      publicCaller.calculatorReconcile(RESOURCE_RECONCILE)
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(getDb).not.toHaveBeenCalled();
  });
  it("takes resource reconciliation actor from authenticated admin and keeps the existing list", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    // Fixed historical confirmation time is earlier than the real server check.
    await leadsRouter
      .createCaller(await adminContext())
      .calculatorReconcile(RESOURCE_RECONCILE);
    const lead = (await listCalculatorSignups({ page: 1, limit: 50 })).leads[0];
    expect(lead.reconciliationAudit).toMatchObject({
      adminId: 1001,
      list: "DentaSmart US Calculator Opt-ins",
      providerConsentWording: RESOURCE_CONSENT,
    });
  });
  it("keeps pending resource identities out of generic lead exports and deletion", async () => {
    await post({ ...INPUT, resource: "quote-worksheet" });
    expect(await getAllLeadsForExport({ source: "benefits-waitlist" })).toEqual(
      []
    );
    expect(
      await deleteLeads([
        { source: "benefits-waitlist", id: database.rows[0].id },
      ])
    ).toBe(0);
    await expect(
      waitlistRouter
        .createCaller(context())
        .joinBenefits({
          name: "Synthetic",
          email: "synthetic-other@example.test",
          message: encoded(resourceRecord()),
        })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(database.rows).toHaveLength(1);
  });
});
