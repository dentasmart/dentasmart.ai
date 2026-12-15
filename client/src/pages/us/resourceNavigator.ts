export const RESOURCE_INTENTS = ["review", "compare", "check", "team"] as const;
export type ResourceIntent = (typeof RESOURCE_INTENTS)[number];
export type InsuranceChoice = "no" | "have" | "not-sure" | "prefer-not-to-say";
export type EstimateChoice = "yes" | "no" | "skip";

/** All 50 U.S. states plus the District of Columbia; no inferred region. */
export const US_RESOURCE_STATES = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"],
  ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"],
  ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"],
  ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"],
  ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"],
  ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"],
  ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"],
  ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"],
  ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"],
  ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"],
  ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
] as const;

export type ResourceSelections = {
  intent: ResourceIntent | "";
  insurance: InsuranceChoice | "";
  estimate: EstimateChoice | "";
  state: string;
};
export type ResourceDecision = {
  region: "known" | "excluded" | "non-us" | "unknown";
  message: string;
  links: ReadonlyArray<{ label: string; href: string }>;
};

const QUICK_CHECK = { label: "Explore Quick Check in the app", href: "/us/download/" };

/** Pure resource routing, not clinical triage or a determination of eligibility.
 * Insurance and estimate choices never imply coverage, savings, or eligibility.
 * Every destination is a fixed literal; no choice is carried to a destination.
 */
export function decideResourceLinks(selections: Readonly<ResourceSelections>): ResourceDecision {
  if (selections.state === "non-us" || ["UT", "VT", "WA"].includes(selections.state)) {
    return {
      region: selections.state === "non-us" ? "non-us" : "excluded",
      message: "For this region, this navigator offers app-only resources, not benefit enrollment or dentist-network options. Check app pricing and explore Quick Check; app availability may vary.",
      links: [{ label: "View app-only pricing", href: "/pricing/" }, QUICK_CHECK],
    };
  }
  if (!US_RESOURCE_STATES.some(([code]) => code === selections.state)) {
    return {
      region: "unknown",
      message: "Your region has not been verified. Check region information on the U.S. pricing page before considering benefits. This navigator does not determine eligibility or offer enrollment for an unknown state.",
      links: [{ label: "Verify region on U.S. pricing", href: "/us/pricing/" }, QUICK_CHECK],
    };
  }
  switch (selections.intent) {
    case "review":
      return {
        region: "known",
        message: "Read about reviewing proposed dental work. To explore benefit information, use the existing official sign-in and choose Benefits. Confirm current terms and regional availability there; this is not an eligibility guarantee.",
        links: [
          { label: "Review proposed dental work", href: "/us/treatment-plan-review/" },
          { label: "Official sign-in: choose Benefits", href: "https://subscription.dentasmart.ai/login" },
        ],
      };
    case "compare":
      return {
        region: "known",
        message: "Use the cost calculator to compare fees and the finder to research dentists. Confirm fees, participation, and availability directly; no savings or eligibility are guaranteed.",
        links: [
          { label: "Compare dental costs", href: "/us/compare-dental-costs/" },
          { label: "Find a dentist", href: "/us/find-a-dentist/" },
        ],
      };
    case "check":
      return {
        region: "known",
        message: "Explore Quick Check in the app for oral-health information. It does not provide clinical triage or replace care from a dental professional.",
        links: [QUICK_CHECK],
      };
    case "team":
      return {
        region: "known",
        message: "Read about options for organizations and teams. Confirm current terms and regional availability; this suggestion is not an eligibility guarantee.",
        links: [{ label: "Explore organization resources", href: "/us/organizations/" }],
      };
    default:
      return {
        region: "known",
        message: "Choose what you would like to do to see a relevant resource. This navigator does not determine eligibility.",
        links: [QUICK_CHECK],
      };
  }
}

/** Optional enhancement: only populates explicit mounts, never gates page CTAs. */
export function installResourceNavigator(root: HTMLElement): () => void {
  const mounts = root.matches("[data-resource-navigator]")
    ? [root]
    : Array.from(root.querySelectorAll<HTMLElement>("[data-resource-navigator]"));
  const cleanups = mounts.map(mount => {
    const doc = mount.ownerDocument;
    const view = doc.defaultView;
    const empty = (): ResourceSelections => ({ intent: "", insurance: "", estimate: "", state: "" });
    let selections = empty();
    let step = 1;
    let disposed = false;
    let controlCleanups: Array<() => void> = [];

    function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) {
      const element = doc.createElement(tag);
      if (text !== undefined) element.textContent = text;
      return element;
    }
    function listen(target: HTMLElement, type: string, handler: (event: Event) => void) {
      target.addEventListener(type, handler);
      controlCleanups.push(() => target.removeEventListener(type, handler));
    }
    function clearControls() {
      for (const cleanup of controlCleanups) cleanup();
      controlCleanups = [];
    }

    const section = node("section");
    section.className = "ds-resource-navigator";
    section.setAttribute("aria-label", "Optional resource navigator");
    section.append(node("h2", "Find a resource (optional)"));
    section.append(node("p", "This navigator only suggests resources. It does not provide clinical triage and is not an eligibility guarantee. You can use the page’s direct links at any time without completing it."));
    const privacy = node("p", "Choices stay in memory for this page only. We do not save or send them. Clear, refresh, or browser Back/Forward clears your choices.");
    privacy.className = "ds-rn-note";
    section.append(privacy);
    const status = node("p");
    status.className = "ds-rn-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    const panel = node("div");
    section.append(status, panel);
    mount.append(section);

    // Keep widget events out of the existing delegated runtime/CTA handlers.
    // Native anchor navigation is never prevented, rewritten, or intercepted.
    const contain = (event: Event) => event.stopPropagation();
    const containedEvents = ["click", "input", "change", "submit"] as const;
    for (const type of containedEvents) section.addEventListener(type, contain);

    function selectField<T extends string>(
      legendText: string,
      labelText: string,
      options: ReadonlyArray<readonly [T, string]>,
      value: string,
      update: (value: T | "") => void,
    ) {
      const fieldset = node("fieldset");
      fieldset.append(node("legend", legendText));
      const label = node("label", labelText);
      label.className = "ds-rn-select-label";
      const select = node("select");
      select.setAttribute("aria-label", labelText);
      select.required = true;
      select.setAttribute("autocomplete", "off");
      const placeholder = node("option", "Select an option");
      placeholder.value = "";
      select.append(placeholder);
      for (const [key, text] of options) {
        const option = node("option", text);
        option.value = key;
        select.append(option);
      }
      select.value = value;
      label.append(select);
      fieldset.append(label);
      panel.append(fieldset);
      listen(select, "change", () => update(select.value as T | ""));
      return select;
    }
    function button(label: string, action: () => void) {
      const control = node("button", label);
      control.type = "button";
      listen(control, "click", action);
      return control;
    }
    function reset(focus: boolean) {
      if (disposed) return;
      selections = empty();
      step = 1;
      render(focus);
    }
    function transition(next: number) {
      step = next;
      render(true);
    }
    function render(focus = false) {
      if (disposed) return;
      clearControls();
      panel.replaceChildren();
      const titles = ["Choose your goal", "Choose your context", "Explore resources"];
      status.textContent = `Step ${step} of 3: ${titles[step - 1]}`;
      const heading = node("h3", titles[step - 1]);
      heading.tabIndex = -1;
      panel.append(heading);
      const actions = node("div");
      actions.className = "ds-rn-actions";

      if (step === 1) {
        const fieldset = node("fieldset");
        fieldset.append(node("legend", "What would you like to do?"));
        const options: ReadonlyArray<readonly [ResourceIntent, string]> = [
          ["review", "Review proposed dental work"],
          ["compare", "Compare fees"],
          ["check", "Check oral health"],
          ["team", "Offer a team benefit"],
        ];
        const radios: HTMLInputElement[] = [];
        for (const [value, text] of options) {
          const label = node("label");
          label.className = "ds-rn-choice";
          const input = node("input");
          input.type = "radio";
          // A shared name scopes native radio-keyboard navigation to this mount.
          input.name = `resource-intent-${mounts.indexOf(mount)}`;
          input.value = value;
          input.required = true;
          input.checked = selections.intent === value;
          input.setAttribute("autocomplete", "off");
          label.append(input, doc.createTextNode(text));
          fieldset.append(label);
          radios.push(input);
          listen(input, "change", () => { if (input.checked) selections.intent = value; });
        }
        panel.append(fieldset);
        actions.append(button("Continue", () => {
          if (!selections.intent) {
            status.textContent = "Step 1 of 3: Choose a goal before continuing.";
            radios[0].focus();
            return;
          }
          transition(2);
        }));
      } else if (step === 2) {
        panel.append(node("p", "These choices provide context only. They do not determine insurance coverage or benefit eligibility. Choose Skip or Prefer not to say if you wish."));
        const insurance = selectField<InsuranceChoice>("Insurance", "Do you have dental insurance?", [
          ["no", "No"], ["have", "I have dental insurance"],
          ["not-sure", "Not sure"], ["prefer-not-to-say", "Prefer not to say"],
        ], selections.insurance, value => { selections.insurance = value; });
        const estimate = selectField<EstimateChoice>("Estimate", "Do you have an estimate for proposed dental work?", [
          ["yes", "Yes"], ["no", "No"], ["skip", "Skip"],
        ], selections.estimate, value => { selections.estimate = value; });
        const state = selectField<string>("Region", "Which U.S. state are you in?", [
          ...US_RESOURCE_STATES.map(([code, name]) => [code, `${name} (${code})`] as const),
          ["non-us", "Outside the United States"], ["not-sure", "Not sure"],
        ], selections.state, value => { selections.state = value; });
        actions.append(button("Back", () => transition(1)), button("Show resources", () => {
          const missing = [insurance, estimate, state].find(select => !select.value);
          if (missing) {
            status.textContent = "Step 2 of 3: Choose an option for each question; skipping or uncertainty options are available.";
            missing.focus();
            return;
          }
          transition(3);
        }));
      } else {
        const decision = decideResourceLinks(selections);
        panel.append(node("p", decision.message));
        const list = node("ul");
        list.className = "ds-rn-links";
        for (const resource of decision.links) {
          const item = node("li");
          const link = node("a", resource.label);
          link.setAttribute("href", resource.href);
          link.setAttribute("referrerpolicy", "no-referrer");
          link.rel = "noreferrer";
          item.append(link);
          list.append(item);
        }
        panel.append(list);
        actions.append(button("Back", () => transition(2)));
      }
      actions.append(button("Clear", () => reset(true)));
      panel.append(actions);
      if (focus) heading.focus();
    }

    const resetOnNavigation = () => reset(false);
    view?.addEventListener("pageshow", resetOnNavigation);
    view?.addEventListener("popstate", resetOnNavigation);
    render();
    return () => {
      if (disposed) return;
      disposed = true;
      selections = empty();
      step = 1;
      clearControls();
      view?.removeEventListener("pageshow", resetOnNavigation);
      view?.removeEventListener("popstate", resetOnNavigation);
      for (const type of containedEvents) section.removeEventListener(type, contain);
      section.remove();
    };
  });
  return () => { for (const cleanup of cleanups) cleanup(); };
}
