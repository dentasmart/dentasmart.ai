import express from "express";
import request from "supertest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import type { Request, Response } from "express";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./db";
import {
  CALCULATOR_CONSENT_MESSAGE_PREFIX,
  CALCULATOR_EMAIL_INTEGRATION,
  CALCULATOR_OPT_IN_SUCCESS,
  CalculatorOptInUnavailableError,
  CalculatorReconciliationError,
  calculatorOptInInputSchema,
  calculatorReconciliationInputSchema,
  createCalculatorOptInHandler,
  exportConfirmedCalculatorSignups,
  isCalculatorConsentMessage,
  listCalculatorSignups,
  parseCalculatorConsent,
  reconcileCalculatorSignup,
  type CalculatorOptInDependencies,
  type CalculatorWaitlistRow,
} from "./calculatorOptIn";
import {
  CALCULATOR_CONSENT,
  CALCULATOR_CONSENT_VERSION,
  CALCULATOR_SIGNUP_SOURCE,
  CALCULATOR_STATES,
  calculatorMarketingReady,
  type CalculatorConsentRecord,
} from "../shared/calculatorOptIn";

// Only the DB/external boundary is mocked. Validation, SQL conditions, persistence
// decisions, public handler, parser, and export filtering all execute real code.
vi.mock("./db", () => ({ getDb: vi.fn() }));
const FIXED_NOW = new Date("2026-12-19T16:00:00.000Z");
const OLD_DATE = new Date("2024-01-02T03:04:05.000Z");
const VALID_INPUT = { email: "person@example.com", state: "CA", consent: true };
type FullRow = CalculatorWaitlistRow & {
  name: string | null;
  phone: string | null;
};
function record(
  overrides: Partial<CalculatorConsentRecord> = {}
): CalculatorConsentRecord {
  return {
    kind: "calculator-email-consent",
    source: CALCULATOR_SIGNUP_SOURCE,
    state: "CA",
    consentWording: CALCULATOR_CONSENT,
    consentVersion: CALCULATOR_CONSENT_VERSION,
    consentAt: FIXED_NOW.toISOString(),
    confirmationStatus: "pending",
    confirmedAt: null,
    suppressionStatus: "unverified",
    benefitsMarketingEligible: true,
    attribution: {},
    ...overrides,
  };
}
function confirmed(
  overrides: Partial<CalculatorConsentRecord> = {}
): CalculatorConsentRecord {
  return record({
    confirmationStatus: "confirmed",
    confirmedAt: "2026-12-19T16:01:00.000Z",
    suppressionStatus: "clear",
    ...overrides,
  });
}
function encoded(consent: unknown, legacyMessage?: string): string {
  const candidate = consent as CalculatorConsentRecord | null;
  const reconciliationAudit =
    candidate?.confirmationStatus === "confirmed"
      ? {
          adminId: 7,
          checkedAtUTC: "2026-12-19T16:02:00.000Z",
          confirmedAtUTC: candidate.confirmedAt,
          provider: "Zoho Campaigns",
          list: "DentaSmart US Calculator Opt-ins",
          evidenceReference: "fixture-evidence-001",
        }
      : undefined;
  return (
    CALCULATOR_CONSENT_MESSAGE_PREFIX +
    JSON.stringify({
      calculatorConsent: consent,
      ...(legacyMessage === undefined ? {} : { legacyMessage }),
      ...(reconciliationAudit ? { reconciliationAudit } : {}),
    })
  );
}
function row(
  id: number,
  email: string,
  message: string | null,
  overrides: Partial<FullRow> = {}
): FullRow {
  return {
    id,
    email,
    message,
    createdAt: OLD_DATE,
    name: "Original Name",
    phone: "+15555550123",
    ...overrides,
  };
}

/** Minimal DB adapter: compiles the actual Drizzle predicate and serializes locks.
 * It does not implement consent logic or any handler/list/export decisions. */
class FakeDatabase {
  rows: FullRow[] = [];
  events: string[] = [];
  transactionOptions: unknown[] = [];
  failRead: unknown = null;
  failWrite: unknown = null;
  transientFailures: unknown[] = [];
  insertRace: (() => void) | null = null;
  private tail: Promise<void> = Promise.resolve();
  private dialect = new MySqlDialect();
  private nextId = 100;

  select() {
    const database = this;
    let condition: SQL | undefined;
    const execute = () => {
      if (database.failRead) throw database.failRead;
      database.events.push(condition ? "lower-email-read" : "list-read");
      let rows = database.rows;
      if (condition) {
        const query = database.dialect.sqlToQuery(condition);
        expect(query.sql).toContain("LOWER(");
        const email = query.params[0] as string;
        rows = rows.filter(item => item.email.toLowerCase() === email);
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
        database.events.push("row-lock");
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
          this.events.push("upsert");
          expect(Object.keys(options.set)).toEqual(["id"]);
          if (this.failWrite) throw this.failWrite;
          if (this.insertRace) {
            const race = this.insertRace;
            this.insertRace = null;
            race();
          }
          if (
            !this.rows.some(
              item => item.email.toLowerCase() === values.email.toLowerCase()
            )
          ) {
            this.rows.push({
              id: this.nextId++,
              ...values,
              createdAt: FIXED_NOW,
              name: null,
              phone: null,
            });
          }
        },
      }),
    };
  }
  update() {
    return {
      set: (values: Record<string, unknown>) => ({
        where: async (condition: SQL) => {
          this.events.push("update");
          expect(Object.keys(values)).toEqual(["message"]);
          if (this.failWrite) throw this.failWrite;
          const query = this.dialect.sqlToQuery(condition);
          const existing = this.rows.find(item => item.id === query.params[0]);
          expect(existing).toBeDefined();
          Object.assign(existing!, values);
        },
      }),
    };
  }
  async transaction(
    work: (transaction: FakeDatabase) => Promise<void>,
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
      if (this.transientFailures.length) throw this.transientFailures.shift();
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
function app(dependencies: CalculatorOptInDependencies = {}) {
  const application = express();
  application.use(express.json({ limit: "4kb" }));
  // app.all tests the handler's own non-mutating method guard; production mounts POST.
  application.all(
    "/api/calculator-opt-in",
    createCalculatorOptInHandler({ now: () => FIXED_NOW, ...dependencies })
  );
  return application;
}
function post(
  application: ReturnType<typeof app>,
  input: unknown = VALID_INPUT
) {
  return request(application)
    .post("/api/calculator-opt-in")
    .set("Origin", "https://dentasmart.ai")
    .send(input as any);
}
async function direct(
  handler: ReturnType<typeof createCalculatorOptInHandler>,
  email: string,
  source: string,
  headers: Record<string, string> = {}
) {
  let status = 200;
  let body: any;
  const req = {
    method: "POST",
    protocol: "https",
    socket: { remoteAddress: source },
    body: { ...VALID_INPUT, email },
    get: (key: string) =>
      ({ origin: "https://dentasmart.ai", ...headers })[key],
  } as unknown as Request;
  const res = {
    setHeader: vi.fn(),
    status: (code: number) => {
      status = code;
      return res;
    },
    json: (value: unknown) => {
      body = value;
      return res;
    },
  } as unknown as Response;
  await handler(req, res, vi.fn());
  return { status, body };
}
beforeEach(() => {
  database = new FakeDatabase();
  vi.mocked(getDb)
    .mockReset()
    .mockResolvedValue(database as never);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("strict public input and privacy", () => {
  it("saves a UTC pending/unverified consent with exact source, wording and version", async () => {
    const response = await post(app(), {
      ...VALID_INPUT,
      email: "  PERSON@EXAMPLE.COM ",
      website: "",
    });
    expect(response.status).toBe(200);
    expect(response.body).toEqual(CALCULATOR_OPT_IN_SUCCESS);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(database.rows).toHaveLength(1);
    expect(database.rows[0].email).toBe("person@example.com");
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(record());
    expect(database.rows[0].name).toBeNull();
    expect(database.rows[0].phone).toBeNull();
    expect(database.transactionOptions).toEqual([
      { isolationLevel: "serializable" },
    ]);
  });
  it.each([
    { ...VALID_INPUT, email: "invalid" },
    { ...VALID_INPUT, email: "a".repeat(310) + "@example.com" },
    { ...VALID_INPUT, email: 42 },
    { ...VALID_INPUT, consent: false },
    { ...VALID_INPUT, consent: "true" },
    { email: VALID_INPUT.email, state: "CA" },
    { ...VALID_INPUT, state: "PR" },
    { ...VALID_INPUT, state: "ZZ" },
    { ...VALID_INPUT, state: "ca" },
    { ...VALID_INPUT, state: "" },
    { ...VALID_INPUT, website: "bot" },
    { ...VALID_INPUT, website: " " },
    { ...VALID_INPUT, website: null },
    { ...VALID_INPUT, treatment: "implant" },
    { ...VALID_INPUT, health: "sensitive" },
    { ...VALID_INPUT, cost: 123 },
    { ...VALID_INPUT, url: "https://example.com/?email=a" },
    { ...VALID_INPUT, identifier: "visitor-1" },
    { ...VALID_INPUT, confirmationStatus: "confirmed" },
    { ...VALID_INPUT, suppressionStatus: "clear" },
    {
      ...VALID_INPUT,
      attribution: { utm_source: "google", utm_term: "implant" },
    },
    {
      ...VALID_INPUT,
      attribution: { referrer: "https://example.com/private" },
    },
    { ...VALID_INPUT, attribution: { utm_source: 123 } },
    { ...VALID_INPUT, attribution: [] },
    { ...VALID_INPUT, attribution: null },
    { ...VALID_INPUT, attribution: { utm_campaign: "x".repeat(161) } },
  ])(
    "rejects invalid/unchecked/private input without accessing DB: %j",
    async input => {
      const response = await post(app(), input);
      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(getDb).not.toHaveBeenCalled();
      expect(database.rows).toHaveLength(0);
      expect(response.text).not.toContain("implant");
    }
  );
  it("accepts exactly 50 states plus DC", () => {
    expect(CALCULATOR_STATES).toHaveLength(51);
    for (const [state] of CALCULATOR_STATES)
      expect(
        calculatorOptInInputSchema.safeParse({ ...VALID_INPUT, state }).success
      ).toBe(true);
  });
  it("retains only enumerated campaign values; drops URLs, health text and identifiers", async () => {
    const first = await post(app(), {
      ...VALID_INPUT,
      attribution: {
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "dental_cost_comparison",
      },
    });
    expect(first.status).toBe(200);
    expect(
      parseCalculatorConsent(database.rows[0].message)?.attribution
    ).toEqual({
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: "dental_cost_comparison",
    });
    await post(app(), {
      ...VALID_INPUT,
      email: "other@example.com",
      attribution: {
        utm_source: "https://x.test/?email=person@example.com",
        utm_medium: "implant treatment",
        utm_campaign: "visitor-identifier",
      },
    });
    expect(
      parseCalculatorConsent(database.rows[1].message)?.attribution
    ).toEqual({});
    const serialized = JSON.stringify(database.rows);
    expect(serialized).not.toContain("https://x.test");
    expect(serialized).not.toContain("implant treatment");
    expect(serialized).not.toContain("visitor-identifier");
  });
  it("does not persist referer, IP, user agent, cookies, or forwarded identifiers", async () => {
    const response = await post(app())
      .set("Referer", "https://dentasmart.ai/calculator?procedure=private")
      .set("User-Agent", "private-user-agent")
      .set("X-Forwarded-For", "192.0.2.123")
      .set("Cookie", "tracking=private-cookie");
    expect(response.status).toBe(200);
    const stored = JSON.stringify(database.rows);
    for (const value of [
      "procedure=private",
      "private-user-agent",
      "192.0.2.123",
      "private-cookie",
    ])
      expect(stored).not.toContain(value);
  });
});

describe("origin, HTTP, rate limits and unavailable DB", () => {
  it.each([
    "https://evil.example",
    "https://dentasmart.ai.evil.example",
    "http://dentasmart.ai",
    "https://www.dentasmart.ai",
    "null",
    "https://dentasmart.ai/",
    "https://dentasmart.ai:444",
  ])("rejects unexpected Origin %s before DB access", async origin => {
    const response = await request(app())
      .post("/api/calculator-opt-in")
      .set("Origin", origin)
      .send(VALID_INPUT);
    expect(response.status).toBe(403);
    expect(getDb).not.toHaveBeenCalled();
    expect(response.headers["cache-control"]).toBe("no-store");
  });
  it("rejects absent Origin and cross-site fetch metadata even with trusted Origin", async () => {
    expect(
      (await request(app()).post("/api/calculator-opt-in").send(VALID_INPUT))
        .status
    ).toBe(403);
    expect((await post(app()).set("Sec-Fetch-Site", "cross-site")).status).toBe(
      403
    );
    expect(getDb).not.toHaveBeenCalled();
  });
  it("accepts trusted HTTPS without cookies and local exact loopback only outside production", async () => {
    expect(
      (await post(app()).set("Sec-Fetch-Site", "same-origin")).status
    ).toBe(200);
    const local = await request(app())
      .post("/api/calculator-opt-in")
      .set("Host", "localhost:3000")
      .set("Origin", "http://localhost:3000")
      .send(VALID_INPUT);
    expect(local.status).toBe(200);
    const attacker = await request(app())
      .post("/api/calculator-opt-in")
      .set("Host", "evil.example")
      .set("Origin", "http://evil.example")
      .send(VALID_INPUT);
    expect(attacker.status).toBe(403);
    vi.stubEnv("NODE_ENV", "production");
    expect(
      (
        await request(app())
          .post("/api/calculator-opt-in")
          .set("Host", "localhost:3000")
          .set("Origin", "http://localhost:3000")
          .send(VALID_INPUT)
      ).status
    ).toBe(403);
  });
  it.each(["get", "put", "delete", "patch"] as const)(
    "%s cannot mutate or confirm",
    async method => {
      const response = await request(app())
        [method]("/api/calculator-opt-in")
        .set("Origin", "https://dentasmart.ai");
      expect(response.status).toBe(405);
      expect(response.headers.allow).toBe("POST");
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(getDb).not.toHaveBeenCalled();
    }
  );
  it("bounds network requests and ignores spoofed forwarded IPs", async () => {
    const application = app({ rateLimit: { maxNetwork: 2, maxEmail: 10 } });
    expect(
      (
        await post(application, {
          ...VALID_INPUT,
          email: "one@example.com",
        }).set("X-Forwarded-For", "192.0.2.1")
      ).status
    ).toBe(200);
    expect(
      (
        await post(application, {
          ...VALID_INPUT,
          email: "two@example.com",
        }).set("X-Forwarded-For", "192.0.2.2")
      ).status
    ).toBe(200);
    expect(
      (
        await post(application, {
          ...VALID_INPUT,
          email: "three@example.com",
        }).set("X-Forwarded-For", "192.0.2.3")
      ).status
    ).toBe(429);
    expect(database.rows).toHaveLength(2);
  });
  it("limits normalized email across network sources", async () => {
    const handler = createCalculatorOptInHandler({
      now: () => FIXED_NOW,
      rateLimit: { maxEmail: 2 },
    });
    expect(
      (await direct(handler, "PERSON@EXAMPLE.COM", "192.0.2.1")).status
    ).toBe(200);
    expect(
      (await direct(handler, " person@example.com ", "192.0.2.2")).status
    ).toBe(200);
    expect(
      (await direct(handler, "person@example.com", "192.0.2.3")).status
    ).toBe(429);
    expect(database.rows).toHaveLength(1);
  });
  it("fails closed at map capacity without evicting active limits", async () => {
    const handler = createCalculatorOptInHandler({
      now: () => FIXED_NOW,
      rateLimit: { maxKeys: 3 },
    });
    expect((await direct(handler, "one@example.com", "192.0.2.1")).status).toBe(
      200
    );
    expect((await direct(handler, "two@example.com", "192.0.2.2")).status).toBe(
      429
    );
    expect(database.rows).toHaveLength(1);
  });
  it("expires in-memory buckets", async () => {
    let time = FIXED_NOW;
    const handler = createCalculatorOptInHandler({
      now: () => time,
      rateLimit: { maxKeys: 3, maxEmail: 1, windowMs: 1000 },
    });
    expect((await direct(handler, "one@example.com", "192.0.2.1")).status).toBe(
      200
    );
    expect((await direct(handler, "one@example.com", "192.0.2.1")).status).toBe(
      429
    );
    time = new Date(FIXED_NOW.getTime() + 1001);
    expect((await direct(handler, "two@example.com", "192.0.2.2")).status).toBe(
      200
    );
  });
  it("returns generic 503 when DB is unavailable, never false success", async () => {
    vi.mocked(getDb).mockResolvedValue(null);
    const response = await post(app());
    expect(response.status).toBe(503);
    expect(response.body.success).toBe(false);
    expect(response.body.confirmationStatus).toBeUndefined();
    expect(response.headers["cache-control"]).toBe("no-store");
  });
  it.each(["acquisition", "read", "write"])(
    "does not log or expose raw data on %s DB failure",
    async failure => {
      const logs = [
        vi.spyOn(console, "log"),
        vi.spyOn(console, "warn"),
        vi.spyOn(console, "error"),
        vi.spyOn(console, "info"),
        vi.spyOn(console, "debug"),
      ];
      const error = new Error(
        "SQL person@example.com 192.0.2.123 secret-health-data"
      );
      if (failure === "acquisition") vi.mocked(getDb).mockRejectedValue(error);
      if (failure === "read") database.failRead = error;
      if (failure === "write") database.failWrite = error;
      const response = await post(app());
      expect(response.status).toBe(503);
      expect(response.text).not.toMatch(
        /person@example|192\.0\.2|secret-health|SQL/
      );
      for (const log of logs) expect(log).not.toHaveBeenCalled();
      expect(database.rows).toHaveLength(0);
    }
  );
  it("integration remains disabled even with provider-like environment flags", () => {
    vi.stubEnv("ZOHO_CONNECTED", "true");
    vi.stubEnv("CALCULATOR_CONFIRMATION_ENABLED", "true");
    expect(CALCULATOR_EMAIL_INTEGRATION).toEqual({
      provider: "zoho",
      connected: false,
      confirmationEnabled: false,
      publicFormAvailable: true,
      manualReconciliation: true,
    });
  });
});

describe("atomic deduplication and historical preservation", () => {
  it("case-insensitive duplicates keep consent timestamp, state, attribution and original row metadata", async () => {
    const oldConsent = record({
      consentAt: "2025-01-02T03:04:05.000Z",
      attribution: {
        utm_source: "partner",
        utm_medium: "newsletter",
        utm_campaign: "dental_cost_comparison",
      },
    });
    database.rows = [
      row(1, "Person@Example.COM", encoded(oldConsent, "old message")),
    ];
    const before = { ...database.rows[0] };
    const response = await post(app(), {
      ...VALID_INPUT,
      email: " person@example.com ",
      attribution: { utm_source: "google" },
    });
    expect(response.body).toEqual(CALCULATOR_OPT_IN_SUCCESS);
    expect(database.rows).toEqual([before]);
    expect(database.events).not.toContain("upsert");
    expect(database.events).not.toContain("update");
    expect(database.events).toContain("lower-email-read");
  });
  it("keeps existing confirmed consent and suppression on exact-state resubmission without claiming confirmation publicly", async () => {
    database.rows = [
      row(
        1,
        "person@example.com",
        encoded(confirmed({ suppressionStatus: "suppressed" }))
      ),
    ];
    const before = database.rows[0].message;
    expect((await post(app())).body).toEqual(CALCULATOR_OPT_IN_SUCCESS);
    expect(database.rows[0].message).toBe(before);
    expect(parseCalculatorConsent(before)?.confirmationStatus).toBe(
      "confirmed"
    );
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
  it("attaches explicit NEW pending consent to a legacy row and preserves all old fields/message", async () => {
    const legacy =
      "Original note: I would like information. <b>Keep exact whitespace</b>\n";
    database.rows = [row(7, "PERSON@EXAMPLE.COM", legacy)];
    const before = { ...database.rows[0] };
    expect((await listCalculatorSignups({ page: 1, limit: 20 })).total).toBe(0);
    await post(app());
    expect(database.rows[0]).toMatchObject({
      id: before.id,
      email: before.email,
      name: before.name,
      phone: before.phone,
      createdAt: before.createdAt,
    });
    const envelope = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    expect(envelope.legacyMessage).toBe(legacy);
    expect(envelope.calculatorConsent).toEqual(record());
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
  it.each([
    "unsubscribed",
    "optout",
    "opt-out",
    "opt_out",
    "opted out",
    "suppressed",
    "do not email",
    "remove me",
  ])("preserves conservative prior opt-out %s", async legacy => {
    database.rows = [row(1, "person@example.com", legacy)];
    await post(app());
    const consent = parseCalculatorConsent(database.rows[0].message)!;
    expect(consent.suppressionStatus).toBe("suppressed");
    expect(consent.confirmationStatus).toBe("pending");
    expect(
      (
        await listCalculatorSignups({
          status: "suppressed",
          page: 1,
          limit: 10,
        })
      ).total
    ).toBe(1);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    await post(app());
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(consent);
  });
  it.each([
    null,
    "",
    "unknown",
    '{"status":"confirmed"}',
    "email sent years ago",
  ])(
    "does not infer consent or suppression-clear from legacy message %j",
    async legacy => {
      database.rows = [row(1, "person@example.com", legacy)];
      expect(parseCalculatorConsent(legacy)).toBeNull();
      await post(app());
      expect(parseCalculatorConsent(database.rows[0].message)).toMatchObject({
        suppressionStatus: "unverified",
        confirmationStatus: "pending",
        confirmedAt: null,
        consentAt: FIXED_NOW.toISOString(),
      });
    }
  );
  it("serializes concurrent mixed-case insert submissions into one row without resetting metadata", async () => {
    const application = app({ rateLimit: { maxEmail: 10 } });
    const responses = await Promise.all(
      ["Person@example.com", "PERSON@EXAMPLE.COM", "person@example.com"].map(
        email => post(application, { ...VALID_INPUT, email })
      )
    );
    expect(responses.map(response => response.status)).toEqual([200, 200, 200]);
    expect(responses.map(response => response.body)).toEqual([
      CALCULATOR_OPT_IN_SUCCESS,
      CALCULATOR_OPT_IN_SUCCESS,
      CALCULATOR_OPT_IN_SUCCESS,
    ]);
    expect(database.rows).toHaveLength(1);
    expect(database.events.filter(event => event === "upsert")).toHaveLength(1);
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(record());
  });
  it("re-reads an upsert insert-race winner and preserves its old metadata", async () => {
    const winner = row(9, "PERSON@EXAMPLE.COM", "prior opt-out");
    database.insertRace = () => {
      database.rows.push(winner);
    };
    expect((await post(app())).status).toBe(200);
    expect(database.rows).toHaveLength(1);
    expect(database.rows[0]).toMatchObject({
      id: 9,
      email: winner.email,
      name: winner.name,
      phone: winner.phone,
      createdAt: winner.createdAt,
    });
    expect(
      parseCalculatorConsent(database.rows[0].message)?.suppressionStatus
    ).toBe("suppressed");
    expect(
      JSON.parse(
        database.rows[0].message!.slice(
          CALCULATOR_CONSENT_MESSAGE_PREFIX.length
        )
      ).legacyMessage
    ).toBe("prior opt-out");
    expect(
      database.events.filter(event => event === "lower-email-read")
    ).toHaveLength(2);
  });
  it("preserves an existing structured insert-race winner unchanged", async () => {
    const winner = row(
      9,
      "person@example.com",
      encoded(record({ consentAt: "2020-01-01T00:00:00.000Z" }))
    );
    database.insertRace = () => {
      database.rows.push(winner);
    };
    await post(app());
    expect(database.rows).toEqual([winner]);
    expect(database.events).not.toContain("update");
  });
  it.each(["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT", "ER_DUP_ENTRY"])(
    "retries a rolled-back %s transaction",
    async code => {
      database.transientFailures = [{ cause: { code } }];
      expect((await post(app())).status).toBe(200);
      expect(database.transactionOptions).toHaveLength(2);
      expect(parseCalculatorConsent(database.rows[0].message)?.consentAt).toBe(
        FIXED_NOW.toISOString()
      );
    }
  );
  it("bounds retries and never reports a failed write as saved", async () => {
    database.transientFailures = Array.from({ length: 4 }, () => ({
      code: "ER_LOCK_DEADLOCK",
    }));
    expect((await post(app())).status).toBe(503);
    expect(database.transactionOptions).toHaveLength(3);
    expect(database.rows).toHaveLength(0);
  });
  it("never truncates an oversized legacy TEXT message", async () => {
    const original = "é".repeat(32_600);
    database.rows = [row(1, "person@example.com", original)];
    expect((await post(app())).status).toBe(503);
    expect(database.rows[0].message).toBe(original);
  });
  it.each([
    encoded({ ...confirmed(), consentVersion: "unknown-version" }),
    CALCULATOR_CONSENT_MESSAGE_PREFIX + "not-json",
  ])(
    "does not replace invalid/unknown-version structured audit on resubmission",
    async message => {
      database.rows = [row(1, "person@example.com", message)];
      expect((await post(app())).status).toBe(200);
      expect(database.rows[0].message).toBe(message);
      expect(parseCalculatorConsent(message)).toBeNull();
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it.each(["UT", "VT", "WA"])(
    "new %s submissions stay pending/unverified and benefits-ineligible",
    async state => {
      await post(app(), { ...VALID_INPUT, state });
      const consent = parseCalculatorConsent(database.rows[0].message)!;
      expect(consent).toMatchObject({
        state,
        benefitsMarketingEligible: false,
        confirmationStatus: "pending",
        suppressionStatus: "unverified",
      });
      expect(calculatorMarketingReady(consent)).toBe(false);
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it.each(["UT", "VT", "WA"])(
    "confirmed CA duplicate submitted as %s is suppressed without replacing historical consent",
    async state => {
      const original = confirmed();
      database.rows = [
        row(1, "PERSON@EXAMPLE.COM", encoded(original, "historical note")),
      ];
      expect((await post(app(), { ...VALID_INPUT, state })).body).toEqual(
        CALCULATOR_OPT_IN_SUCCESS
      );
      expect(parseCalculatorConsent(database.rows[0].message)).toEqual({
        ...original,
        suppressionStatus: "suppressed",
      });
      expect(
        JSON.parse(
          database.rows[0].message!.slice(
            CALCULATOR_CONSENT_MESSAGE_PREFIX.length
          )
        ).legacyMessage
      ).toBe("historical note");
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
      await post(app());
      expect(
        parseCalculatorConsent(database.rows[0].message)?.suppressionStatus
      ).toBe("suppressed");
    }
  );
  it("changed eligible state invalidates marketing clearance, retaining original consent and confirmation", async () => {
    const original = confirmed();
    database.rows = [row(1, "person@example.com", encoded(original))];
    await post(app(), { ...VALID_INPUT, state: "NY" });
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual({
      ...original,
      suppressionStatus: "unverified",
    });
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
  it("duplicate historical rows do not multiply signup counts or bypass a prior opt-out", async () => {
    database.rows = [
      row(1, "Person@example.com", encoded(confirmed())),
      row(2, "PERSON@EXAMPLE.COM", "Unsubscribed"),
    ];
    const list = await listCalculatorSignups({ page: 1, limit: 10 });
    expect(list.total).toBe(1);
    expect(list.leads[0].consent.suppressionStatus).toBe("suppressed");
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
});

describe("strict stored envelope parsing", () => {
  it("detects reserved markers independently from validated metadata", () => {
    expect(isCalculatorConsentMessage(encoded(record()))).toBe(true);
    expect(
      isCalculatorConsentMessage(
        CALCULATOR_CONSENT_MESSAGE_PREFIX + "broken-json"
      )
    ).toBe(true);
    for (const value of [
      null,
      undefined,
      1,
      {},
      "legacy message",
      " " + encoded(record()),
    ])
      expect(isCalculatorConsentMessage(value)).toBe(false);
  });
  it.each([
    null,
    undefined,
    123,
    {},
    "plain legacy",
    JSON.stringify({ calculatorConsent: confirmed() }),
    CALCULATOR_CONSENT_MESSAGE_PREFIX + "{",
    encoded(null),
    encoded({ ...record(), unknownMetadata: "clear" }),
    encoded({ ...record(), consentVersion: "older-version" }),
    encoded({ ...record(), consentWording: "I agree" }),
    encoded({ ...record(), source: "old waitlist" }),
    encoded({ ...record(), kind: "unknown" }),
    encoded({ ...record(), state: "PR" }),
    encoded({ ...record(), consentAt: "not-a-date" }),
    encoded({ ...record(), consentAt: "2026-12-19T16:00:00+00:00" }),
    encoded({ ...record(), confirmedAt: "2026-12-19T16:01:00.000Z" }),
    encoded({ ...record(), suppressionStatus: "clear" }),
    encoded({ ...confirmed(), confirmedAt: null }),
    encoded({ ...confirmed(), confirmedAt: "2025-01-01T00:00:00.000Z" }),
    encoded({ ...confirmed(), suppressionStatus: "unknown" }),
    encoded({
      ...confirmed(),
      attribution: { utm_source: "https://private.example" },
    }),
    encoded({ ...confirmed(), attribution: { utm_term: "private" } }),
    CALCULATOR_CONSENT_MESSAGE_PREFIX +
      JSON.stringify({ calculatorConsent: confirmed(), extra: "metadata" }),
  ])("fails closed for invalid/unknown envelope %j", message => {
    expect(parseCalculatorConsent(message)).toBeNull();
  });
  it("never clears a contradictory legacy opt-out inside an otherwise valid envelope", async () => {
    const message = encoded(confirmed(), "Customer UNSUBSCRIBED previously");
    expect(parseCalculatorConsent(message)?.suppressionStatus).toBe(
      "suppressed"
    );
    database.rows = [row(1, "person@example.com", message)];
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
});

describe("read-only admin list and marketing-only export", () => {
  it("filters status/search before pagination, excludes legacy and invalid records, never exposes old fields", async () => {
    database.rows = [
      row(1, "pending@example.com", encoded(record())),
      row(2, "confirmed@example.com", encoded(confirmed())),
      row(
        3,
        "blocked@example.com",
        encoded(confirmed({ suppressionStatus: "suppressed" }))
      ),
      row(4, "legacy@example.com", "old message"),
      row(
        5,
        "invalid@example.com",
        encoded({ ...confirmed(), consentVersion: "unknown" })
      ),
      row(6, "pending-two@example.com", encoded(record()), {
        createdAt: FIXED_NOW,
      }),
    ];
    const first = await listCalculatorSignups({
      status: "pending",
      page: 1,
      limit: 1,
    });
    expect(first.total).toBe(2);
    expect(first.leads[0].email).toBe("pending-two@example.com");
    const second = await listCalculatorSignups({
      status: "pending",
      search: "PENDING",
      page: 2,
      limit: 1,
    });
    expect(second.total).toBe(2);
    expect(second.leads[0].email).toBe("pending@example.com");
    expect(Object.keys(second.leads[0]).sort()).toEqual([
      "consent",
      "createdAt",
      "email",
      "id",
    ]);
    expect(
      (
        await listCalculatorSignups({ status: "confirmed", page: 1, limit: 10 })
      ).leads.map(item => item.email)
    ).toEqual(["confirmed@example.com"]);
    expect(
      (
        await listCalculatorSignups({
          status: "suppressed",
          page: 1,
          limit: 10,
        })
      ).leads.map(item => item.email)
    ).toEqual(["blocked@example.com"]);
    expect(
      (
        await listCalculatorSignups({
          search: "old message",
          page: 1,
          limit: 10,
        })
      ).total
    ).toBe(0);
    expect((await listCalculatorSignups({ page: 9, limit: 10 })).total).toBe(4);
    expect(database.events).not.toContain("update");
    expect(database.events).not.toContain("upsert");
  });
  it.each([
    { page: 0, limit: 10 },
    { page: 1, limit: 0 },
    { page: 1, limit: 101 },
    { page: 1.5, limit: 10 },
    { page: 1, limit: 10, status: "all" },
    { page: 1, limit: 10, extra: true },
  ])("rejects invalid list input before DB access: %j", async input => {
    await expect(listCalculatorSignups(input as any)).rejects.toThrow();
    expect(getDb).not.toHaveBeenCalled();
  });
  it("all newly saved contacts yield a header-only export count 0", async () => {
    await post(app());
    const exported = await exportConfirmedCalculatorSignups();
    expect(exported.count).toBe(0);
    expect(exported.csv.trim().split("\r\n")).toHaveLength(1);
    expect(exported.csv).not.toContain("person@example.com");
    expect(exported.csv).not.toContain("confirmation sent");
  });
  it("exports only validated confirmed, timestamped, clear, eligible records", async () => {
    database.rows = [
      row(1, "ready@example.com", encoded(confirmed(), "private old message")),
      row(2, "pending@example.com", encoded(record())),
      row(
        3,
        "unverified@example.com",
        encoded(confirmed({ suppressionStatus: "unverified" }))
      ),
      row(
        4,
        "suppressed@example.com",
        encoded(confirmed({ suppressionStatus: "suppressed" }))
      ),
      row(
        5,
        "ineligible@example.com",
        encoded(confirmed({ benefitsMarketingEligible: false }))
      ),
      row(
        6,
        "missing-time@example.com",
        encoded({ ...confirmed(), confirmedAt: null })
      ),
      row(7, "unknown@example.com", encoded({ ...confirmed(), mystery: true })),
      row(8, "legacy@example.com", "confirmed by some older system"),
    ];
    const exported = await exportConfirmedCalculatorSignups();
    expect(exported.count).toBe(1);
    expect(exported.csv).toContain('"ready@example.com"');
    for (const email of database.rows.slice(1).map(item => item.email))
      expect(exported.csv).not.toContain(email);
    expect(exported.csv).not.toContain("Original Name");
    expect(exported.csv).not.toContain("+15555550123");
    expect(exported.csv).not.toContain("private old message");
    expect(exported.csv).toContain(CALCULATOR_CONSENT_VERSION);
    expect(database.events).not.toContain("update");
  });
  it.each(["UT", "VT", "WA"])(
    "never exports %s even if historical data claims confirmed+clear+eligible",
    async state => {
      database.rows = [
        row(
          1,
          "excluded@example.com",
          encoded(confirmed({ state, benefitsMarketingEligible: true }))
        ),
        row(
          2,
          "excluded-valid@example.com",
          encoded(confirmed({ state, benefitsMarketingEligible: false }))
        ),
      ];
      expect(parseCalculatorConsent(database.rows[0].message)).toBeNull();
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it.each(["+formula@example.com", "-formula@example.com"])(
    "escapes spreadsheet formulas in a valid email %s",
    async email => {
      expect(
        calculatorOptInInputSchema.shape.email.safeParse(email).success
      ).toBe(true);
      database.rows = [row(1, email, encoded(confirmed()))];
      const exported = await exportConfirmedCalculatorSignups();
      expect(exported.count).toBe(1);
      expect(exported.csv).toContain(`"'${email}"`);
    }
  );
  it("duplicate legacy/unknown metadata cannot confer clearance to a confirmed case-equivalent contact", async () => {
    database.rows = [
      row(1, "Person@example.com", encoded(confirmed())),
      row(2, "PERSON@EXAMPLE.COM", "unknown legacy status"),
    ];
    expect(
      (await listCalculatorSignups({ page: 1, limit: 10 })).leads[0].consent
        .suppressionStatus
    ).toBe("unverified");
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
  it("admin DB failures throw only a safe error, not an empty successful export", async () => {
    database.failRead = new Error("private SQL email@example.com");
    await expect(listCalculatorSignups({ page: 1, limit: 10 })).rejects.toThrow(
      CalculatorOptInUnavailableError
    );
    await expect(exportConfirmedCalculatorSignups()).rejects.toThrow(
      CalculatorOptInUnavailableError
    );
    vi.mocked(getDb).mockResolvedValue(null);
    await expect(exportConfirmedCalculatorSignups()).rejects.toThrow(
      "temporarily unavailable"
    );
  });
});

describe("approved attribution pairs", () => {
  it.each([
    ["facebook", "social"],
    ["facebook", "paid_social"],
    ["linkedin", "social"],
    ["partner", "newsletter"],
    ["print", "qr"],
    ["google", "cpc"],
  ])("accepts only approved complete pair %s/%s", async (source, medium) => {
    const attribution = {
      utm_source: source,
      utm_medium: medium,
      utm_campaign: "dental_cost_comparison",
    };
    expect((await post(app(), { ...VALID_INPUT, attribution })).status).toBe(
      200
    );
    expect(
      parseCalculatorConsent(database.rows[0].message)?.attribution
    ).toEqual(attribution);
  });
  it.each([
    {},
    { utm_source: "google" },
    { utm_medium: "cpc" },
    {
      utm_source: "google",
      utm_medium: "social",
      utm_campaign: "dental_cost_comparison",
    },
    {
      utm_source: "facebook",
      utm_medium: "newsletter",
      utm_campaign: "dental_cost_comparison",
    },
    { utm_source: "google", utm_medium: "cpc", utm_campaign: "unknown" },
    { utm_source: "google", utm_medium: "cpc" },
    {
      utm_source: "visitor-id-123",
      utm_medium: "health-info",
      utm_campaign: "private",
    },
  ])(
    "drops incomplete/cross-pair/unknown attribution without adding fields %j",
    async attribution => {
      expect((await post(app(), { ...VALID_INPUT, attribution })).status).toBe(
        200
      );
      expect(
        parseCalculatorConsent(database.rows[0].message)?.attribution
      ).toEqual({});
    }
  );
  it.each([
    { utm_source: "google" },
    {
      utm_source: "google",
      utm_medium: "social",
      utm_campaign: "dental_cost_comparison",
    },
    {
      utm_source: "facebook",
      utm_medium: "newsletter",
      utm_campaign: "dental_cost_comparison",
    },
  ])(
    "stored forged partial/cross-pair metadata fails closed %j",
    async attribution => {
      database.rows = [
        row(1, "person@example.com", encoded(confirmed({ attribution }))),
      ];
      expect(parseCalculatorConsent(database.rows[0].message)).toBeNull();
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it("drops invalid formula-like legacy emails rather than exporting them", async () => {
    database.rows = [
      row(1, "=formula@example.com", encoded(confirmed())),
      row(2, "\tformula@example.com", encoded(confirmed())),
    ];
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
});

const RECONCILE_INPUT = {
  email: "person@example.com",
  confirmedAt: "2026-12-19T16:01:00.000Z",
  evidenceReference: "zoho-list-check-20261219-001",
  providerConfirmed: true as const,
  providerNotSuppressed: true as const,
};
const ADMIN_CONTEXT = {
  actorAdminId: 7,
  now: () => new Date("2026-12-19T16:02:00.000Z"),
};
describe("authenticated administrative reconciliation of verified provider evidence", () => {
  it("reconciles only an existing eligible pending signup, records admin evidence, then exports it", async () => {
    await post(app());
    const originalRow = { ...database.rows[0] };
    expect(
      await reconcileCalculatorSignup(
        { ...RECONCILE_INPUT, email: " PERSON@EXAMPLE.COM " },
        ADMIN_CONTEXT
      )
    ).toEqual({ success: true });
    expect(database.rows[0]).toMatchObject({
      id: originalRow.id,
      email: originalRow.email,
      name: originalRow.name,
      phone: originalRow.phone,
      createdAt: originalRow.createdAt,
    });
    expect(parseCalculatorConsent(database.rows[0].message)).toEqual(
      confirmed()
    );
    const envelope = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    expect(envelope.reconciliationAudit).toEqual({
      adminId: 7,
      checkedAtUTC: "2026-12-19T16:02:00.000Z",
      confirmedAtUTC: RECONCILE_INPUT.confirmedAt,
      provider: "Zoho Campaigns",
      list: "DentaSmart US Calculator Opt-ins",
      evidenceReference: RECONCILE_INPUT.evidenceReference,
    });
    expect(
      (await listCalculatorSignups({ status: "confirmed", page: 1, limit: 10 }))
        .total
    ).toBe(1);
    expect(
      (await listCalculatorSignups({ status: "pending", page: 1, limit: 10 }))
        .total
    ).toBe(0);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(1);
    expect((await exportConfirmedCalculatorSignups()).csv).toContain(
      '"person@example.com"'
    );
    expect(database.events.filter(value => value === "upsert")).toHaveLength(1);
  });
  it("preserves original legacy message and exact audit on idempotent replay", async () => {
    database.rows = [
      row(1, "Person@Example.COM", encoded(record(), "historical message")),
    ];
    await reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT);
    const saved = database.rows[0].message;
    const updates = database.events.filter(value => value === "update").length;
    await reconcileCalculatorSignup(RECONCILE_INPUT, {
      actorAdminId: 8,
      now: () => new Date("2026-12-20T16:00:00.000Z"),
    });
    expect(database.rows[0].message).toBe(saved);
    expect(database.events.filter(value => value === "update")).toHaveLength(
      updates
    );
    expect(
      JSON.parse(saved!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length))
        .legacyMessage
    ).toBe("historical message");
    await post(app());
    expect(database.rows[0].message).toBe(saved);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(1);
  });
  it("cannot overwrite existing reconciliation audit with different evidence or timestamp", async () => {
    database.rows = [row(1, "person@example.com", encoded(record()))];
    await reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT);
    const saved = database.rows[0].message;
    await expect(
      reconcileCalculatorSignup(
        { ...RECONCILE_INPUT, evidenceReference: "different-evidence" },
        ADMIN_CONTEXT
      )
    ).rejects.toThrow(CalculatorReconciliationError);
    await expect(
      reconcileCalculatorSignup(
        { ...RECONCILE_INPUT, confirmedAt: "2026-12-19T16:01:30.000Z" },
        ADMIN_CONTEXT
      )
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(database.rows[0].message).toBe(saved);
  });
  it.each([
    undefined,
    {},
    { actorAdminId: 0 },
    { actorAdminId: -1 },
    { actorAdminId: "7" },
    { actorAdminId: 1.5 },
  ])("requires a server-supplied positive admin identity %j", async context => {
    await expect(
      reconcileCalculatorSignup(RECONCILE_INPUT, context as any)
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(getDb).not.toHaveBeenCalled();
  });
  it.each([
    { ...RECONCILE_INPUT, providerConfirmed: false },
    { ...RECONCILE_INPUT, providerNotSuppressed: false },
    { ...RECONCILE_INPUT, providerConfirmed: "true" },
    { ...RECONCILE_INPUT, confirmedAt: "2026-12-19" },
    { ...RECONCILE_INPUT, confirmedAt: "2026-12-19T16:01:00+00:00" },
    { ...RECONCILE_INPUT, evidenceReference: "" },
    { ...RECONCILE_INPUT, evidenceReference: "https://zoho.example/private" },
    { ...RECONCILE_INPUT, evidenceReference: "person@example.com" },
    { ...RECONCILE_INPUT, evidenceReference: "=formula" },
    { ...RECONCILE_INPUT, evidenceReference: "private patient info" },
    { ...RECONCILE_INPUT, evidenceReference: "id".repeat(65) },
    { ...RECONCILE_INPUT, email: "invalid" },
    { ...RECONCILE_INPUT, actorAdminId: 7 },
    { ...RECONCILE_INPUT, suppressionStatus: "clear" },
  ])("rejects invalid attestations without DB access %j", async input => {
    expect(calculatorReconciliationInputSchema.safeParse(input).success).toBe(
      false
    );
    await expect(
      reconcileCalculatorSignup(input as any, ADMIN_CONTEXT)
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(getDb).not.toHaveBeenCalled();
  });
  it("refuses future dates before DB access and dates before original consent", async () => {
    await expect(
      reconcileCalculatorSignup(
        { ...RECONCILE_INPUT, confirmedAt: "2026-12-20T16:01:00.000Z" },
        ADMIN_CONTEXT
      )
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(getDb).not.toHaveBeenCalled();
    database.rows = [row(1, "person@example.com", encoded(record()))];
    await expect(
      reconcileCalculatorSignup(
        { ...RECONCILE_INPUT, confirmedAt: "2026-12-19T15:59:59.000Z" },
        ADMIN_CONTEXT
      )
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(database.events).not.toContain("update");
  });
  it("refuses nonexistent contacts without creating a row", async () => {
    await expect(
      reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(database.rows).toHaveLength(0);
    expect(database.events).not.toContain("upsert");
  });
  it.each([
    "unsubscribed",
    "opt-out",
    null,
    "unknown legacy",
    encoded(record({ suppressionStatus: "suppressed" })),
    encoded(record(), "prior unsubscribe"),
    encoded({ ...record(), consentVersion: "unknown" }),
    CALCULATOR_CONSENT_MESSAGE_PREFIX + "not-json",
    encoded({ ...record(), extra: "unknown" }),
    encoded(record({ benefitsMarketingEligible: false })),
    CALCULATOR_CONSENT_MESSAGE_PREFIX +
      JSON.stringify({ calculatorConsent: confirmed() }),
  ])(
    "refuses opted-out, legacy, invalid, ineligible or unaudited confirmed metadata %j",
    async message => {
      database.rows = [row(1, "person@example.com", message)];
      await expect(
        reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
      ).rejects.toThrow(CalculatorReconciliationError);
      expect(database.rows[0].message).toBe(message);
      expect(database.events).not.toContain("update");
      expect(database.events).not.toContain("upsert");
    }
  );
  it.each(["UT", "VT", "WA"])(
    "cannot reconcile excluded %s even with positive provider attestations",
    async state => {
      database.rows = [
        row(
          1,
          "person@example.com",
          encoded(record({ state, benefitsMarketingEligible: false }))
        ),
      ];
      await expect(
        reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
      ).rejects.toThrow(CalculatorReconciliationError);
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it("refuses case-conflicting records even if all claim pending consent", async () => {
    database.rows = [
      row(1, "Person@example.com", encoded(record())),
      row(2, "PERSON@EXAMPLE.COM", encoded(record())),
    ];
    await expect(
      reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
    ).rejects.toThrow(CalculatorReconciliationError);
    expect(database.events).not.toContain("update");
  });
  it.each(["NY", "UT", "VT", "WA"])(
    "cannot clear a changed-state safety downgrade from %s with old-identity evidence",
    async state => {
      database.rows = [row(1, "person@example.com", encoded(record()))];
      await post(app(), { ...VALID_INPUT, state });
      await expect(
        reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
      ).rejects.toThrow(CalculatorReconciliationError);
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    }
  );
  it("public excluded-state request preserves the audit and prevents later admin re-clear", async () => {
    database.rows = [row(1, "person@example.com", encoded(record()))];
    await reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT);
    const audit = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    ).reconciliationAudit;
    await post(app(), { ...VALID_INPUT, state: "UT" });
    const metadata = JSON.parse(
      database.rows[0].message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
    );
    expect(metadata.reconciliationAudit).toEqual(audit);
    expect(metadata.stateChangeAudit).toEqual({
      submittedState: "UT",
      submittedAtUTC: FIXED_NOW.toISOString(),
    });
    await expect(
      reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
    ).rejects.toThrow(CalculatorReconciliationError);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
  });
  it("refuses malformed audit objects instead of treating them as confirmation evidence", async () => {
    const audit = {
      adminId: 7,
      checkedAtUTC: "2026-12-19T16:02:00.000Z",
      confirmedAtUTC: RECONCILE_INPUT.confirmedAt,
      provider: "Zoho Campaigns",
      list: "DentaSmart US Calculator Opt-ins",
      evidenceReference: RECONCILE_INPUT.evidenceReference,
    };
    for (const invalid of [
      { ...audit, adminId: 0 },
      { ...audit, extra: true },
      { ...audit, provider: "unknown" },
      { ...audit, checkedAtUTC: "2026-12-19T16:00:00.000Z" },
      { ...audit, evidenceReference: "https://private.example" },
    ]) {
      database.rows = [
        row(
          1,
          "person@example.com",
          CALCULATOR_CONSENT_MESSAGE_PREFIX +
            JSON.stringify({
              calculatorConsent: confirmed(),
              reconciliationAudit: invalid,
            })
        ),
      ];
      expect(parseCalculatorConsent(database.rows[0].message)).toBeNull();
      expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
      await expect(
        reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
      ).rejects.toThrow(CalculatorReconciliationError);
    }
  });
  it("retries transient reconciliation locks without adding contacts or changing the audit time", async () => {
    database.rows = [row(1, "person@example.com", encoded(record()))];
    database.transientFailures = [{ code: "ER_LOCK_DEADLOCK" }];
    expect(
      await reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
    ).toEqual({ success: true });
    expect(database.transactionOptions).toHaveLength(2);
    expect(database.events).not.toContain("upsert");
  });
  it("DB failures are generic and never log raw provider evidence or email", async () => {
    const logs = [
      vi.spyOn(console, "log"),
      vi.spyOn(console, "error"),
      vi.spyOn(console, "warn"),
    ];
    database.failRead = new Error("SQL person@example.com private-evidence");
    await expect(
      reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
    ).rejects.toThrow(CalculatorOptInUnavailableError);
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    vi.mocked(getDb).mockResolvedValue(null);
    await expect(
      reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT)
    ).rejects.toThrow(CalculatorOptInUnavailableError);
  });
});

describe("verified audit is required for confirmation", () => {
  it("never accepts or exports confirmed+clear metadata without a validated provider audit", async () => {
    const message =
      CALCULATOR_CONSENT_MESSAGE_PREFIX +
      JSON.stringify({ calculatorConsent: confirmed() });
    database.rows = [row(1, "person@example.com", message)];
    expect(isCalculatorConsentMessage(message)).toBe(true);
    expect(parseCalculatorConsent(message)).toBeNull();
    expect((await listCalculatorSignups({ page: 1, limit: 10 })).total).toBe(0);
    expect((await exportConfirmedCalculatorSignups()).count).toBe(0);
    await post(app());
    expect(database.rows[0].message).toBe(message);
  });
  it("exposes only strictly validated reconciliation evidence for the read-only admin list", async () => {
    database.rows = [row(1, "person@example.com", encoded(record()))];
    await reconcileCalculatorSignup(RECONCILE_INPUT, ADMIN_CONTEXT);
    const lead = (await listCalculatorSignups({ page: 1, limit: 10 })).leads[0];
    expect(lead.reconciliationAudit).toEqual({
      adminId: 7,
      checkedAtUTC: "2026-12-19T16:02:00.000Z",
      confirmedAtUTC: RECONCILE_INPUT.confirmedAt,
      provider: "Zoho Campaigns",
      list: "DentaSmart US Calculator Opt-ins",
      evidenceReference: RECONCILE_INPUT.evidenceReference,
    });
    expect(Object.keys(lead).sort()).toEqual([
      "consent",
      "createdAt",
      "email",
      "id",
      "reconciliationAudit",
    ]);
  });
});
