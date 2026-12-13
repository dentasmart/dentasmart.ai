/**
 * Age UI for the packaged U.S. calculator. Install before starting its runtime;
 * installing after startup is also supported. Return the cleanup on unmount.
 *
 * IMPORTANT: this DOM adapter cannot change the runtime's closed-over rate()
 * function. The runtime must preserve ages 18–100 in demographics(), reject
 * unavailable adult sample indexes in rate(), include child age in h(), and
 * return null for households with children aged 15–18. Include both actual ages
 * in usePlan()'s loadedPlan key so changing age cannot retain a stale premium.
 * Never infer/interpolate rates for ages absent from the packaged dataset.
 */

const installations = new WeakMap<HTMLElement, () => void>();
let nextHelpId = 0;

export function installAgeControls(root: HTMLElement): () => void {
  const calculator = root.matches("[data-annual]")
    ? root
    : root.querySelector<HTMLElement>("[data-annual]");
  if (!calculator) return () => {};

  installations.get(calculator)?.();

  const adultAge = calculator.querySelector<HTMLSelectElement>("[data-age]");
  const family = calculator.querySelector<HTMLSelectElement>("[data-family]");
  const adultLabel = adultAge?.closest("label");
  if (!adultAge || !family || !adultLabel) return () => {};

  const document = calculator.ownerDocument;
  const originalOptions = Array.from(adultAge.options, option => option.cloneNode(true));
  const originalAge = adultAge.value;
  let selectedAge = validAdultAge(originalAge) ? originalAge : "40";
  let disposed = false;

  const childLabel = document.createElement("label");
  childLabel.dataset.childAgeControl = "";
  childLabel.append(document.createTextNode("Child age (all children)"));
  const childAge = document.createElement("input");
  childAge.type = "number";
  childAge.dataset.childAge = "";
  childAge.min = "0";
  childAge.max = "18";
  childAge.step = "1";
  childAge.inputMode = "numeric";
  // Zero selects the existing 0–14 sample; it is not an exact age-specific rate.
  childAge.value = "0";
  const help = document.createElement("p");
  help.id = `calculator-child-age-help-${++nextHelpId}`;
  help.className = "hint";
  help.dataset.childAgeHelp = "";
  help.textContent = "Children ages 0–14 use the published child-age sample, not an exact-age premium. For ages 15–18, enter your household quote.";
  childAge.setAttribute("aria-describedby", help.id);
  childLabel.append(childAge);
  adultLabel.after(childLabel);
  adultLabel.parentElement?.after(help);

  function validAdultAge(value: string): boolean {
    const age = Number(value);
    return value !== "" && Number.isInteger(age) && age >= 18 && age <= 100;
  }

  function sync(): void {
    if (disposed) return;
    const complete = adultAge!.options.length === 83 &&
      Array.from(adultAge!.options).every((option, index) => option.value === String(index + 18));
    if (!complete) {
      const options = document.createDocumentFragment();
      for (let age = 18; age <= 100; age++) {
        const option = document.createElement("option");
        option.value = String(age);
        option.textContent = `${age} years`;
        options.append(option);
      }
      adultAge!.replaceChildren(options);
    }
    adultAge!.value = selectedAge;

    const familyButton = calculator!.querySelectorAll<HTMLElement>("[data-person]")[1];
    const householdLabel = calculator!.querySelector<HTMLElement>("[data-house-label]");
    const isFamily = familyButton
      ? familyButton.getAttribute("aria-pressed") === "true"
      : !!householdLabel && !householdLabel.hidden;
    const hasChildren = isFamily && Number(family!.value.charAt(1)) > 0;
    if (childLabel.hidden === hasChildren) childLabel.hidden = !hasChildren;
    if (help.hidden === hasChildren) help.hidden = !hasChildren;
    childAge.disabled = !hasChildren;
    childAge.required = hasChildren;
  }

  // Capture the user's age before refreshHome() replaces sample options. A
  // synchronous bubble pass repairs the UI; runtime transformations are still
  // required because populate()/rate() run inside the target event handler.
  function remember(event: Event): void {
    const target = event.target as Element | null;
    if (target?.closest("[data-restore]")) {
      selectedAge = "40";
      childAge.value = "0";
    } else if (validAdultAge(adultAge!.value)) {
      selectedAge = adultAge!.value;
    }
  }
  const events = ["input", "change", "click"] as const;
  for (const event of events) {
    calculator.addEventListener(event, remember, true);
    calculator.addEventListener(event, sync);
  }

  const Observer = document.defaultView?.MutationObserver;
  const observer = Observer ? new Observer(sync) : null;
  observer?.observe(adultAge, { childList: true, subtree: true });
  // Runtime demographics also runs on startup/reset and changes household UI.
  observer?.observe(calculator, {
    attributes: true,
    subtree: true,
    attributeFilter: ["aria-pressed", "hidden"],
  });
  sync();

  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    observer?.disconnect();
    for (const event of events) {
      calculator.removeEventListener(event, remember, true);
      calculator.removeEventListener(event, sync);
    }
    childLabel.remove();
    help.remove();
    adultAge.replaceChildren(...originalOptions);
    adultAge.value = originalAge;
    installations.delete(calculator);
  };
  installations.set(calculator, cleanup);
  return cleanup;
}
