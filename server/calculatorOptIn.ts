import { createHmac, randomBytes } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { benefitsWaitlist } from "../drizzle/schema";
import {
  CALCULATOR_CONSENT,
  CALCULATOR_CONSENT_VERSION,
  CALCULATOR_EXCLUDED_STATES,
  CALCULATOR_SAFE_ATTRIBUTION,
  CALCULATOR_SIGNUP_SOURCE,
  CALCULATOR_STATES,
  RESOURCE_CONSENT,
  RESOURCE_CONSENT_VERSION,
  RESOURCE_IDS,
  RESOURCE_SIGNUP_SOURCE,
  calculatorMarketingReady,
  safeCalculatorAttribution,
  type CalculatorConsentRecord,
} from "../shared/calculatorOptIn";
import { getDb } from "./db";

export const CALCULATOR_CONSENT_MESSAGE_PREFIX =
  "DENTASMART_CALCULATOR_OPT_IN_V1:";
// No integration exists in the current source. Environment flags cannot turn it on.
// There is intentionally no sender, confirmation route, token, or status mutation.
export const CALCULATOR_EMAIL_INTEGRATION = Object.freeze({
  provider: "zoho",
  connected: false,
  confirmationEnabled: false,
  publicFormAvailable: true,
  manualReconciliation: true,
});
export const CALCULATOR_OPT_IN_SUCCESS = Object.freeze({
  success: true,
  confirmationStatus: "pending",
  message:
    "Your request is saved. Email confirmation is pending; no email has been sent.",
});
const UNAVAILABLE_MESSAGE =
  "The signup service is temporarily unavailable. Please try again.";
const stateCodes = CALCULATOR_STATES.map(([code]) => code) as [
  string,
  ...string[],
];
const stateSchema = z.enum(stateCodes);
const attributionInputSchema = z
  .object({
    utm_source: z.string().max(160).optional(),
    utm_medium: z.string().max(160).optional(),
    utm_campaign: z.string().max(160).optional(),
  })
  .strict()
  .transform(safeCalculatorAttribution);

/** Unknown keys are rejected; unknown UTM values are discarded, never persisted. */
export const calculatorOptInInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(320).email(),
    state: stateSchema,
    consent: z.literal(true),
    resource: z.enum(RESOURCE_IDS).optional(),
    attribution: attributionInputSchema.optional().default({}),
    website: z.literal("").optional(),
  })
  .strict();
export type CalculatorOptInInput = z.infer<typeof calculatorOptInInputSchema>;

const utcTimestampSchema = z.iso.datetime().refine(value => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && value.endsWith("Z");
});
const storedAttributionSchema = z
  .object({
    utm_source: z.enum(CALCULATOR_SAFE_ATTRIBUTION.utm_source).optional(),
    utm_medium: z.enum(CALCULATOR_SAFE_ATTRIBUTION.utm_medium).optional(),
    utm_campaign: z.enum(CALCULATOR_SAFE_ATTRIBUTION.utm_campaign).optional(),
  })
  .strict()
  .refine(
    value =>
      Object.keys(value).length === 0 ||
      Object.keys(safeCalculatorAttribution(value)).length === 3
  );
const consentRecordSchema = z
  .object({
    kind: z.literal("calculator-email-consent"),
    source: z.enum([CALCULATOR_SIGNUP_SOURCE, RESOURCE_SIGNUP_SOURCE]),
    resource: z.enum(RESOURCE_IDS).optional(),
    state: stateSchema,
    consentWording: z.enum([CALCULATOR_CONSENT, RESOURCE_CONSENT]),
    consentVersion: z.enum([
      CALCULATOR_CONSENT_VERSION,
      RESOURCE_CONSENT_VERSION,
    ]),
    consentAt: utcTimestampSchema,
    confirmationStatus: z.enum(["pending", "confirmed"]),
    confirmedAt: utcTimestampSchema.nullable(),
    suppressionStatus: z.enum(["unverified", "suppressed", "clear"]),
    benefitsMarketingEligible: z.boolean(),
    attribution: storedAttributionSchema,
  })
  .strict()
  .refine(record => {
    // No source is inferred for old envelopes. Resource identity and its exact
    // consent must be present together; mixed calculator/resource metadata fails closed.
    const coherentConsent =
      record.resource === undefined
        ? record.source === CALCULATOR_SIGNUP_SOURCE &&
          record.consentWording === CALCULATOR_CONSENT &&
          record.consentVersion === CALCULATOR_CONSENT_VERSION
        : record.source === RESOURCE_SIGNUP_SOURCE &&
          record.consentWording === RESOURCE_CONSENT &&
          record.consentVersion === RESOURCE_CONSENT_VERSION;
    if (!coherentConsent) return false;
    if (record.confirmationStatus === "pending") {
      if (record.confirmedAt !== null || record.suppressionStatus === "clear")
        return false;
    } else if (
      record.confirmedAt === null ||
      Date.parse(record.confirmedAt) < Date.parse(record.consentAt)
    ) {
      return false;
    }
    return (
      !record.benefitsMarketingEligible ||
      !CALCULATOR_EXCLUDED_STATES.includes(record.state)
    );
  });
const evidenceReferenceSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/);
const reconciliationAuditSchema = z
  .object({
    adminId: z.number().int().positive(),
    checkedAtUTC: utcTimestampSchema,
    confirmedAtUTC: utcTimestampSchema,
    provider: z.literal("Zoho Campaigns"),
    list: z.literal("DentaSmart US Calculator Opt-ins"),
    evidenceReference: evidenceReferenceSchema,
    // Required for resource confirmation; historical calculator audits stay unchanged.
    providerConsentWording: z.literal(RESOURCE_CONSENT).optional(),
  })
  .strict();
const stateChangeAuditSchema = z
  .object({
    submittedState: stateSchema,
    submittedAtUTC: utcTimestampSchema,
  })
  .strict();
const envelopeSchema = z
  .object({
    calculatorConsent: consentRecordSchema,
    legacyMessage: z.string().optional(),
    reconciliationAudit: reconciliationAuditSchema.optional(),
    stateChangeAudit: stateChangeAuditSchema.optional(),
  })
  .strict()
  .refine(value =>
    value.calculatorConsent.confirmationStatus === "pending"
      ? !value.reconciliationAudit
      : !!value.reconciliationAudit &&
        value.calculatorConsent.confirmedAt ===
          value.reconciliationAudit.confirmedAtUTC &&
        (value.calculatorConsent.resource === undefined
          ? value.reconciliationAudit.providerConsentWording === undefined
          : value.reconciliationAudit.providerConsentWording ===
            RESOURCE_CONSENT) &&
        Date.parse(value.reconciliationAudit.checkedAtUTC) >=
          Date.parse(value.reconciliationAudit.confirmedAtUTC)
  );
type CalculatorEnvelope = z.infer<typeof envelopeSchema>;

function hasPriorOptOut(message: string | null | undefined): boolean {
  return (
    typeof message === "string" &&
    /\b(?:unsubscrib(?:e|ed|ing)|opt[\s_-]*out|opted[\s_-]*out|suppress(?:ed|ion)?|do\s+not\s+(?:email|contact)|remove\s+me)\b/i.test(
      message
    )
  );
}

/** Detect the reserved envelope marker even when its JSON/metadata is invalid. */
export function isCalculatorConsentMessage(message: unknown): boolean {
  return (
    typeof message === "string" &&
    message.startsWith(CALCULATOR_CONSENT_MESSAGE_PREFIX)
  );
}

/** Legacy, malformed, unknown-version, or contradictory metadata cannot confer consent. */
export function parseCalculatorConsent(
  message: unknown
): CalculatorConsentRecord | null {
  if (typeof message !== "string" || !isCalculatorConsentMessage(message))
    return null;
  try {
    const result = envelopeSchema.safeParse(
      JSON.parse(message.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length))
    );
    if (!result.success) return null;
    const record: CalculatorConsentRecord = result.data.calculatorConsent;
    // Even a contradictory historical envelope cannot clear a preserved opt-out.
    return hasPriorOptOut(result.data.legacyMessage)
      ? { ...record, suppressionStatus: "suppressed" }
      : record;
  } catch {
    return null;
  }
}

function pendingRecord(
  input: CalculatorOptInInput,
  now: Date
): CalculatorConsentRecord {
  return {
    kind: "calculator-email-consent",
    source:
      input.resource === undefined
        ? CALCULATOR_SIGNUP_SOURCE
        : RESOURCE_SIGNUP_SOURCE,
    ...(input.resource === undefined ? {} : { resource: input.resource }),
    state: input.state,
    consentWording:
      input.resource === undefined ? CALCULATOR_CONSENT : RESOURCE_CONSENT,
    consentVersion:
      input.resource === undefined
        ? CALCULATOR_CONSENT_VERSION
        : RESOURCE_CONSENT_VERSION,
    consentAt: now.toISOString(),
    confirmationStatus: "pending",
    confirmedAt: null,
    suppressionStatus: "unverified",
    benefitsMarketingEligible: !CALCULATOR_EXCLUDED_STATES.includes(
      input.state
    ),
    attribution: safeCalculatorAttribution(input.attribution),
  };
}

export type CalculatorWaitlistRow = Pick<
  typeof benefitsWaitlist.$inferSelect,
  "id" | "email" | "message" | "createdAt"
>;
/** The repository is the sole external boundary; savePending MUST be atomic. */
export interface CalculatorOptInRepository {
  savePending(email: string, record: CalculatorConsentRecord): Promise<void>;
  listRows(): Promise<CalculatorWaitlistRow[]>;
}
export class CalculatorOptInUnavailableError extends Error {
  constructor() {
    super(UNAVAILABLE_MESSAGE);
    this.name = "CalculatorOptInUnavailableError";
  }
}

function envelope(
  record: CalculatorConsentRecord,
  legacyMessage?: string | null,
  audit: Pick<
    CalculatorEnvelope,
    "reconciliationAudit" | "stateChangeAudit"
  > = {}
): string {
  const message =
    CALCULATOR_CONSENT_MESSAGE_PREFIX +
    JSON.stringify({
      calculatorConsent: record,
      ...(legacyMessage === null || legacyMessage === undefined
        ? {}
        : { legacyMessage }),
      ...audit,
    });
  // MySQL TEXT is byte-bounded. Never truncate a historical message or its envelope.
  if (Buffer.byteLength(message, "utf8") > 65_535)
    throw new CalculatorOptInUnavailableError();
  return message;
}
function retryableDatabaseError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: string; errno?: number; cause?: unknown };
  return (
    ["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT", "ER_DUP_ENTRY"].includes(
      candidate.code ?? ""
    ) ||
    [1213, 1205, 1062].includes(candidate.errno ?? 0) ||
    (candidate.cause !== undefined &&
      candidate.cause !== error &&
      retryableDatabaseError(candidate.cause))
  );
}
const rowSelection = {
  id: benefitsWaitlist.id,
  email: benefitsWaitlist.email,
  message: benefitsWaitlist.message,
  createdAt: benefitsWaitlist.createdAt,
};

const databaseRepository: CalculatorOptInRepository = {
  async savePending(email, record) {
    try {
      const db = await getDb();
      if (!db) throw new CalculatorOptInUnavailableError();
      // A serializable locking LOWER(email) read protects absent/case-sensitive keys
      // without a migration. InnoDB may deadlock on concurrent absent-key scans;
      // retry the entire rolled-back transaction, keeping the original timestamp.
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await db.transaction(
            async tx => {
              const findLocked = () =>
                tx
                  .select(rowSelection)
                  .from(benefitsWaitlist)
                  .where(sql`LOWER(${benefitsWaitlist.email}) = ${email}`)
                  .orderBy(asc(benefitsWaitlist.id))
                  .for("update");
              let rows = await findLocked();
              if (rows.length === 0) {
                await tx
                  .insert(benefitsWaitlist)
                  .values({ email, message: envelope(record) })
                  // Preserve every existing field if an insert race hits the unique key.
                  .onDuplicateKeyUpdate({
                    set: { id: sql`${benefitsWaitlist.id}` },
                  });
                rows = await findLocked();
                if (rows.length === 0)
                  throw new CalculatorOptInUnavailableError();
              }
              // Existing structured consent is immutable on a public resubmission,
              // including confirmed status, original state/time, and suppression.
              // Invalid/unknown-version reserved envelopes also remain untouched and
              // unexportable; a public submission cannot repair or replace old audit.
              if (rows.some(row => isCalculatorConsentMessage(row.message))) {
                for (const row of rows) {
                  const existing = parseCalculatorConsent(row.message);
                  if (
                    !existing ||
                    existing.state === record.state ||
                    existing.suppressionStatus === "suppressed"
                  )
                    continue;
                  // A changed state cannot replace a verified identity or historical
                  // consent. It can only downgrade marketing safety. Excluded state
                  // submissions suppress; other changes require re-verification.
                  const suppressionStatus = CALCULATOR_EXCLUDED_STATES.includes(
                    record.state
                  )
                    ? "suppressed"
                    : "unverified";
                  const original = envelopeSchema.parse(
                    JSON.parse(
                      row.message!.slice(
                        CALCULATOR_CONSENT_MESSAGE_PREFIX.length
                      )
                    )
                  );
                  if (
                    existing.suppressionStatus === suppressionStatus &&
                    original.stateChangeAudit?.submittedState === record.state
                  )
                    continue;
                  await tx
                    .update(benefitsWaitlist)
                    .set({
                      message: envelope(
                        { ...existing, suppressionStatus },
                        original.legacyMessage,
                        {
                          reconciliationAudit: original.reconciliationAudit,
                          stateChangeAudit: {
                            submittedState: record.state,
                            submittedAtUTC: record.consentAt,
                          },
                        }
                      ),
                    })
                    .where(eq(benefitsWaitlist.id, row.id));
                }
                return;
              }
              const row = rows[0];
              const suppressionStatus = rows.some(item =>
                hasPriorOptOut(item.message)
              )
                ? "suppressed"
                : "unverified";
              await tx
                .update(benefitsWaitlist)
                .set({
                  message: envelope(
                    { ...record, suppressionStatus },
                    row.message
                  ),
                })
                .where(eq(benefitsWaitlist.id, row.id));
            },
            { isolationLevel: "serializable" }
          );
          return;
        } catch (error) {
          if (attempt === 2 || !retryableDatabaseError(error)) throw error;
        }
      }
    } catch {
      // Do not propagate driver errors (which can contain SQL, email, or old messages).
      throw new CalculatorOptInUnavailableError();
    }
  },
  async listRows() {
    try {
      const db = await getDb();
      if (!db) throw new CalculatorOptInUnavailableError();
      return await db
        .select(rowSelection)
        .from(benefitsWaitlist)
        .orderBy(asc(benefitsWaitlist.id));
    } catch {
      throw new CalculatorOptInUnavailableError();
    }
  },
};

export interface CalculatorRateLimitOptions {
  windowMs?: number;
  maxNetwork?: number;
  maxEmail?: number;
  maxKeys?: number;
}
/** HMAC keys only: no raw email, IP, forwarded headers, or persistent identifiers. */
class CalculatorRateLimiter {
  private readonly secret = randomBytes(32);
  private readonly buckets = new Map<
    string,
    { count: number; expiresAt: number }
  >();
  private readonly windowMs: number;
  private readonly maxNetwork: number;
  private readonly maxEmail: number;
  private readonly maxKeys: number;
  constructor(options: CalculatorRateLimitOptions = {}) {
    this.windowMs = options.windowMs ?? 15 * 60 * 1000;
    this.maxNetwork = options.maxNetwork ?? 30;
    this.maxEmail = options.maxEmail ?? 5;
    this.maxKeys = options.maxKeys ?? 10_000;
    if (
      ![this.windowMs, this.maxNetwork, this.maxEmail, this.maxKeys].every(
        value => Number.isSafeInteger(value) && value > 0
      )
    ) {
      throw new Error("Invalid calculator rate limit configuration");
    }
  }
  private key(namespace: string, value: string): string {
    return createHmac("sha256", this.secret)
      .update(namespace)
      .update("\0")
      .update(value)
      .digest("hex");
  }
  private consume(
    keys: { key: string; limit: number }[],
    now: number
  ): boolean {
    for (const [key, bucket] of Array.from(this.buckets))
      if (bucket.expiresAt <= now) this.buckets.delete(key);
    const newKeys = keys.filter(item => !this.buckets.has(item.key)).length;
    // Fail closed at capacity instead of evicting active limits and enabling bypass.
    if (this.buckets.size + newKeys > this.maxKeys) return false;
    if (
      keys.some(item => (this.buckets.get(item.key)?.count ?? 0) >= item.limit)
    )
      return false;
    for (const { key } of keys) {
      const bucket = this.buckets.get(key) ?? {
        count: 0,
        expiresAt: now + this.windowMs,
      };
      bucket.count++;
      this.buckets.set(key, bucket);
    }
    return true;
  }
  network(source: string, now: number): boolean {
    return this.consume(
      [{ key: this.key("network", source), limit: this.maxNetwork }],
      now
    );
  }
  email(source: string, email: string, now: number): boolean {
    return this.consume(
      [
        { key: this.key("email", email), limit: this.maxEmail },
        {
          key: this.key("network-email", `${source}\0${email}`),
          limit: this.maxEmail,
        },
      ],
      now
    );
  }
}

function trustedOrigin(req: Request): boolean {
  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite))
    return false;
  const origin = req.get("origin");
  if (origin === "https://dentasmart.ai") return true;
  // Never reflect an arbitrary Host into an allowlist. Only isolated loopback
  // development may compare exact protocol/Host headers; no wildcard subdomains.
  if (!origin || process.env.NODE_ENV === "production") return false;
  const host = req.get("host");
  if (!host || !["http", "https"].includes(req.protocol)) return false;
  try {
    const expected = `${req.protocol}://${host}`;
    const url = new URL(expected);
    return (
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      origin === expected
    );
  } catch {
    return false;
  }
}

export interface CalculatorOptInDependencies {
  repository?: CalculatorOptInRepository;
  now?: () => Date;
  rateLimit?: CalculatorRateLimitOptions;
}
/** Mount only as POST /api/calculator-opt-in; parent applies a bounded JSON parser. */
export function createCalculatorOptInHandler(
  dependencies: CalculatorOptInDependencies = {}
): RequestHandler {
  const repository = dependencies.repository ?? databaseRepository;
  const now = dependencies.now ?? (() => new Date());
  const limiter = new CalculatorRateLimiter(dependencies.rateLimit);
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      res.status(405).json({ success: false, message: "Method not allowed." });
      return;
    }
    if (!trustedOrigin(req)) {
      res
        .status(403)
        .json({ success: false, message: "Request origin is not allowed." });
      return;
    }
    const date = now();
    const source = req.socket.remoteAddress ?? "unknown-network";
    if (!limiter.network(source, date.getTime())) {
      res
        .status(429)
        .json({
          success: false,
          message: "Too many requests. Please try again later.",
        });
      return;
    }
    const input = calculatorOptInInputSchema.safeParse(req.body);
    if (!input.success) {
      res
        .status(400)
        .json({
          success: false,
          message:
            "Please provide a valid email, US state, and explicit consent.",
        });
      return;
    }
    if (!limiter.email(source, input.data.email, date.getTime())) {
      res
        .status(429)
        .json({
          success: false,
          message: "Too many requests. Please try again later.",
        });
      return;
    }
    try {
      await repository.savePending(
        input.data.email,
        pendingRecord(input.data, date)
      );
      // Identical response for legacy, new, duplicate, confirmed, or suppressed contacts.
      // No provider calls or messages are sent by this handler.
      res.status(200).json(CALCULATOR_OPT_IN_SUCCESS);
    } catch {
      res.status(503).json({ success: false, message: UNAVAILABLE_MESSAGE });
    }
  };
}
export const calculatorOptInHandler = createCalculatorOptInHandler();

export interface CalculatorSignup {
  id: number;
  email: string;
  createdAt: Date;
  consent: CalculatorConsentRecord;
  reconciliationAudit?: z.infer<typeof reconciliationAuditSchema>;
}
export interface CalculatorSignupsInput {
  status?: "pending" | "confirmed" | "suppressed";
  source?: typeof CALCULATOR_SIGNUP_SOURCE | typeof RESOURCE_SIGNUP_SOURCE;
  search?: string;
  page: number;
  limit: number;
}
export const calculatorSignupsInputSchema = z
  .object({
    status: z.enum(["pending", "confirmed", "suppressed"]).optional(),
    source: z
      .enum([CALCULATOR_SIGNUP_SOURCE, RESOURCE_SIGNUP_SOURCE])
      .optional(),
    search: z.string().trim().max(320).optional(),
    page: z.number().int().min(1).max(1_000_000),
    limit: z.number().int().min(1).max(100),
  })
  .strict();

function validatedSignups(rows: CalculatorWaitlistRow[]): CalculatorSignup[] {
  const groups = new Map<string, CalculatorWaitlistRow[]>();
  for (const row of rows) {
    // Public normalization is allowed; existing malformed/control-bearing stored
    // identities cannot be silently repaired into an exportable recipient.
    if (/[\x00-\x20\x7f]/.test(row.email)) continue;
    const email = calculatorOptInInputSchema.shape.email.safeParse(row.email);
    if (!email.success) continue;
    const group = groups.get(email.data) ?? [];
    group.push(row);
    groups.set(email.data, group);
  }
  const leads: CalculatorSignup[] = [];
  for (const group of Array.from(groups.values())) {
    group.sort((a, b) => a.id - b.id);
    const records = group.map(row => ({
      row,
      consent: parseCalculatorConsent(row.message),
    }));
    const entry = records.find(item => item.consent !== null);
    if (!entry?.consent) continue;
    const suppressed = records.some(
      item =>
        item.consent?.suppressionStatus === "suppressed" ||
        (!item.consent && hasPriorOptOut(item.row.message))
    );
    const unverified = records.some(
      item =>
        item.consent === null || item.consent.suppressionStatus === "unverified"
    );
    const consent: CalculatorConsentRecord = {
      ...entry.consent,
      suppressionStatus: suppressed
        ? "suppressed"
        : unverified
          ? "unverified"
          : entry.consent.suppressionStatus,
    };
    const original = envelopeSchema.parse(
      JSON.parse(
        entry.row.message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
      )
    );
    leads.push({
      id: entry.row.id,
      email: entry.row.email,
      createdAt: entry.row.createdAt,
      consent,
      ...(original.reconciliationAudit
        ? { reconciliationAudit: original.reconciliationAudit }
        : {}),
    });
  }
  return leads.sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id
  );
}

/** Read-only admin helper. Parent MUST wrap it in the existing adminProcedure. */
export async function listCalculatorSignups(
  input: CalculatorSignupsInput,
  repository: CalculatorOptInRepository = databaseRepository
): Promise<{ leads: CalculatorSignup[]; total: number }> {
  const filter = calculatorSignupsInputSchema.parse(input);
  let rows: CalculatorWaitlistRow[];
  try {
    rows = await repository.listRows();
  } catch {
    throw new CalculatorOptInUnavailableError();
  }
  const search = filter.search?.toLowerCase();
  const leads = validatedSignups(rows).filter(lead => {
    const status =
      lead.consent.suppressionStatus === "suppressed"
        ? "suppressed"
        : lead.consent.confirmationStatus;
    return (
      (!filter.status || filter.status === status) &&
      (!filter.source || filter.source === lead.consent.source) &&
      (!search || lead.email.toLowerCase().includes(search))
    );
  });
  const offset = (filter.page - 1) * filter.limit;
  return {
    leads: leads.slice(offset, offset + filter.limit),
    total: leads.length,
  };
}
function csvCell(value: string): string {
  const safe =
    /^[\s]*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value)
      ? `'${value}`
      : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Read-only; exports no legacy fields and no pending, unverified, or suppressed email. */
export async function exportConfirmedCalculatorSignups(
  repository: CalculatorOptInRepository = databaseRepository
): Promise<{ csv: string; count: number }> {
  let rows: CalculatorWaitlistRow[];
  try {
    rows = await repository.listRows();
  } catch {
    throw new CalculatorOptInUnavailableError();
  }
  const eligible = validatedSignups(rows).filter(lead =>
    calculatorMarketingReady(lead.consent)
  );
  // Calculator-only exports retain their original byte-for-byte column contract.
  const includeResource = eligible.some(
    lead => lead.consent.resource !== undefined
  );
  const header = [
    "email",
    "state",
    "source",
    "consentAt",
    "consentVersion",
    "confirmedAt",
    "suppressionStatus",
  ];
  if (includeResource) header.push("resource");
  const output = [header.map(csvCell).join(",")];
  let count = 0;
  for (const lead of eligible) {
    const consent = lead.consent;
    output.push(
      [
        lead.email,
        consent.state,
        consent.source,
        consent.consentAt,
        consent.consentVersion,
        consent.confirmedAt!,
        consent.suppressionStatus,
        ...(includeResource ? [consent.resource ?? ""] : []),
      ]
        .map(csvCell)
        .join(",")
    );
    count++;
  }
  return { csv: output.join("\r\n") + "\r\n", count };
}

export const calculatorReconciliationInputSchema = z
  .object({
    email: calculatorOptInInputSchema.shape.email,
    confirmedAt: utcTimestampSchema,
    evidenceReference: evidenceReferenceSchema,
    providerConfirmed: z.literal(true),
    providerNotSuppressed: z.literal(true),
    // Attest that approved provider confirmation covers this exact wording.
    // Existing calculator requests need no new field; resources cannot use them as evidence.
    providerConsentWording: z.literal(RESOURCE_CONSENT).optional(),
  })
  .strict();
export type CalculatorReconciliationInput = z.infer<
  typeof calculatorReconciliationInputSchema
>;
export class CalculatorReconciliationError extends Error {
  constructor() {
    super(
      "This signup cannot be reconciled. Verify the existing consent and provider evidence."
    );
    this.name = "CalculatorReconciliationError";
  }
}

/** Parent MUST supply actorAdminId from authenticated adminProcedure context, never
 * from the request body. This is an audit of provider evidence, not a force-confirm
 * control, public confirmation route, provider integration, or contact creation. */
export async function reconcileCalculatorSignup(
  input: CalculatorReconciliationInput,
  context: { actorAdminId: number; now?: () => Date }
): Promise<{ success: true }> {
  const parsed = calculatorReconciliationInputSchema.safeParse(input);
  const actor = z.number().int().positive().safeParse(context?.actorAdminId);
  if (!parsed.success || !actor.success)
    throw new CalculatorReconciliationError();
  const checkedAt = (context.now ?? (() => new Date()))();
  const confirmedAt = Date.parse(parsed.data.confirmedAt);
  if (
    !Number.isFinite(checkedAt.getTime()) ||
    confirmedAt > checkedAt.getTime()
  )
    throw new CalculatorReconciliationError();
  try {
    const db = await getDb();
    if (!db) throw new CalculatorOptInUnavailableError();
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await db.transaction(
          async tx => {
            const rows = await tx
              .select(rowSelection)
              .from(benefitsWaitlist)
              .where(
                sql`LOWER(${benefitsWaitlist.email}) = ${parsed.data.email}`
              )
              .orderBy(asc(benefitsWaitlist.id))
              .for("update");
            // Case-conflicting rows and all unknown/legacy records need independent
            // cleanup and cannot be cleared by this narrowly scoped attestation.
            if (rows.length !== 1) throw new CalculatorReconciliationError();
            const row = rows[0];
            if (!isCalculatorConsentMessage(row.message))
              throw new CalculatorReconciliationError();
            let decoded: unknown;
            try {
              decoded = JSON.parse(
                row.message!.slice(CALCULATOR_CONSENT_MESSAGE_PREFIX.length)
              );
            } catch {
              throw new CalculatorReconciliationError();
            }
            const original = envelopeSchema.safeParse(decoded);
            const consent = parseCalculatorConsent(row.message);
            if (
              !original.success ||
              !consent ||
              (consent.resource === undefined
                ? parsed.data.providerConsentWording !== undefined
                : parsed.data.providerConsentWording !== RESOURCE_CONSENT) ||
              consent.suppressionStatus === "suppressed" ||
              hasPriorOptOut(original.data.legacyMessage) ||
              original.data.stateChangeAudit ||
              !consent.benefitsMarketingEligible ||
              CALCULATOR_EXCLUDED_STATES.includes(consent.state) ||
              confirmedAt < Date.parse(consent.consentAt)
            )
              throw new CalculatorReconciliationError();
            if (consent.confirmationStatus === "confirmed") {
              // Only an exact replay of an already-audited reconciliation is allowed;
              // it must not change the original checkedAt, admin, evidence, or consent.
              if (
                consent.suppressionStatus !== "clear" ||
                !original.data.reconciliationAudit ||
                consent.confirmedAt !== parsed.data.confirmedAt ||
                original.data.reconciliationAudit.evidenceReference !==
                  parsed.data.evidenceReference
              ) {
                throw new CalculatorReconciliationError();
              }
              return;
            }
            if (
              consent.suppressionStatus !== "unverified" ||
              original.data.reconciliationAudit
            )
              throw new CalculatorReconciliationError();
            const nextConsent: CalculatorConsentRecord = {
              ...consent,
              confirmationStatus: "confirmed",
              confirmedAt: parsed.data.confirmedAt,
              suppressionStatus: "clear",
            };
            await tx
              .update(benefitsWaitlist)
              .set({
                message: envelope(nextConsent, original.data.legacyMessage, {
                  reconciliationAudit: {
                    adminId: actor.data,
                    checkedAtUTC: checkedAt.toISOString(),
                    confirmedAtUTC: parsed.data.confirmedAt,
                    provider: "Zoho Campaigns",
                    list: "DentaSmart US Calculator Opt-ins",
                    evidenceReference: parsed.data.evidenceReference,
                    ...(consent.resource === undefined
                      ? {}
                      : {
                          providerConsentWording:
                            parsed.data.providerConsentWording,
                        }),
                  },
                }),
              })
              .where(eq(benefitsWaitlist.id, row.id));
          },
          { isolationLevel: "serializable" }
        );
        return { success: true };
      } catch (error) {
        if (attempt === 2 || !retryableDatabaseError(error)) throw error;
      }
    }
    throw new CalculatorReconciliationError();
  } catch (error) {
    if (
      error instanceof CalculatorReconciliationError ||
      error instanceof CalculatorOptInUnavailableError
    )
      throw error;
    // Suppress driver details rather than handing raw SQL/email to tRPC logs.
    throw new CalculatorOptInUnavailableError();
  }
}
