import { CALCULATOR_STATES, CALCULATOR_EXCLUDED_STATES, RESOURCE_CONSENT, RESOURCE_IDS } from "@shared/calculatorOptIn";

const installations = new WeakMap<HTMLElement, () => void>();
/** Direct resources remain ungated. This form requests optional email tips only,
 * never a report, calculator result or automatic email delivery. */
export function installResourceOptIn(root: HTMLElement): () => void {
  const mount = root.querySelector<HTMLElement>("[data-resource-opt-in]");
  if (!mount) return () => {};
  installations.get(mount)?.();
  const view = mount.ownerDocument.defaultView;
  const form = mount.querySelector<HTMLFormElement>("form");
  const email = mount.querySelector<HTMLInputElement>("[data-resource-email]");
  const state = mount.querySelector<HTMLSelectElement>("[data-resource-state]");
  const resource = mount.querySelector<HTMLSelectElement>("[data-resource-choice]");
  const consent = mount.querySelector<HTMLInputElement>("[data-resource-consent]");
  const wording = mount.querySelector<HTMLElement>("[data-resource-consent-copy]");
  const website = mount.querySelector<HTMLInputElement>("[data-resource-website]");
  const button = mount.querySelector<HTMLButtonElement>("button[type=submit]");
  const status = mount.querySelector<HTMLElement>("[data-resource-status]");
  const error = mount.querySelector<HTMLElement>("[data-resource-error]");
  const region = mount.querySelector<HTMLElement>("[data-resource-region]");
  if (!view || !form || !email || !state || !resource || !consent || !wording || !website || !button || !status || !error || !region) return () => {};
  form.method = "dialog";
  wording.textContent = RESOURCE_CONSENT;
  let disposed = false, pending = false, completed = false, generation = 0;
  let controller: AbortController | undefined;
  let timeout: number | undefined;
  function clearError() { error!.textContent = ""; error!.hidden = true; }
  function reset() {
    generation++; controller?.abort(); controller = undefined;
    if (timeout !== undefined) view!.clearTimeout(timeout);
    timeout = undefined; pending = completed = false;
    email!.value = ""; state!.value = ""; resource!.value = ""; consent!.checked = false; website!.value = "";
    for (const control of [email, state, resource, consent, website]) control!.disabled = false;
    button!.disabled = disposed; status!.textContent = ""; region!.textContent = "";
    form!.setAttribute("aria-busy", "false"); clearError();
  }
  function fail(message: string) { error!.hidden = false; error!.textContent = message; }
  function changed(event: Event) {
    event.stopPropagation(); clearError();
    region!.textContent = CALCULATOR_EXCLUDED_STATES.includes(state!.value)
      ? "Benefits Plan offers are unavailable in Utah, Vermont and Washington. You can still use all free resources and explore the Personal AI Dentist app." : "";
  }
  async function submit(event: Event) {
    event.preventDefault(); event.stopPropagation();
    if (disposed || pending || completed) return;
    clearError();
    const address = email!.value.trim();
    if (!address || address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !email!.validity.valid) { fail("Enter a valid email address."); email!.focus(); return; }
    if (!CALCULATOR_STATES.some(([code]) => code === state!.value)) { fail("Choose your U.S. state or District of Columbia."); state!.focus(); return; }
    if (!(RESOURCE_IDS as readonly string[]).includes(resource!.value)) { fail("Choose a free resource."); resource!.focus(); return; }
    if (!consent!.checked) { fail("Check the email consent box only if you want optional emails. All resources are available without signup."); consent!.focus(); return; }
    if (website!.value !== "") { fail("We could not save your request. Your free resources are still available."); return; }
    const payload = { email: address, state: state!.value, resource: resource!.value, consent: true, website: "" };
    const requestGeneration = ++generation;
    controller = new AbortController(); pending = true; button!.disabled = true;
    form!.setAttribute("aria-busy", "true"); status!.textContent = "Saving your request…";
    for (const control of [email, state, resource, consent, website]) control!.disabled = true;
    // Bound both fetch and response-body consumption; no third-party calls.
    timeout = view!.setTimeout(() => controller?.abort(), 8000);
    try {
      const response = await view!.fetch("/api/calculator-opt-in", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", signal: controller.signal,
      });
      if (!response.ok || response.redirected || response.type === "opaqueredirect") throw new Error("Unavailable");
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("success" in result) || result.success !== true || !("confirmationStatus" in result) || result.confirmationStatus !== "pending") throw new Error("Unavailable");
      if (disposed || generation !== requestGeneration) return;
      completed = true; email!.value = ""; website!.value = "";
      status!.textContent = "Request saved. All three resources are available above. No email has been sent. Email confirmation and delivery are not connected for this resource signup; marketing remains pending.";
      // Do not reuse the calculator-specific Zoho form for a different consent.
    } catch {
      if (!disposed && generation === requestGeneration) {
        status!.textContent = "";
        fail("We could not save your request. Please try again. Your free resources are still available.");
      }
    } finally {
      if (!disposed && generation === requestGeneration) {
        if (timeout !== undefined) view!.clearTimeout(timeout);
        timeout = undefined; controller = undefined; pending = false;
        form!.setAttribute("aria-busy", "false"); button!.disabled = completed;
        if (!completed) for (const control of [email, state, resource, consent, website]) control!.disabled = false;
      }
    }
  }
  reset();
  form.addEventListener("submit", submit); form.addEventListener("change", changed); form.addEventListener("input", changed);
  for (const event of ["pagehide", "pageshow", "popstate"]) view.addEventListener(event, reset);
  const dispose = () => {
    if (disposed) return;
    disposed = true; reset();
    form.removeEventListener("submit", submit); form.removeEventListener("change", changed); form.removeEventListener("input", changed);
    for (const event of ["pagehide", "pageshow", "popstate"]) view.removeEventListener(event, reset);
    installations.delete(mount);
  };
  installations.set(mount, dispose); return dispose;
}
