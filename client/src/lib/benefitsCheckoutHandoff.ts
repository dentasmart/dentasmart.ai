import { CHECKOUT_LINKS } from "@shared/checkoutLinks";
import { isTrackingRestrictedPath } from "@shared/privacyRoutes";
import { CONSENT_CHANGED_EVENT, CONSENT_STORAGE_KEY, getConsentPreferences } from "./consent";

/** Contract only, NOT an eligibility/policy determination or a new consent system.
 * A future separately reviewed trusted adapter must bind this decision to the
 * current explicit Marketing choice. Never populate from URL, UI region choice,
 * DOM attributes, campaign values, or an unverified browser storage record.
 */
export interface TrustedBenefitsHandoffPermission {
  regionalAdvertisingAllowed: true;
  privacyOptOut: false;
  consentUpdatedAt: string;
  consentValidUntil: string;
}

type PermissionReader = () => TrustedBenefitsHandoffPermission | undefined;
const unavailable: PermissionReader = () => undefined;
const MAX_RETENTION_MS = 24 * 60 * 60 * 1000;
// No identifiers: remember only that this document already attempted capture.
// SPA unmount/remount cannot restart the retention window or revive a stale URL.
const documents = new WeakMap<Window, { attempted: boolean; arrivedAt: number }>();
const benefitsDestinations = new Set<string>([
  CHECKOUT_LINKS.benefits_individual_monthly,
  CHECKOUT_LINKS.benefits_individual_yearly,
  CHECKOUT_LINKS.benefits_family_monthly,
  CHECKOUT_LINKS.benefits_family_yearly,
]);
// Explicit public conversion surfaces only; no calculator/private-resource capture.
const allowedPaths = new Set(["/us", "/us/pricing", "/us/benefit-plan", "/us/join"]);
const isoTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
function timestamp(value: unknown): number | undefined {
  if (typeof value !== "string" || !isoTimestamp.test(value)) return undefined;
  const result = Date.parse(value);
  return Number.isFinite(result) && new Date(result).toISOString() === value ? result : undefined;
}

/** No cookies, Web Storage, external requests, analytics events or cross-document
 * persistence. Reload/root disposal loses the reference rather than reviving it.
 * readPermission is a dependency-injection seam for isolated synthetic fixtures;
 * the production call deliberately supplies no adapter and is always denied.
 */
export function createBenefitsCheckoutHandoff(
  view: Window,
  readPermission: PermissionReader = unavailable,
) {
  const links = new Map<HTMLAnchorElement, string>();
  const documentState = documents.get(view) ?? { attempted: false, arrivedAt: Date.now() };
  documents.set(view, documentState);
  let reference: string | undefined;
  let capturedAt = 0;
  let expiresAt = 0;
  let monotonicExpiresAt = 0;
  let lastTick = 0;
  let capturedOnce = false;
  let consentRevision: string | undefined;
  let disposed = false;
  let timer: number | undefined;
  let lastNow = Date.now();

  function cleanLinks() {
    for (const [link, original] of Array.from(links)) link.href = original;
  }
  function clear() {
    reference = undefined;
    capturedAt = expiresAt = monotonicExpiresAt = 0;
    consentRevision = undefined;
    if (timer !== undefined) view.clearTimeout(timer);
    timer = undefined;
    cleanLinks();
  }
  function permission(now: number) {
    try {
      if (disposed || !Number.isFinite(now) || now < lastNow) return undefined;
      lastNow = now;
      const path = view.location.pathname.replace(/\/$/, "");
      if (!allowedPaths.has(path) || isTrackingRestrictedPath(path)) return undefined;
      const nav = view.navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
      const legacyDnt = (view as Window & { doNotTrack?: string }).doNotTrack;
      if (nav.globalPrivacyControl === true || [nav.doNotTrack, nav.msDoNotTrack, legacyDnt]
        .some(value => value === "1" || value === "yes")) return undefined;
      // No URL/query read or reference capture before BOTH trusted decisions.
      const trusted = readPermission();
      if (!trusted || trusted.regionalAdvertisingAllowed !== true || trusted.privacyOptOut !== false) return undefined;
      const consent = getConsentPreferences();
      const decided = timestamp(consent.decided_at);
      const updated = timestamp(consent.updated_at);
      const until = timestamp(trusted.consentValidUntil);
      if (!consent.marketing || decided === undefined || updated === undefined || until === undefined ||
        decided > updated || updated > now || decided > now || until <= now ||
        trusted.consentUpdatedAt !== consent.updated_at) return undefined;
      return { until, revision: consent.updated_at! };
    } catch {
      return undefined;
    }
  }
  function sync() {
    const now = Date.now();
    const permit = permission(now);
    const tick = view.performance?.now?.();
    if (!permit || !Number.isFinite(tick) || tick < lastTick || now < documentState.arrivedAt) {
      // Revocation/opt-out/expiry destroys capture; never re-capture stale URL state.
      if (reference !== undefined) documentState.attempted = true;
      clear();
      return;
    }
    lastTick = tick;
    if (reference !== undefined) {
      if (consentRevision !== permit.revision || now < capturedAt || now >= expiresAt || tick >= monotonicExpiresAt) {
        clear();
        return;
      }
      // A shorter policy decision can only shorten retention, never extend it.
      expiresAt = Math.min(expiresAt, permit.until);
      monotonicExpiresAt = Math.min(monotonicExpiresAt, tick + permit.until - now);
    } else if (!documentState.attempted) {
      documentState.attempted = true;
      try {
        // Reloads and Back/Forward documents are not a fresh incoming click.
        const entry = view.performance?.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        if (entry?.type !== "navigate" || now >= documentState.arrivedAt + MAX_RETENTION_MS) return;
        const query = new URLSearchParams(view.location.search);
        const values = Array.from(query.entries()).filter(([key]) => key.toLowerCase() === "fbclid");
        if (values.length !== 1 || values[0][0] !== "fbclid" ||
          !/^[A-Za-z0-9_-]{1,512}$/.test(values[0][1])) return;
        reference = values[0][1];
        capturedOnce = true;
        capturedAt = now;
        expiresAt = Math.min(now + MAX_RETENTION_MS, documentState.arrivedAt + MAX_RETENTION_MS, permit.until);
        monotonicExpiresAt = tick + expiresAt - now;
        consentRevision = permit.revision;
      } catch { clear(); return; }
    }
    if (timer !== undefined) view.clearTimeout(timer);
    timer = undefined;
    if (reference !== undefined) {
      // Expiry destroys rather than reschedules, even after a wall-clock change.
      timer = view.setTimeout(clear, Math.max(0, Math.min(expiresAt - now, monotonicExpiresAt - tick)));
      for (const [link, original] of Array.from(links)) {
        const target = new URL(original);
        target.searchParams.set("fbclid", reference);
        link.href = target.href;
      }
    }
  }
  function bind(link: HTMLAnchorElement, destination: string) {
    // Only exact immutable original Benefits URLs; never normalize/repair input.
    if (!benefitsDestinations.has(destination)) {
      links.delete(link);
      link.href = destination;
      return;
    }
    links.set(link, destination);
    link.href = destination;
    sync();
  }
  function refresh() { if (!disposed) sync(); }
  function consentChanged() {
    // Ignore event detail: re-read persisted existing consent + trusted decision.
    // Never extend or recapture an existing reference after a consent change.
    if (reference !== undefined) { documentState.attempted = true; clear(); }
    refresh();
  }
  function storageChanged(event: Event) {
    const change = event as StorageEvent;
    if (change.key != null && change.key !== CONSENT_STORAGE_KEY) return;
    try { if (change.storageArea && change.storageArea !== view.localStorage) return; }
    catch { clear(); return; }
    consentChanged();
  }
  function abandon() {
    // Browser chrome may snapshot URLs after contextmenu/dragstart without a
    // later page event. Those actions deliberately use un-attributed originals.
    documentState.attempted = true;
    clear();
  }
  function drag(event: Event) {
    const anchor = event.composedPath().find(node => links.has(node as HTMLAnchorElement));
    if (capturedOnce && anchor) {
      // Browsers may prepopulate DataTransfer before dispatching dragstart.
      // Cleaning href alone cannot revoke that payload: cancel and clear it.
      event.preventDefault();
      try { (event as DragEvent).dataTransfer?.clearData(); } catch { /* drag is cancelled */ }
    }
    abandon();
  }
  function navigation(event: Event) {
    if (event.type === "keydown" && (event as KeyboardEvent).key !== "Enter") return;
    refresh();
  }
  const listeners: Array<[EventTarget, string, EventListener, boolean]> = [];
  function listen(target: EventTarget | undefined, type: string, callback: EventListener, capture = false) {
    if (!target || typeof target.addEventListener !== "function") return;
    target.addEventListener(type, callback, capture);
    listeners.push([target, type, callback, capture]);
  }
  listen(view, CONSENT_CHANGED_EVENT, consentChanged);
  listen(view, "storage", storageChanged);
  listen(view, "pageshow", refresh);
  listen(view, "popstate", refresh);
  listen(view, "focus", refresh);
  listen(view.document, "visibilitychange", refresh);
  listen(view, "pagehide", abandon);
  listen(view.document, "freeze", abandon);
  listen(view, "contextmenu", abandon, true);
  listen(view, "dragstart", drag, true);
  // Recheck primary, keyboard, modified-click and middle-click navigation.
  for (const event of ["pointerdown", "click", "auxclick", "keydown"]) listen(view, event, navigation, true);
  return {
    bind,
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      clear();
      links.clear();
      for (const [target, type, callback, capture] of listeners) target.removeEventListener(type, callback, capture);
      listeners.length = 0;
    },
  };
}
