import {
  CALCULATOR_CHECKLIST,
  CALCULATOR_CONSENT,
  CALCULATOR_EXCLUDED_STATES,
  CALCULATOR_STATES,
  safeCalculatorAttribution,
} from "../../../../shared/calculatorOptIn";

const installations = new WeakMap<HTMLElement, () => void>();
const FAILURE = "We couldn’t complete your request. Please try again later. Your comparison and exports are still available.";
const SAVED = "Signup saved. Your checklist is ready below. Nothing has been emailed from this page. No marketing emails will be sent while email confirmation is pending.";
const EXCLUDED = "DentaSmart Benefits Plan offers are unavailable in Utah, Vermont and Washington. If you live in one of these states, your request is for the checklist and additional information only, not Benefits Plan offers.";

/** Optional and separate from calculator answers, rendering, reports and enrollment. */
export function installCalculatorOptIn(root: HTMLElement): () => void {
  const mount = root.matches("[data-calculator-opt-in]")
    ? root
    : root.querySelector<HTMLElement>("[data-calculator-opt-in]");
  if (!mount) return () => {};
  installations.get(mount)?.();

  const form = mount.querySelector<HTMLFormElement>("[data-calculator-opt-in-form]");
  const email = mount.querySelector<HTMLInputElement>("[data-calculator-opt-in-email]");
  const state = mount.querySelector<HTMLSelectElement>("[data-calculator-opt-in-state]");
  const consent = mount.querySelector<HTMLInputElement>("[data-calculator-opt-in-consent]");
  const consentCopy = mount.querySelector<HTMLElement>("[data-calculator-opt-in-consent-copy]");
  const website = mount.querySelector<HTMLInputElement>("[data-calculator-opt-in-website]");
  const button = mount.querySelector<HTMLButtonElement>("[data-calculator-opt-in-submit]");
  const error = mount.querySelector<HTMLElement>("[data-calculator-opt-in-error]");
  const status = mount.querySelector<HTMLElement>("[data-calculator-opt-in-status]");
  const region = mount.querySelector<HTMLElement>("[data-calculator-opt-in-region]");
  const checklist = mount.querySelector<HTMLElement>("[data-calculator-opt-in-checklist]");
  const list = mount.querySelector<HTMLOListElement>("[data-calculator-opt-in-questions]");
  const view = mount.ownerDocument.defaultView;
  if (!form || !email || !state || !consent || !consentCopy || !website || !button || !error || !status || !region || !checklist || !list || !view) return () => {};

  // method=dialog has no native network fallback outside a dialog. Only this
  // submit handler may transmit; the server-rendered submit button is disabled.
  form.method = "dialog";
  consentCopy.textContent = CALCULATOR_CONSENT;
  let disposed = false;
  let pending = false;
  let completed = false;
  let selectedState = "";
  let generation = 0;
  let controller: AbortController | null = null;

  const controls = [email, state, consent, website];
  function busy(value: boolean): void {
    for (const control of controls) control!.disabled = value;
    button!.disabled = value || completed;
    form!.setAttribute("aria-busy", String(value));
  }
  function clearError(): void {
    error!.textContent = "";
    error!.hidden = true;
    for (const control of [email, state, consent]) control!.removeAttribute("aria-invalid");
  }
  function fail(message: string, control?: HTMLElement): void {
    error!.textContent = message;
    error!.hidden = false;
    if (control) {
      control.setAttribute("aria-invalid", "true");
      control.focus();
    }
  }
  function syncRegion(): void {
    region!.textContent = CALCULATOR_EXCLUDED_STATES.includes(selectedState) ? EXCLUDED : "";
    region!.hidden = region!.textContent === "";
  }
  function reset(): void {
    generation++;
    controller?.abort();
    controller = null;
    pending = false;
    completed = false;
    selectedState = "";
    email!.value = "";
    state!.value = "";
    consent!.checked = false;
    website!.value = "";
    form!.hidden = false;
    checklist!.hidden = true;
    list!.replaceChildren();
    checklist!.querySelector("[data-calculator-opt-in-confirmation]")?.remove();
    status!.textContent = "";
    clearError();
    syncRegion();
    busy(false);
  }
  function contain(event: Event): void {
    // Do not cancel native control/link behavior. Calculator listeners must not
    // see contact fields or refresh results while someone edits this form.
    event.stopPropagation();
  }
  function edited(event: Event): void {
    contain(event);
    selectedState = state!.value;
    clearError();
    syncRegion();
  }
  function preserveIndependentState(event: Event): void {
    if ((event.target as Element | null)?.closest("[data-restore]")) {
      // The calculator's existing reset scans all descendant selects. Restore
      // this independent selection after that target handler has run.
      state!.value = selectedState;
    }
  }
  async function submit(event: Event): Promise<void> {
    event.preventDefault();
    contain(event);
    if (disposed || pending || completed) return;
    clearError();
    const address = email!.value.trim();
    if (!address || address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !email!.validity.valid) {
      fail("Enter a valid email address.", email!);
      return;
    }
    if (!CALCULATOR_STATES.some(([code]) => code === state!.value)) {
      fail("Choose your U.S. state or District of Columbia.", state!);
      return;
    }
    if (!consent!.checked) {
      fail("Check the email consent box if you want the checklist and emails.", consent!);
      return;
    }
    if (website!.value !== "") {
      fail(FAILURE);
      return;
    }

    // Read query parameters only after explicit, fully validated consent. Never
    // retain the URL, referrer, calculator answers, IDs or arbitrary UTM values.
    const query = new URLSearchParams(view!.location.search);
    const attribution = safeCalculatorAttribution({
      utm_source: query.get("utm_source"),
      utm_medium: query.get("utm_medium"),
      utm_campaign: query.get("utm_campaign"),
    });
    const payload = { email: address, state: state!.value, consent: true, attribution, website: "" };
    const requestGeneration = ++generation;
    controller = new AbortController();
    pending = true;
    busy(true);
    status!.textContent = "Submitting your request…";
    try {
      const response = await view!.fetch("/api/calculator-opt-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok || response.redirected || response.type === "opaqueredirect") throw new Error("Request failed");
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("success" in result) || result.success !== true || !("confirmationStatus" in result) || result.confirmationStatus !== "pending") throw new Error("Request failed");
      if (disposed || requestGeneration !== generation) return;
      completed = true;
      // Use fixed generic copy, not backend messages or the submitted address.
      // New and existing addresses receive the same instant checklist.
      const eligible = !CALCULATOR_EXCLUDED_STATES.includes(payload.state);
      status!.textContent = SAVED + (eligible
        ? " Open the confirmation form to request your confirmation email."
        : " Your request is for the checklist and additional information only, not Benefits Plan offers.");
      list!.replaceChildren(...CALCULATOR_CHECKLIST.map(question => {
        const item = mount!.ownerDocument.createElement("li");
        item.textContent = question;
        return item;
      }));
      if (eligible) {
        // Public-link fallback only: no email in the URL, embed, autofill or
        // automated request. The visitor decides whether to open Zoho's form.
        const confirmation = mount!.ownerDocument.createElement("a");
        confirmation.textContent = "Confirm email preferences with Zoho";
        confirmation.className = "text-link ds-opt-in-confirmation";
        confirmation.setAttribute("data-calculator-opt-in-confirmation", "");
        confirmation.setAttribute("href", "https://zc.vg/WDlLz");
        confirmation.setAttribute("target", "_blank");
        confirmation.setAttribute("rel", "noopener noreferrer");
        confirmation.setAttribute("referrerpolicy", "no-referrer");
        checklist!.append(confirmation);
      }
      checklist!.hidden = false;
      form!.hidden = true;
      email!.value = "";
      website!.value = "";
    } catch {
      if (disposed || requestGeneration !== generation) return;
      status!.textContent = "";
      fail(FAILURE);
    } finally {
      if (!disposed && requestGeneration === generation) {
        pending = false;
        controller = null;
        busy(false);
      }
    }
  }

  reset();
  form.addEventListener("submit", submit);
  form.addEventListener("input", edited);
  form.addEventListener("change", edited);
  mount.addEventListener("click", contain);
  root.addEventListener("click", preserveIndependentState);
  const resetEvents = ["pagehide", "pageshow", "popstate"] as const;
  for (const type of resetEvents) view.addEventListener(type, reset);
  const cleanup = (): void => {
    if (disposed) return;
    reset();
    disposed = true;
    button.disabled = true;
    form.removeEventListener("submit", submit);
    form.removeEventListener("input", edited);
    form.removeEventListener("change", edited);
    mount.removeEventListener("click", contain);
    root.removeEventListener("click", preserveIndependentState);
    for (const type of resetEvents) view.removeEventListener(type, reset);
    installations.delete(mount);
  };
  installations.set(mount, cleanup);
  return cleanup;
}
