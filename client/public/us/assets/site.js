"use strict";

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".site-nav");
const mobile = window.matchMedia("(max-width: 1140px)");

const resources = document.querySelector(".nav-resources");
function closeMenu() {
  if (resources) resources.open = false;
  menuButton.setAttribute("aria-expanded", "false");
  navigation.classList.remove("is-open");
}

if (menuButton && navigation) {
  menuButton.hidden = false;
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") === "true";
    if (open) return closeMenu();
    menuButton.setAttribute("aria-expanded", String(!open));
    navigation.classList.toggle("is-open", !open);
  });
  mobile.addEventListener("change", closeMenu);
  document.addEventListener("click", (event) => {
    if (menuButton.contains(event.target)) return;
    if (resources && !resources.contains(event.target)) resources.open = false;
    if (!navigation.contains(event.target) || event.target.closest("a")) closeMenu();
  });
  document.addEventListener("focusin", (event) => {
    if (resources && !resources.contains(event.target)) resources.open = false;
    if (!navigation.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && resources?.open) {
      resources.open = false;
      resources.querySelector("summary").focus();
      return;
    }
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      closeMenu();
      menuButton.focus();
    }
  });
}

const offerExpires = new Date(document.body.dataset.offerExpires);

const offerMultiplier = Number(document.body.dataset.offerMultiplier);
const offerMoney = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"});
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

let expiryTimer;
function refreshOffer() {
  clearTimeout(expiryTimer);
  const remaining = offerExpires.getTime() - Date.now();
  const active = remaining > 0;
  for (const offer of document.querySelectorAll("[data-holiday]")) {
    offer.hidden = !active;
  }
  if (active) expiryTimer = setTimeout(refreshOffer, Math.min(remaining, 86400000));
}
refreshOffer();
window.addEventListener("pageshow", refreshOffer);
document.addEventListener("visibilitychange", refreshOffer);

for (const button of document.querySelectorAll("[data-copy-code]")) {
  let clearStatus;
  button.addEventListener("click", async () => {
    const status = button.parentElement.querySelector("[data-copy-status]");
    const code = document.body.dataset.offerCode;
    clearTimeout(clearStatus);
    try {
      await navigator.clipboard.writeText(code);
      status.textContent = "Copied!";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(button);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Copy the selected code";
    }
    clearStatus = setTimeout(() => { status.textContent = ""; }, 2400);
  });
}

const previews = document.querySelectorAll("[data-enlarge]");
if (previews.length && typeof HTMLDialogElement !== "undefined") {
  const viewer = document.createElement("dialog");
  viewer.className = "preview";
  viewer.setAttribute("aria-label", "App screenshot");
  const picture = new Image();
  const close = document.createElement("button");
  close.className = "preview-close";
  close.type = "button";
  close.textContent = "Close";
  viewer.append(close, picture);
  document.body.append(viewer);
  for (const preview of previews) {
    preview.setAttribute("aria-haspopup", "dialog");
    preview.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      picture.src = preview.href;
      picture.alt = preview.querySelector("img").alt;
      viewer.showModal();
    });
  }
  close.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer) viewer.close();
  });
}

function showBilling(pricing, billing) {
  const yearly = billing === "yearly";

  for (const card of pricing.querySelectorAll("[data-plan-card]")) {
    const { planCard, monthly, yearly: yearlyAmount } = card.dataset;
    const amount = Number(yearly ? yearlyAmount : monthly);
    const unit = yearly ? "/ year" : "/ month";

    card.querySelector("[data-plan-price]").textContent = money.format(amount);
    card.querySelector("[data-plan-unit]").textContent = unit;
    card.querySelector("[data-plan-billing]").textContent = yearly
      ? "Paid yearly · Save " + money.format(Number(monthly) * 12 - amount) + ""
      : "Billed monthly";
    card.querySelector("[data-offer-price]").textContent = offerMoney.format(amount * offerMultiplier);
    card.querySelector("[data-offer-unit]").textContent = unit;
    card.querySelector("[data-offer-billing]").textContent = yearly
      ? "Paid once"
      : "Monthly price with the code";

    const link = card.querySelector("[data-plan-link]");
    const target = new URL(link.href);
    target.searchParams.set("plan", planCard);
    target.searchParams.set("billing", billing);
    link.href = target.pathname + target.search;
  }

  pricing.querySelector("[data-billing-note]").textContent = yearly
    ? "Pay once a year. Save two months."
    : pricing.dataset.monthlyNote;
}

for (const pricing of document.querySelectorAll("[data-pricing]")) {
  const billingPicker = pricing.querySelector("[data-billing-picker]");
  pricing.dataset.monthlyNote = pricing.querySelector("[data-billing-note]").textContent;
  billingPicker.hidden = false;
  const syncBilling = () => showBilling(pricing, billingPicker.querySelector(":checked").value);
  syncBilling();
  window.addEventListener("pageshow", syncBilling);
  billingPicker.addEventListener("change", (event) => showBilling(pricing, event.target.value));
}

const joinSummary = document.querySelector("[data-join-summary]");

if (joinSummary) {
  const params = new URLSearchParams(location.search);
  const plans = JSON.parse(joinSummary.dataset.planOptions);
  const plan = plans.find((option) => option.key === params.get("plan"));
  const billing = params.get("billing");
  const validBilling = billing === "monthly" || billing === "yearly";

  if (plan && validBilling) {
    const yearly = billing === "yearly";
    const amount = yearly ? plan.yearly : plan.monthly;
    const unit = yearly ? " / year" : " / month";
    joinSummary.querySelector("[data-join-title]").textContent = plan.name;
    joinSummary.querySelector("[data-join-price]").textContent = money.format(amount) + unit;
    joinSummary.querySelector("[data-join-billing]").textContent = yearly
      ? "Regular price, paid once a year."
      : "Regular monthly price.";
    const special = document.querySelector("[data-join-special]");
    special.textContent = offerMoney.format(amount * offerMultiplier) + unit
      + " with the code";
    special.hidden = false;
    document.querySelector("[data-choose-prompt]").hidden = true;
    joinSummary.hidden = false;
  }
}

// Switch screenshots and their plain-language questions together. Without JS
// every example remains visible and each screenshot still opens as a link.
for (const tour of document.querySelectorAll("[data-tour]")) {
  const buttons = tour.querySelectorAll("[data-show-screen]");
  const items = tour.querySelectorAll("[data-app-screen], [data-app-tip]");
  function display(id) {
    for (const item of items) item.hidden = (item.dataset.appScreen ?? item.dataset.appTip) !== id;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.showScreen === id));
  }
  for (const button of buttons) button.addEventListener("click", () => display(button.dataset.showScreen));
  display("0");
  tour.querySelector(".tour-switch").hidden = false;
}

// Compare separate estimates for the same work. Never transmit or persist the amounts.
for (const tool of document.querySelectorAll("[data-quote-tool]")) {
  const get = key => tool.querySelector("[data-" + key + "]");
  const insured = get("current-fee");
  const member = get("member-fee");
  const membership = get("quote-plan");
  const output = get("quote-result");
  const costKey = tool.querySelector(".fine-print");
  const dollars = cents => (cents % 100 === 0 ? money : offerMoney).format(cents / 100);
  function compareQuotes() {
    const example = insured.value === insured.defaultValue && member.value === member.defaultValue && membership.selectedIndex === 0;
    const valid = insured.validity.valid && member.validity.valid;
    get("quote-title").textContent = example ? "Example for the same treatment" : "Your two quotes";
    get("quote-chart").hidden = !valid;
    if (!valid) {
      output.textContent = "Enter both prices from $0 to $999,999.99, with up to two decimal places.";
      return;
    }
    const firstQuote = Math.round(insured.valueAsNumber * 100);
    const memberFee = Math.round(member.valueAsNumber * 100);
    const cost = Number(membership.value) * 100;
    const total = memberFee + cost;
    const gap = firstQuote - total;
    const highest = Math.max(firstQuote, total, 1);
    get("quote-label").textContent = example ? "After insurance" : "Current quote";
    get("first-total").textContent = dollars(firstQuote);
    get("second-total").textContent = dollars(total);
    get("first-bar").style.width = firstQuote / highest * 100 + "%";
    get("member-bar").style.width = memberFee / highest * 100 + "%";
    get("annual-bar").style.width = cost / highest * 100 + "%";
    get("fee-key").textContent = dollars(memberFee) + " dentist fee";
    get("membership-key").textContent = dollars(cost) + (cost ? " membership" : " extra as a member");
    const headline = document.createElement("strong");
    if (gap > 0) headline.textContent = "DentaSmart is " + dollars(gap) + " less" + (example ? " in this example." : ".");
    else if (gap < 0) headline.textContent = "Your current quote is " + dollars(-gap) + " less.";
    else headline.textContent = "Both options cost the same.";
    const totals = document.createElement("span");
    totals.className = "sr-only";
    totals.textContent = "Current quote " + dollars(firstQuote) + ". DentaSmart " + dollars(total) + ", including " + dollars(cost) + " in new membership fees.";
    output.replaceChildren(headline, totals);
    costKey.textContent = (cost ? "Includes one year at regular rates." : "Existing member. No new membership fee.") + " Assumes unchanged premiums. Confirm fees with your dentist.";
  }
  tool.hidden = false;
  tool.addEventListener("input", compareQuotes);
  tool.addEventListener("change", compareQuotes);
  tool.querySelector(".reset-quotes").addEventListener("click", () => {
    insured.value = insured.defaultValue;
    member.value = member.defaultValue;
    membership.selectedIndex = 0;
    compareQuotes();
    insured.focus();
  });
  window.addEventListener("pageshow", compareQuotes);
  compareQuotes();
}

// Keep the chosen billing cycle when a visitor goes back to edit it.
const previousBilling = new URLSearchParams(location.search).get("billing");
const editPlan = document.querySelector("[data-join-summary]:not([hidden]) .join-heading a");
if (editPlan) {
  const link = new URL(editPlan.href);
  link.searchParams.set("billing", previousBilling);
  editPlan.href = link;
}
if (previousBilling === "yearly") {
  for (const pricing of document.querySelectorAll("[data-pricing]")) {
    pricing.querySelector('[name="billing"][value="yearly"]').checked = true;
    showBilling(pricing, "yearly");
  }
}


// Question panels stay usable without scripting.
for (const panel of document.querySelectorAll("[data-local-faq]")) {
  const button = panel.querySelector(".more-faq");
  const rest = Array.from(panel.querySelectorAll(".faq-list details")).slice(4);
  const label = button.textContent;
  function expand(show) {
    rest.forEach((item) => { item.hidden = !show; });
    button.setAttribute("aria-expanded", String(show));
    button.textContent = show ? "Show fewer questions" : label;
  }
  if (rest.length) {
    button.hidden = false;
    expand(false);
    button.addEventListener("click", () => {
      const show = button.getAttribute("aria-expanded") !== "true";
      expand(show);
      if (show) rest[0].querySelector("summary").focus({preventScroll:true});
      else button.scrollIntoView({block:"nearest"});
    });
  }
}

const library = document.querySelector(".faq-library");
if (library) {
  const field = library.querySelector("#search-faq");
  const groups = Array.from(library.querySelectorAll("[data-topic]"));
  const normalize = value => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const searchQuestions = () => {
    const words = field.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    let matches = 0;
    for (const group of groups) {
      let found = 0;
      for (const question of group.querySelectorAll("details")) {
        const content = normalize(question.textContent);
        question.hidden = !words.every(word => content.includes(word));
        if (!question.hidden) found++;
      }
      group.hidden = !found;
      matches += found;
    }
    library.querySelector("[data-jumps]").hidden = words.length > 0;
    library.querySelector("[data-count]").textContent = !matches ? "No matches. Try a shorter phrase or contact us below." :
      matches + (matches === 1 ? " question" : " questions") + (words.length ? " found" : " in " + groups.length + " topics");
  };
  library.querySelector(".faq-search").hidden = false;
  field.addEventListener("input", searchQuestions);
  library.querySelector("[data-reset-search]").addEventListener("click", () => {
    field.value = "";
    searchQuestions();
    field.focus();
  });
  searchQuestions();
}
