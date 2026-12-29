import { getCheckoutLink, getBenefitsCheckoutLink } from "@shared/checkoutLinks";
import { createBenefitsCheckoutHandoff } from "../../lib/benefitsCheckoutHandoff";

/**
 * Run the owner-provided US scripts after their markup has mounted.
 * Only lifecycle/DOM integration adapters surround the package source below.
 * No styles, classic script injection, or global prototype changes are used.
 */
export function initializeRedesign(root) {
  if (!root || !root.ownerDocument || typeof root.querySelector !== "function") {
    throw new TypeError("initializeRedesign requires a mounted DOM root");
  }
  const __document = root.ownerDocument;
  const __window = __document.defaultView;
  if (!__window) throw new TypeError("The root must belong to a browser document");
  let __disposed = false;
  const __listeners = [];
  const __handlers = new Map();
  const __timeouts = new Set();
  const __intervals = new Set();
  const __observers = new Set();
  const __requests = new Set();
  const __requestSignals = [];
  const __objectURLs = new Set();
  const __dialogs = new Set();
  const __videoResets = [];
  const __targets = new WeakMap();
  const __nativeTimeout = __window.setTimeout.bind(__window);
  const __nativeClearTimeout = __window.clearTimeout.bind(__window);
  const __nativeInterval = __window.setInterval.bind(__window);
  const __nativeClearInterval = __window.clearInterval.bind(__window);
  const __nativeFetch = __window.fetch?.bind(__window);
  const __abortError = () => new __window.DOMException("Redesign root was disposed", "AbortError");
  const __capture = options => typeof options === "boolean" ? options : !!options?.capture;

  function __listen(target, type, callback, options) {
    target = __targets.get(target) || target;
    if (__disposed || !callback) return;
    const capture = __capture(options);
    if (__listeners.some(item => item.target === target && item.type === type &&
      item.callback === callback && item.capture === capture)) return;
    const wrapped = function (event) {
      if (__disposed) return;
      return typeof callback === "function"
        ? callback.call(this, event)
        : callback.handleEvent(event);
    };
    const legacy = typeof target.addEventListener !== "function";
    if (legacy) target.addListener(wrapped);
    else target.addEventListener(type, wrapped, options);
    __listeners.push({ target, type, callback, wrapped, capture, legacy });
  }

  function __unlisten(target, type, callback, options) {
    target = __targets.get(target) || target;
    const capture = __capture(options);
    for (let i = __listeners.length - 1; i >= 0; i--) {
      const item = __listeners[i];
      if (item.target !== target || item.type !== type || item.callback !== callback || item.capture !== capture) continue;
      if (item.legacy) target.removeListener(item.wrapped);
      else target.removeEventListener(type, item.wrapped, capture);
      __listeners.splice(i, 1);
    }
  }

  // Preserve property-handler replacement and return-value semantics.
  function __setHandler(target, property, callback) {
    if (__disposed) return callback;
    let handlers = __handlers.get(target);
    if (!handlers) __handlers.set(target, handlers = new Map());
    const previous = handlers.has(property) ? handlers.get(property).previous : target[property];
    const installed = typeof callback === "function" ? function (...args) {
      if (!__disposed) return callback.apply(this, args);
    } : callback;
    handlers.set(property, { previous, installed });
    target[property] = installed;
    return callback;
  }

  function setTimeout(callback, delay, ...args) {
    if (__disposed) return undefined;
    if (typeof callback !== "function") throw new TypeError("Runtime timers require a function");
    const id = __nativeTimeout(() => {
      __timeouts.delete(id);
      if (!__disposed) callback.apply(__window, args);
    }, delay);
    __timeouts.add(id);
    return id;
  }
  function clearTimeout(id) {
    __timeouts.delete(id);
    __intervals.delete(id);
    __nativeClearTimeout(id);
  }
  function setInterval(callback, delay, ...args) {
    if (__disposed) return undefined;
    if (typeof callback !== "function") throw new TypeError("Runtime timers require a function");
    const id = __nativeInterval(() => {
      if (!__disposed) callback.apply(__window, args);
    }, delay);
    __intervals.add(id);
    return id;
  }
  function clearInterval(id) {
    __intervals.delete(id);
    __timeouts.delete(id);
    __nativeClearInterval(id);
  }

  function __eventProxy(target, overrides = {}) {
    const proxy = new Proxy(target, {
      get(object, key) {
        if (Object.prototype.hasOwnProperty.call(overrides, key)) return overrides[key];
        if (key === "addEventListener") return (type, callback, options) => __listen(object, type, callback, options);
        if (key === "removeEventListener") return (type, callback, options) => __unlisten(object, type, callback, options);
        if (key === "addListener") return callback => __listen(object, "change", callback);
        if (key === "removeListener") return callback => __unlisten(object, "change", callback);
        const value = Reflect.get(object, key, object);
        return typeof value === "function" ? value.bind(object) : value;
      },
      set(object, key, value) { return Reflect.set(object, key, value, object); },
    });
    __targets.set(proxy, target);
    return proxy;
  }
  const matchMedia = query => __eventProxy(__window.matchMedia(query));

  // Body attributes may be on the React wrapper or on a retained markup body.
  // Never borrow the host application's document.body datasets.
  const __markupBody = root.matches?.("body") ? root : root.querySelector("body, [data-offer-expires]");
  const __dataset = new Proxy(root.dataset, {
    get(target, key) { return Reflect.get(target, key) ?? __markupBody?.dataset[key]; },
    set(target, key, value) { return Reflect.set(target, key, value); },
  });
  const __body = __eventProxy(root, { dataset: __dataset });
  const document = __eventProxy(__document, {
    body: __body,
    documentElement: root,
    querySelector: selector => root.querySelector(selector),
    querySelectorAll: selector => root.querySelectorAll(selector),
    getElementById: id => root.id === id ? root : Array.from(root.querySelectorAll("[id]")).find(node => node.id === id) || null,
    createElement: (...args) => {
      const element = __document.createElement(...args);
      if (element.tagName === "DIALOG") __dialogs.add(element);
      return element;
    },
  });

  function fetch(input, init = {}) {
    if (__disposed) return Promise.reject(__abortError());
    if (!__nativeFetch) return Promise.reject(new TypeError("Fetch is unavailable"));
    const controller = new __window.AbortController();
    __requests.add(controller);
    const signal = init.signal || input?.signal;
    if (signal) {
      const abort = () => controller.abort(signal.reason);
      if (signal.aborted) abort();
      else {
        signal.addEventListener("abort", abort, { once: true });
        __requestSignals.push({ signal, abort });
      }
    }
    // Retain controllers through response-body consumption until root cleanup.
    return __nativeFetch(input, { ...init, signal: controller.signal }).then(response => {
      if (__disposed) throw __abortError();
      return response;
    });
  }
  const URL = new Proxy(__window.URL, {
    get(target, key) {
      if (key === "createObjectURL") return blob => {
        if (__disposed) throw __abortError();
        const url = target.createObjectURL(blob);
        __objectURLs.add(url);
        return url;
      };
      if (key === "revokeObjectURL") return url => {
        __objectURLs.delete(url);
        target.revokeObjectURL(url);
      };
      const value = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  function __observerClass(NativeObserver) {
    if (!NativeObserver) return undefined;
    return class extends NativeObserver {
      constructor(callback) {
        super((...args) => { if (!__disposed) callback(...args); });
        __observers.add(this);
      }
    };
  }
  const MutationObserver = __observerClass(__window.MutationObserver);
  const IntersectionObserver = __observerClass(__window.IntersectionObserver);
  const ResizeObserver = __observerClass(__window.ResizeObserver);
  const window = __eventProxy(__window, {
    document, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, fetch,
    MutationObserver, IntersectionObserver, ResizeObserver, URL,
  });
  const navigator = __window.navigator;
  const location = __window.location;
  const Image = __window.Image;
  const Option = __window.Option;
  const HTMLDialogElement = __window.HTMLDialogElement;
  // The package's optional CommonJS export must not touch a host global.
  const module = undefined;

  // No permission adapter is installed: production remains fail-closed.
  const __benefitsHandoff = createBenefitsCheckoutHandoff(__window);
  // Native anchors own navigation; only the guarded Benefits reference may vary.
  function bindCheckout(link, destination) {
    if (!link) return;
    __benefitsHandoff.bind(link, destination || "https://subscription.dentasmart.ai/login");
    link.setAttribute("rel", "noreferrer");
    link.setAttribute("referrerpolicy", "no-referrer");
  }

  function __cleanup() {
    if (__disposed) return;
    __disposed = true;
    __benefitsHandoff.dispose();
    for (const reset of __videoResets) reset();
    __videoResets.length = 0;
    for (const item of __listeners) {
      if (item.legacy) item.target.removeListener(item.wrapped);
      else item.target.removeEventListener(item.type, item.wrapped, item.capture);
    }
    __listeners.length = 0;
    for (const [target, handlers] of __handlers) {
      for (const [property, { previous, installed }] of handlers) {
        if (target[property] === installed) target[property] = previous;
      }
    }
    __handlers.clear();
    for (const id of __timeouts) __nativeClearTimeout(id);
    for (const id of __intervals) __nativeClearInterval(id);
    __timeouts.clear();
    __intervals.clear();
    for (const observer of __observers) observer.disconnect();
    __observers.clear();
    for (const controller of __requests) controller.abort();
    __requests.clear();
    for (const { signal, abort } of __requestSignals) signal.removeEventListener("abort", abort);
    __requestSignals.length = 0;
    for (const url of __objectURLs) __window.URL.revokeObjectURL(url);
    __objectURLs.clear();
    for (const dialog of __dialogs) {
      if (dialog.open && typeof dialog.close === "function") dialog.close();
      dialog.remove();
    }
    __dialogs.clear();
  }

  try {
    // No YouTube request is made until the visitor explicitly plays the video.
    for (const video of root.querySelectorAll("[data-home-video]")) {
      const play = video.querySelector("[data-video-load]");
      const close = video.querySelector("[data-video-close]");
      const poster = video.querySelector("[data-video-poster]");
      const player = video.querySelector("[data-video-player]");
      if (!play || !close || !poster || !player) continue;
      const reset = () => {
        player.replaceChildren();
        player.hidden = true;
        poster.hidden = false;
        close.hidden = true;
      };
      __videoResets.push(reset);
      play.hidden = false;
      __listen(play, "click", () => {
        if (player.firstChild) return;
        const frame = __document.createElement("iframe");
        frame.title = "The Bill Keeps Care Waiting | DentaSmart Benefit Plan";
        frame.src = "https://www.youtube-nocookie.com/embed/r3hr3qm84gQ?playsinline=1";
        frame.allow = "encrypted-media; picture-in-picture; fullscreen";
        frame.allowFullscreen = true;
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        poster.hidden = true;
        player.hidden = false;
        player.append(frame);
        close.hidden = false;
        close.focus();
      });
      __listen(close, "click", () => {
        reset();
        play.focus();
      });
    }
// BEGIN PACKAGE SCRIPTS
// Owner package: production/us/assets/site.js
"use strict";

for (const link of document.querySelectorAll("[data-checkout-plan]")) {
  const syncCheckout = () => bindCheckout(link, getCheckoutLink(link.dataset.checkoutPlan));
  syncCheckout();
  __listen(link, "click", syncCheckout, true);
  __listen(window, "pageshow", syncCheckout);
  __listen(window, "popstate", syncCheckout);
}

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
  __listen(menuButton, "click", () => {
    const open = menuButton.getAttribute("aria-expanded") === "true";
    if (open) return closeMenu();
    menuButton.setAttribute("aria-expanded", String(!open));
    navigation.classList.toggle("is-open", !open);
  });
  __listen(mobile, "change", closeMenu);
  __listen(document, "click", (event) => {
    if (menuButton.contains(event.target)) return;
    if (resources && !resources.contains(event.target)) resources.open = false;
    if (!navigation.contains(event.target) || event.target.closest("a")) closeMenu();
  });
  __listen(document, "focusin", (event) => {
    if (resources && !resources.contains(event.target)) resources.open = false;
    if (!navigation.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
  });
  __listen(document, "keydown", (event) => {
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
__listen(window, "pageshow", refreshOffer);
__listen(document, "visibilitychange", refreshOffer);

for (const button of document.querySelectorAll("[data-copy-code]")) {
  let clearStatus;
  __listen(button, "click", async () => {
    const status = button.parentElement.querySelector("[data-copy-status]");
    const code = document.body.dataset.offerCode;
    clearTimeout(clearStatus);
    try {
      await navigator.clipboard.writeText(code);
      if (__disposed) return;
      status.textContent = "Copied!";
    } catch {
      if (__disposed) return;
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
    __listen(preview, "click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      picture.src = preview.href;
      picture.alt = preview.querySelector("img").alt;
      viewer.showModal();
    });
  }
  __listen(close, "click", () => viewer.close());
  __listen(viewer, "click", (event) => {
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
    bindCheckout(link, getBenefitsCheckoutLink(planCard, billing));
  }

  pricing.querySelector("[data-billing-note]").textContent = yearly
    ? "Pay once a year. Save two months."
      : pricing.dataset.monthlyNote;
}

const previousBilling = new URLSearchParams(location.search).get("billing");
for (const pricing of document.querySelectorAll("[data-pricing]")) {
  const billingPicker = pricing.querySelector("[data-billing-picker]");
  pricing.dataset.monthlyNote = pricing.querySelector("[data-billing-note]").textContent;
  billingPicker.hidden = false;
  if (previousBilling === "monthly" || previousBilling === "yearly") {
    billingPicker.querySelector('[name="billing"][value="' + previousBilling + '"]').checked = true;
  }
  const syncBilling = () => showBilling(pricing, billingPicker.querySelector(":checked").value);
  const syncHistoryBilling = () => {
    const billing = new URLSearchParams(location.search).get("billing");
    billingPicker.querySelector('[name="billing"][value="' +
      (billing === "yearly" ? "yearly" : "monthly") + '"]').checked = true;
    syncBilling();
  };
  syncBilling();
  __listen(window, "pageshow", syncHistoryBilling);
  __listen(window, "popstate", syncHistoryBilling);
  __listen(pricing, "click", (event) => {
    if (event.target.closest("[data-plan-link]")) syncBilling();
  }, true);
  __listen(billingPicker, "change", () => {
    const billing = billingPicker.querySelector(":checked").value;
    if (billing !== "monthly" && billing !== "yearly") return;
    const target = new URL(location.href);
    target.searchParams.set("billing", billing);
    window.history.pushState(null, "", target.pathname + target.search + target.hash);
    syncBilling();
  });
}

const joinSummary = document.querySelector("[data-join-summary]");

if (joinSummary) {
  const joinLink = document.querySelector("[data-join-checkout]");
  const special = document.querySelector("[data-join-special]");
  const prompt = document.querySelector("[data-choose-prompt]");
  const edit = joinSummary.querySelector(".join-heading a");
  const editHref = edit?.getAttribute("href");
  function syncJoinSelection() {
    const params = new URLSearchParams(location.search);
    const plans = JSON.parse(joinSummary.dataset.planOptions);
    const plan = plans.find((option) => option.key === params.get("plan"));
    const billing = params.get("billing");
    const destination = getBenefitsCheckoutLink(plan?.key, billing);
    bindCheckout(joinLink, destination);
    joinSummary.hidden = !destination;
    special.hidden = !destination;
    prompt.hidden = !!destination;
    if (edit) edit.setAttribute("href", editHref);

    if (plan && destination) {
      const yearly = billing === "yearly";
      const amount = yearly ? plan.yearly : plan.monthly;
      const unit = yearly ? " / year" : " / month";
      joinSummary.querySelector("[data-join-title]").textContent = plan.name;
      joinSummary.querySelector("[data-join-price]").textContent = money.format(amount) + unit;
      joinSummary.querySelector("[data-join-billing]").textContent = yearly
        ? "Regular price, paid once a year."
        : "Regular monthly price.";
      special.textContent = offerMoney.format(amount * offerMultiplier) + unit
        + " with the code";
      if (edit) {
        const target = new URL(edit.href);
        target.search = "";
        target.searchParams.set("plan", plan.key);
        target.searchParams.set("billing", billing);
        edit.href = target.pathname + target.search + target.hash;
      }
    }
  }
  syncJoinSelection();
  __listen(window, "pageshow", syncJoinSelection);
  __listen(window, "popstate", syncJoinSelection);
  if (joinLink) __listen(joinLink, "click", syncJoinSelection, true);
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
  for (const button of buttons) __listen(button, "click", () => display(button.dataset.showScreen));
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
  __listen(tool, "input", compareQuotes);
  __listen(tool, "change", compareQuotes);
  __listen(tool.querySelector(".reset-quotes"), "click", () => {
    insured.value = insured.defaultValue;
    member.value = member.defaultValue;
    membership.selectedIndex = 0;
    compareQuotes();
    insured.focus();
  });
  __listen(window, "pageshow", compareQuotes);
  compareQuotes();
}

// Keep the chosen billing cycle when a visitor goes back to edit it.
const previousPlan = new URLSearchParams(location.search).get("plan");
const editPlan = document.querySelector("[data-join-summary]:not([hidden]) .join-heading a");
if (editPlan && (previousPlan === "individual" || previousPlan === "family") &&
    (previousBilling === "monthly" || previousBilling === "yearly")) {
  const link = new URL(editPlan.href);
  link.search = "";
  link.searchParams.set("plan", previousPlan);
  link.searchParams.set("billing", previousBilling);
  editPlan.href = link.pathname + link.search + link.hash;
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
    __listen(button, "click", () => {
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
  __listen(field, "input", searchQuestions);
  __listen(library.querySelector("[data-reset-search]"), "click", () => {
    field.value = "";
    searchQuestions();
    field.focus();
  });
  searchQuestions();
}

// Owner package: production/us/assets/calculator.js
"use strict";
// Monetary inputs and outputs of the model are integer cents.
const DentalCosts = (() => {
  const types={PPO:"PPO",HMO:"HMO / DHMO",Discount:"Discount plan",EPO:"EPO",Indemnity:"Indemnity",Insurance:"Other insurance",cash:"Cash price"};
  function profile(adults,kids,age){
    const single=[21,27,30,40,50,60].indexOf(age)+2;
    const i=!kids?(adults===1?single:8+[21,30,40,50,60].indexOf(age)):
      (adults===2?13:25)+(kids-1)*4+[21,30,40,50].indexOf(age);
    return {adults,kids,age,i,single,size:adults+kids};
  }
  function rate(p,group,h){
    if(!p||group==="")return null;
    if(!Number.isInteger(h.age)||h.age<18||h.age>100)return null;
    const childAge=h.childAge===undefined?0:h.childAge;
    if(h.kids&&(!Number.isInteger(childAge)||childAge<0||childAge>14))return null;
    if(p.src==="direct")return p.annual?.[h.size>1?1:0]??(h.size===1?p.monthly:null)??null;
    if(p.src==="opm")return p.regions[group]?.[Math.min(2,h.size-1)]??null;
    const ages=p.src==="sbe"&&h.size>1?[21,27,30,40,50,60]:h.kids?[21,30,40,50]:h.adults>1?[21,30,40,50,60]:[21,27,30,40,50,60];
    if(!ages.includes(h.age))return null;
    const a=p.g[group]?.r;
    if(!a)return null;
    if(p.src==="sbe"&&h.size>1){
      if(!(a[h.single]>0)||h.kids&&!(a[0]>0))return null;
      return h.adults*a[h.single]+h.kids*(a[0]||0);
    }
    return a[h.i]>0?a[h.i]:null;
  }
  function terms(s){
    const v=(s||"").trim().toLowerCase();
    const pct=v.match(/^(\d+(?:\.\d+)?)%(?: coinsurance)?(?: after deductible)?$/);
    const amt=v.match(/^\$([\d,.]+)(?: copay)?(?: after deductible)?$/);
    const ded=v.includes("after deductible");
    if(v==="not covered"||v==="no")return {kind:"none",num:0,ded:false};
    if(/^no charge( after deductible)?$/.test(v))return {kind:"share",num:0,ded};
    if(pct)return {kind:"share",num:Number(pct[1]),ded};
    if(amt)return {kind:"flat",num:Number(amt[1].replaceAll(",","")),ded};
    return {kind:"quote",num:0,ded:false};
  }
  const net=(v,pct)=>Math.round(v*(100-pct)/100);
  function compute(a){
    const results=[], people=a.h.size;
    let lifetimeBalance=Array(people).fill(a.ded),familyBalance=a.familyDed;
    for(let y=1;y<=a.years;y++){
      const fixed=a.type==="cash"?0:net(a.premium*a.periods,a.paid)+(y===1?a.other:0);
      const dues=net(y===1&&a.offer?Math.round(a.dues*a.multiplier):a.dues,a.sponsor);
      let used=0,paid=0,normal=0,quote=0,eligible=0;
      const details=[];
      const balance=a.lifetime?lifetimeBalance:Array(people).fill(a.ded);
      if(!a.lifetime)familyBalance=a.familyDed;
      const limit=Array.from({length:people},(_,k)=>k>=a.h.adults?a.childCap:
        (y>1&&a.renew?a.renew[Math.min(1,y-2)]*100:a.cap));
      if(a.quotes){
        normal=a.quotes.current;quote=eligible=a.quotes.member;
      }else for(const r of [...a.items].sort((x,z)=>x.month-z.month)){
        if(y>1&&!r.repeat)continue;
        let bill=0,ins=0,applied=0;
        const k=r.person,child=k>=a.h.adults;
        const rule=a.rules[child?1:0][r.group];
        const waiting=(y-1)*12+r.month<=rule.wait;
        let why="";
        if(a.type==="cash")bill=r.full*r.qty;
        else if(r.override!=null){bill=r.override*r.qty;why="Quoted fee";}
        else if(a.type==="Discount"){bill=net(r.full*r.qty,a.saving);why="Estimated discount";}
        else if(waiting||rule.kind==="none"){bill=r.full*r.qty;why=waiting?"Waiting period":"Excluded";}
        else{
          const full=r.full*r.qty;
          applied=rule.ded?Math.min(balance[k],familyBalance,full):0;
          balance[k]-=applied;familyBalance-=applied;used+=applied;
          const base=full-applied;
          const percent=y>1&&a.ratesNext&&r.group>0?a.ratesNext[Math.min(y-2,1)][r.group-1]:rule.num;
          const patient=rule.kind==="flat"?Math.min(base,Math.round(rule.num*100)*r.qty):Math.round(base*percent/100);
          ins=Math.min(limit[k],base-patient);
          if(ins<base-patient)why="Annual limit";
          limit[k]-=ins;paid+=ins;bill=full-ins;
        }
        normal+=bill;
        const member=r.member*r.qty;quote+=member;
        if(r.group>0)eligible+=member;
        details.push({title:r.title,patient:r.patient,qty:r.qty,month:r.month,bill,member,why,applied,ins});
      }
      const ds=dues+quote,baseline=fixed+normal,combinedCost=Math.min(normal,quote);
      results.push({year:y,normal,quote,eligible,used,paid,fixed,dues,baseline,ds,combinedCost,
        both:fixed+dues+combinedCost,adjusted:ds-Math.round(eligible*a.weight/100),details});
    }
    return results;
  }
  return {profile,rate,terms,compute,types};
})();
if(typeof module!=="undefined" && module.exports) module.exports=DentalCosts;

if(typeof document!=="undefined") (()=>{
 const root=document.querySelector("[data-annual]");
 if(!root)return;
 const {profile,rate,terms,compute,types}=DentalCosts;
 const $=(k,el=root)=>el.querySelector("[data-"+k+"]");
 const all=(k,el=root)=>[...el.querySelectorAll("[data-"+k+"]")];
 const $v=k=>$(k).value, num=k=>Number($v(k)), set=(k,s)=>$(k).textContent=s;
 const moneyOf=v=>(v%100?offerMoney:money).format(v/100);
 const cents=n=>Math.round(Number(n)*100);
 const read=k=>cents($v(k)), cap=k=>$v(k)===""?Infinity:read(k);
 const write=(k,v)=>$(k).value=v??"";
 const txt=(s,el="p",cls="")=>{const x=document.createElement(el);x.textContent=s;x.className=cls;return x;};
 function clicker(label,fn){const b=txt(label,"button","text-link inline-control");b.type="button";__setHandler(b, "onclick", fn);return b;}
 function link(label,url){
   const a=txt(label,"a","text-link");a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;
 }
 function options(s,data,value){
   const f=document.createDocumentFragment();
   for(const [v,l] of data)f.append(new Option(l,v));
   s.replaceChildren(f);
   if(value!=null&&data.some(([v])=>String(v)===String(value)))s.value=String(value);
 }
 const families=["Preventive","Basic","Major","Orthodontics"];
 const agencies={fed:"HealthCare.gov",shop:"SHOP",sbe:"CMS state filing",opm:"OPM",direct:"Direct listing"};
 const urls={fed:"https://www.healthcare.gov/dental-plan-information/",shop:"https://www.healthcare.gov/shop-dental-plan-information/",sbe:"https://www.cms.gov/marketplace/resources/data/state-based-public-use-files"};
 const plans=JSON.parse(root.dataset.planOptions),fees=JSON.parse($("service-list").dataset.fees);
 const unavail=()=>["UT","VT","WA"].includes($v("state"));
 let printing=false;
 let step=1,maxStep=1,family=false,mode="items",catalog=[],local=[],cache=new Map(),pins=new Map(),available=[],selected=null;
 function selectedCheckoutState(){
   const params=new URLSearchParams(location.search),plan=params.get("plan"),billing=params.get("billing");
   return getBenefitsCheckoutLink(plan,billing)?{plan,billing}:null;
 }
 function rememberCheckoutSelection(){
   const plan=family?"family":"individual",billing=$v("payment");
   if(!getBenefitsCheckoutLink(plan,billing))return;
   const target=new URL(location.href);
   target.searchParams.set("plan",plan);target.searchParams.set("billing",billing);
   window.history.pushState(null,"",target.pathname+target.search+target.hash);
 }
 let serial=0,pending=false,fail=false,customRate=false,rulesEdited=false,report=[],invalid=null,metadata="",loadedPlan="";
 const preview=root.querySelector(".cost-preview");
 const compact=matchMedia("(max-width:960px)");
 function showSummary(){
   if(!printing&&compact.matches&&step===4)$("final").before(preview);
   else if(preview.parentElement!==root)root.append(preview);
 }
 __listen(compact, "change", showSummary);
 __listen(window, "beforeprint", ()=>{printing=true;showSummary();});
 __listen(window, "afterprint", ()=>{printing=false;showSummary();});
 const h=()=>{
   const household=profile(family?Number($v("family")[0]):1,family?Number($v("family")[1]):0,num("age"));
   const child=$("child-age");
   household.childAge=household.kids?(child&&child.value!==""?Number(child.value):null):null;
   return household;
 };
 const people=()=>Array.from({length:h().size},(_,i)=>i<h().adults?"Adult "+(i+1):"Child "+(i+1-h().adults));
 const labelH=()=>family?$("family").selectedOptions[0].text:"Individual";
 const exampleIDs={PPO:"15833FL0130005",HMO:"97725FL0030006",EPO:"59667FL0010003",Indemnity:"74819AK0020007",Discount:"direct2",Insurance:"fedvip3"};
 function jump(to,scroll=true){
   step=Number(to);maxStep=Math.max(maxStep,step);
   set("progress","Step "+step+" of 4");
   root.querySelector(".progress-line i").style.width=25*step+"%";
   all("step").forEach((s,i)=>{
     const active=i+1===step,done=i+1<maxStep;
     $("open",s).setAttribute("aria-expanded",active);
     s.querySelector(".step-body").hidden=!active;
     s.querySelector(".edit-step").textContent=active?"":done?"Edit":"View";
     s.classList.toggle("done",done);
     $("error",s).hidden=true;
   });
   root.dataset.stage=step;showSummary();
   $("overview").hidden=step===4||!!invalid;
   if(scroll){
     const tab=all("open")[step-1];tab.focus({preventScroll:true});
     all("step")[step-1].scrollIntoView({block:"start"});
   }
 }
 function toIssue(){
   if(!invalid)return;
   const {i,msg,input}=invalid;
   jump(i);
   const s=all("step")[i-1];
   const error=$("error",s);error.hidden=false;error.textContent=msg;
   if(input){
     for(let p=input.parentElement;p&&p!==s;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;
     input.focus({preventScroll:true});input.scrollIntoView({block:"center"});input.reportValidity();
   }
 }
 all("open").forEach(b=>__setHandler(b, "onclick", ()=>jump(b.dataset.open)));
 all("next").forEach(b=>__setHandler(b, "onclick", ()=>invalid&&invalid.i<=step?toIssue():jump(b.dataset.next)));
 all("back").forEach(b=>__setHandler(b, "onclick", ()=>jump(step-1)));
 __setHandler($("fix"), "onclick", toIssue);
 __setHandler($("quick-review"), "onclick", ()=>invalid?toIssue():jump(4));
 __setHandler($("overview"), "onclick", ()=>invalid?toIssue():jump(4));
 function path(){
   const hash=location.hash.slice(1);
   const n={household:1,"cost-calculator":1,"plan-finder":2,contributions:2,"treatment-costs":3,"ai-scenario":4,"review-estimate":4}[hash];
   if(!n)return;
   jump(n,false);
   if(hash==="contributions")$("extras").open=true;
   if(hash==="plan-finder")$("policy").open=true;
   (document.getElementById(hash)?.closest("[hidden]")?all("step")[n-1]:document.getElementById(hash))?.scrollIntoView();
 }
 __listen(window, "hashchange", path);
 function demographics(){
   $("house-label").hidden=!family;
   all("person").forEach((b,i)=>b.setAttribute("aria-pressed",i===Number(family)));
   const ages=Array.from({length:83},(_,i)=>i+18);
   const age=num("age");
   options($("age"),ages.map(i=>[i,i+" years"]),ages.includes(age)?age:40);
   set("demographic",family?"Examples use the same age for adults"+(h().kids?" and ages 0–14 for children. Children ages 15–18 require your household quote.":".")+" Use your own quote for other ages.":"Choose an adult age or enter your exact premium in step 2. Published examples cover only the listed sample ages.");
   const plan=plans[family?1:0];
   $("payment").options[0].textContent="Yearly · $"+plan.yearly;
   $("payment").options[1].textContent="Monthly · $"+plan.monthly;
 }
 function groupList(p){
   if(!p)return [];
   if(p.src==="opm")return p.regions.map((r,i)=>({a:"Area "+(i+1)}));
   return p.g||[];
 }
 function nameArea(p,i){
   if(!p)return "";
   const g=groupList(p)[i];
   if(p.src==="direct")return p.i;
   if(p.src==="opm")return "FEDVIP · "+(g?.a||"select area")+" · "+p.y;
   return [p.st,$v("county")||g?.c?.[0],g?.a,p.y].filter(Boolean).join(" · ");
 }
 function priceRange(p){
   if(!p)return [];
   if(p.src==="direct")return [rate(p,0,h())].filter(Number.isFinite);
   return [...new Set(groupList(p).map((g,i)=>rate(p,i,h())).filter(Number.isFinite))].sort((a,b)=>a-b);
 }
 function priceTag(p){
   const rates=priceRange(p);
   return !rates.length?"Quote needed":(moneyOf(rates[0])+(rates.length>1?"–"+moneyOf(rates.at(-1)):"")+(p.annual?"/yr":"/mo"));
 }
 function baseRules(p,i){
   const g=p?.g?.[i]||p?.g?.[0];
   return {d:p?.terms||g?.d||[],b:p?.benefits||g?.b||[]};
 }
 function drawPolicy(p,area,el){
   el.replaceChildren();
   const {b,d}=baseRules(p,area);
   const links=txt("","div","doc-links");
   if(p.src==="direct"||p.src==="opm")links.append(link(p.src==="opm"?"Policy and rate table":"Check plan details",p.url));
   else {
     if(p.doc)links.append(link("Plan brochure",p.doc));
     if(p.summary&&p.doc!==p.summary)links.append(link("Benefit summary",p.summary));
     if(p.provider)links.append(link("Provider directory",p.provider));
     links.append(link(agencies[p.src],urls[p.src]));
   }
   el.append(links);
   if(p.phone)el.append(txt("Plan support · "+p.phone));
   if(p.t==="Discount"){
     if(p.annual)el.append(txt("Individual "+moneyOf(p.annual[0])+"/year · Family "+moneyOf(p.annual[1])+"/year · Processing "+moneyOf(p.fee)));
     if(p.samples)for(const [k,v] of Object.entries(p.samples))el.append(txt(fees[k][0]+" · "+moneyOf(v)));
     return;
   }
   if(!b.length)return;
   const table=txt("","table","terms-table");
   const line=(items,heading=false)=>{
      const tr=table.insertRow();
      items.forEach((item,i)=>tr.append(txt(item||"Check policy",heading||!i?"th":"td")));
   };
   line(["Your share","Adult","Child"],true);
   families.forEach((v,i)=>line([v,b[i],b[i+4]]));
   el.append(table);
   if(p.src==="sbe")el.append(txt("Yes means covered. Enter the member cost from the policy before comparing services."));
   el.append(txt("Deductible · "+(d[0]||"Check policy")+" per person"+(d[1]?" · Family "+d[1]:"")));
   if(p.oop?.[0]&&p.oop[0]!=="Not Applicable")el.append(txt("Filed out-of-pocket limit · "+p.oop[0]+". Check age restrictions. This is separate from the insurer’s annual payment limit."));
   if(p.src==="opm")el.append(txt("Check the rating area and eligibility in the official brochure. The two-person price uses Self Plus One."));
 }
 function drawPins(){
   const holder=$("pins");holder.replaceChildren();holder.hidden=!pins.size;
   const pinned=pins.has(selected?.key);
   $("pin").disabled=!selected||(!pinned&&pins.size===3);
   set("pin",pinned?"Remove from comparison":"Save to comparison");
   set("count",pins.size+" of 3 saved");
   if(!pins.size)return;
   holder.append(txt("Saved plans","h3"));
   for(const [id,{p,area}] of pins){
     const panel=txt("","details","w-detail");
     const cost=rate(p,area,h());
     panel.append(txt(p.n+" · "+(cost==null?priceTag(p):moneyOf(cost)+(p.annual?"/yr":"/mo")),"summary"));
     panel.append(txt(nameArea(p,area)));
     const body=txt("","div","policy-docs");drawPolicy(p,area,body);panel.append(body);
     const btns=txt("","div","w-inline");
     btns.append(clicker("Use this plan",()=>{
       write("type",p.t);write("entry","public");write("query","");write("market","");
       populate(id,area);jump(2);
     }),clicker("Remove",()=>{pins.delete(id);drawPins();}));
     panel.append(btns);holder.append(panel);
   }
 }
 __setHandler($("pin"), "onclick", ()=>{
   if(!selected)return;
   if(pins.has(selected.key))pins.delete(selected.key);
   else if(pins.size<3)pins.set(selected.key,{p:selected,area:$v("area")});
   drawPins();
 });
 function fetchIndex(file){
   if(!cache.has(file))cache.set(file,fetch(root.dataset.index+file+".json").then(res=>{
     if(!res.ok)throw Error("Missing rate file");return res.json();
   }).catch(e=>{cache.delete(file);throw e;}));
   return cache.get(file);
 }
 function geography(){
   const counties=new Set();
   for(const p of local.filter(p=>p.y===num("year"))){
     if(p.src==="sbe")p.counties.forEach(n=>counties.add(n));
     else p.g.forEach(g=>g.c.forEach(n=>counties.add(n)));
   }
   $("county-field").hidden=!counties.size;
   options($("county"),[["","All available areas"],...[...counties].sort().map(n=>[n,n])]);
 }
 async function load(initial=false){
   const id=++serial;pending=true;fail=false;
   const st=$v("state");local=[];geography();pins.clear();selected=null;
   $("choice").disabled=true;set("region-note","Finding plans…");write("premium","");update();
   try{
     const values=await Promise.all([fetchIndex("catalog"),st&&st!=="IL"?fetchIndex(st):Promise.resolve([])]);
     if(__disposed||id!==serial)return;
     [catalog,local]=values;
   }catch(e){
     if(__disposed||id!==serial)return;
     fail=true;catalog=[];local=[];write("entry","mine");
   }
   pending=false;geography();populate();
   if(initial)path();
 }
 function pool(){
   const st=$v("state"),county=$v("county"),market=$v("market"),type=$v("type");
   const q=$v("query").toLowerCase().trim().split(/\s+/);
   const byId=new Map(local.filter(p=>p.y===num("year")).map(p=>[p.id,p]));
   const rows=[];
   for(let p of catalog){
     if(p.t!==type||p.child||p.y&&p.y!==num("year"))continue;
     if(st&&p.st&&p.st!==st)continue;
     const section=({direct:"direct",opm:"opm",shop:"shop"})[p.src]||(p.shop?"shop":"individual");
     if(market&&section!==market)continue;
     if(!q.every(t=>[p.n,p.i,p.id,p.st].join(" ").toLowerCase().includes(t)))continue;
     if(st&&p.id){
       const x=byId.get(p.id);if(!x)continue;
       if(p.src==="sbe"&&county&&!x.statewide&&!x.counties.includes(county))continue;
       const g=x.g.filter(a=>!county||p.src==="sbe"||a.c.includes(county));
       if(!g.length&&p.src!=="sbe")continue;
       p={...p,g,partial:x.partial?.includes(county)};
     }
     rows.push(p);
   }
   return rows;
 }
 function populate(prefer,area){
   if(pending)return;
   const type=$v("type"),st=$v("state"),cash=type==="cash",manual=$v("entry")==="mine";
   const show=!manual&&!cash;
   $("plan-source").hidden=cash;$("published").hidden=!show;$("costs").hidden=cash;
   $("rules").hidden=type==="Discount";$("savings").hidden=type!=="Discount";
   const noFiles=st&&!local.some(p=>p.y===num("year"));
   set("region-note",(unavail()?"The Dental Benefits Plan is unavailable here. You can still research other plans. ":"")+
     (fail?"Rate files could not load. Use your own quote or reload to try again.":!st?"Choose a state for local listings, or start with a published example.":noFiles?"No exchange file for this state and year. Try another year, a direct plan or a quote.":"Check your ZIP code with the carrier. Some plans cover only part of a county."));
   available=show?pool():[];
   const fav=exampleIDs[type],rank=p=>p.id===fav||p.key===fav?0:p.src==="fed"||p.annual||p.src==="opm"?1:p.src==="sbe"?2:3;
   available.sort((a,b)=>rank(a)-rank(b)||a.n.localeCompare(b.n)||a.key.localeCompare(b.key));
   const choices=available.map(p=>[p.key,p.n+" · "+(p.st?p.st+" · ":"")+priceTag(p)+(p.id?" · "+p.id:"")]);
   options($("choice"),choices.length?choices:[["","No plans found"]],prefer);
   $("choice").disabled=!choices.length;
   set("plan-count",choices.length+" matching plan"+(choices.length===1?"":"s"));
   set("no-match",!choices.length?"Try another plan type or market, clear your search, or choose My own quote.":"");
   choose(prefer===$v("choice")?area:undefined);
 }
 function choose(area){
   selected=available.find(p=>p.key===$v("choice"))||null;
   const list=groupList(selected),rates=priceRange(selected);
   const needs=selected?.src==="opm"||!!$v("state")&&list.length>1;
   const required=needs&&rates.length>1;
   const optionsList=needs?list.map((row,i)=>{
     const cost=rate(selected,i,h());
     return [i,row.a+" · "+(cost==null?"Quote needed":moneyOf(cost)+"/mo")+(row.c?.length?" · "+row.c.slice(0,2).join(", "):"")];
   }):[[0,"Example area"]];
   if(required)optionsList.unshift(["","Select your area or enter a quote"]);
   options($("area"),optionsList,area);
   $("area-field").hidden=!needs;
   usePlan();
 }
 function usePlan(){
   const p=selected,i=num("area"),type=$v("type"),disc=type==="Discount";
   const amt=p&&$v("area")!==""?rate(p,i,h()):null;
   $("description").replaceChildren();$("docs").replaceChildren();$("policy").hidden=!p;
   const source=p?[p.n,nameArea(p,$v("area")),p.id].filter(Boolean).join(" · "):"";
   metadata=source;
   if(p){
     $("description").append(txt(source,"p","selected-plan"));
     if(p.note)$("description").append(txt(p.note,"p","hint"));
     if(p.partial)$("description").append(txt("Only part of this county is served.","p","hint"));
     if(p.src==="direct"&&num("year")===2027)$("description").append(txt("Current direct listing. Confirm the 2027 renewal price.","p","hint"));
     drawPolicy(p,i,$("docs"));
   }
   const basis=[p?.key||"manual",type,$v("year"),$v("state"),$v("county"),$v("area"),h().i,h().age,h().childAge].join(":");
   if(loadedPlan!==basis){
     write("quote","");loadedPlan=basis;
     write("paid",0);write("otherfee",p?.fee?p.fee/100:0);write("saving","");
     write("cycle",p?.annual?1:12);write("premium",amt!=null?(amt/100).toFixed(2):"");
     customRate=false;rulesEdited=false;makeRules(p,i);
     all("service").forEach(row=>setQuote(row,true));
   }
   root.querySelector('[data-field="premium"]').textContent=disc?"Membership fee ($)":"Premium ($)";
   root.querySelector('[data-field="quote"]').textContent=type==="cash"?"Cash price ($)":disc?"Other member cost ($)":"Your cost after insurance ($)";
   $("extras").open=!!p?.fee;
   drawPins();update();
 }
 function makeRules(p,i){
   const {d,b}=baseRules(p,i);
   const parse=v=>/^\$[\d,.]+$/.test(v)?Number(v.slice(1).replaceAll(",","")):null;
   write("ded",((family?parse(d[2]):null)??parse(d[0]))??0);
   write("familyded",family?parse(d[1]):"");
   write("max",Number.isFinite(p?.cap)?p.cap:"");write("childmax","");
   $("lifetime").checked=!!p?.lifetime;
   $("familyded").closest("label").hidden=!family;$("childmax").closest("label").hidden=!h().kids;
   const wrap=$("benefit-edit");wrap.replaceChildren();
   for(let j=0;j<=(h().kids?1:0);j++){
     wrap.append(txt((j?"Children’s":"Adults’")+" share of each service","h3"));
     for(let c=0;c<3;c++){
       const el=txt("","div","rule-line");el.dataset.rule="";
       const item=terms(b[c+4*j]);
       el.innerHTML='<strong>'+families[c]+'</strong><div class="rule-fields"><label>Member pays<select data-kind><option value="share">Percent</option><option value="flat">Copay ($)</option><option value="none">Full price</option><option value="quote">Use quote</option></select></label><label><span data-unit>Share</span><input type="number" data-share min="0" step=".01" inputmode="decimal" required></label><label>Wait (mo.)<input type="number" data-delay min="0" max="60" step="1" required></label></div><label class="w-check"><input type="checkbox" data-apply>Apply deductible</label>';
       $("kind",el).value=item.kind;$("share",el).value=item.num;$("apply",el).checked=item.ded;
       $("delay",el).value=j?0:p?.delay?.[c]??0;wrap.append(el);
     }
   }
 }
 function rules(){
   const rules=[[],[]];
   all("rule").forEach((e,i)=>{
     const kind=$("kind",e).value,flat=kind==="flat",skip=["none","quote"].includes(kind);
     $("apply",e).closest("label").hidden=skip;
     $("share",e).closest("label").hidden=skip;$("share",e).max=flat?999999:100;
     $("unit",e).textContent=flat?"Fee ($)":"Share (%)";
     rules[Math.floor(i/3)].push({kind,num:+$("share",e).value,wait:+$("delay",e).value,ded:$("apply",e).checked});
   });
   return rules;
 }
 function setQuote(row,clear=false){
   const s=$("override",row),p=selected;
   if(clear){s.value="";row.dataset.feeSource="";}
   const amt=p?.samples?.[$("procedure",row).value];
   if(p?.t==="Discount"&&amt!=null&&clear){s.value=amt/100;row.dataset.feeSource="sample";}
 }
 function addService(idx=0,person=0){
   const box=$("service-list"),row=txt("","details","svc");row.dataset.service="";
   row.innerHTML='<summary><span data-title></span><span data-edit-label>Edit</span></summary><div class="svc-body">'+
    '<label>Procedure<select data-procedure></select></label><div class="w-fields pair">'+
    '<label>Patient<select data-patient></select></label><label>Category<select data-group><option value="0">Preventive</option><option value="1">Basic</option><option value="2">Major</option></select></label>'+
    '<label>Quantity<input type="number" data-qty min="1" max="99" step="1" value="1" required></label>'+
    '<label>Month of care<select data-month></select></label>'+
    '<label>Office fee ($)<input type="number" data-full min="0" max="999999" step=".01" required></label>'+
    '<label>DentaSmart fee ($)<input type="number" data-mfee min="0" max="999999" step=".01" required></label></div>'+
    '<label class="w-full"><span data-fee-title></span><input type="number" data-override min="0" max="999999" step=".01" placeholder="Use plan terms"></label>'+
    '<p class="hint" data-fee-info></p><label class="w-check"><input data-repeat type="checkbox">Repeat each year</label></div>';
   options($("patient",row),people().map((name,i)=>[i,name]),person);
   options($("month",row),Array.from({length:12},(_,i)=>[i+1,"Month "+(i+1)]));
   options($("procedure",row),[...fees,[ "Other procedure" ]].map(([title],i)=>[i,title]),idx);
   const fill=()=>{
     const i=+$("procedure",row).value;
     const [,f,m]=fees[i]||["","",""];
     $("full",row).value=f;$("mfee",row).value=m;
     $("group",row).value=[0,0,0,0,0,1,2,2,2,1,1][i];
     $("repeat",row).checked=i<5;setQuote(row,true);
   };
   __setHandler($("procedure",row), "onchange", ()=>{fill();update();});
   __setHandler($("override",row), "oninput", ()=>{row.dataset.feeSource="";});
   row.querySelector(".svc-body").append(clicker("Remove procedure",()=>{
     row.remove();write("needs",all("service").length?"custom":"none");update();
   }));
   box.append(row);fill();return row;
 }
 function preset(){
   const need=$v("needs");
   if(need==="custom")return;
   $("service-list").replaceChildren();
   if(need!=="none"){
     people().forEach((name,k)=>{addService(0,k);addService(k<h().adults?3:4,k);});
     if(need==="filling")addService(5);
     if(need==="crown"||need==="root"){if(need==="root")addService(7);addService(6);}
   }
 }
 function items(rules){
   const type=$v("type"),disc=type==="Discount",cash=type==="cash";
   return all("service").map(row=>{
     const field=k=>$(k,row), val=k=>Number(field(k).value);
     const i=val("procedure"),group=val("group"),person=val("patient"),qty=val("qty"),title=field("procedure").selectedOptions[0].text;
     const patient=field("patient").selectedOptions[0].text;
     const rule=rules[person>=h().adults?1:0][group];
     const manual=field("override"),missing=!cash&&(disc?$v("saving")==="":rule.kind==="quote");
     manual.closest("label").hidden=cash;
     manual.required=missing;
     manual.placeholder=missing?"Required":disc?"Use discount":"Use plan terms";
     field("fee-title").textContent=(disc?"Other plan member fee":type==="HMO"?"Quoted copay":"Your final cost")+" per item ($)"+(missing?"":" · optional");
     field("title").textContent=(family?patient+" · ":"")+(qty>1?qty+" × ":"")+title;
     const problem=missing&&manual.value==="";
     field("edit-label").textContent=problem?"Add fee":"Edit";
     row.classList.toggle("needs-fee",problem);
     const override=!cash&&manual.value!==""?cents(manual.value):null;
     field("fee-info").textContent=cash?"Use the office’s cash fee.":problem?"Enter the fee for this procedure, or use annual quotes.":row.dataset.feeSource==="sample"?"Published example. Confirm the fee at your office.":override!=null?"This final fee replaces the policy calculation for this service. It does not use up your deductible or maximum.":"Use fees for one procedure. Quantity applies to each price.";
     return {title,patient,person,group,month:val("month"),full:cents(val("full")),member:cents(val("mfee")),qty,override,repeat:field("repeat").checked};
   });
 }
 function policyText(type,p,r){
   if(type==="cash")return "No premium. Compare the office cash price with DentaSmart membership and care.";
   if(type==="Discount")return "Discount memberships charge dues. Use the other plan’s fee schedule for the same procedures.";
   const a=r[0].map(x=>({flat:moneyOf(cents(x.num)),share:x.num+"%",quote:"quote needed",none:"full price"})[x.kind]);
   const max=$v("max")!==""?moneyOf(read("max")):p?.cap==="Unlimited"?"unlimited":"no limit modeled";
   const w=r[0].map(x=>x.wait);
   const unknown=!rulesEdited&&(!p?.delay||p.delay.includes(null));
   const ded=!rulesEdited&&!/^\$[\d,.]+$/.test(baseRules(p,num("area")).d[0]||"")?"$0 assumed":moneyOf(read("ded"));
   return "Adult share · Preventive "+a[0]+", basic "+a[1]+", major "+a[2]+". Deductible "+ded+" · Annual maximum "+max+". Waits "+w.join(" / ")+" months. "+(unknown?"Unlisted waits use zero. ":"")+(family?"Review each person’s terms.":"");
 }
 function validate(){
   if(pending)return {i:1,msg:"Loading plan rates…"};
   if($v("type")!=="cash"&&$v("entry")==="public"&&!selected)return {i:2,msg:"Choose a matching plan or enter your own quote.",input:$("type")};
   for(const s of all("step")){
     for(const input of s.querySelectorAll('input[type=number]')){
       if(input.parentElement.closest('[hidden]:not(.step-body)')||input.validity.valid)continue;
       let name=input.closest("label").textContent.trim();
       let msg="Check "+name+" in step "+s.dataset.step+".";
       if(input===$("premium")&&!input.value)msg=$v("area")===""&&selected?"Choose a rating area or enter your household quote.":$v("entry")==="mine"||customRate?"Enter the price from your quote.":"Enter your household price. The plan has no matching published rate.";
       if(input.hasAttribute("data-override")&&!input.value)msg="A procedure needs your fee. Add it in step 3 or use annual quotes.";
       return {i:+s.dataset.step,msg,input};
     }
   }
   return null;
 }
 function update(){
   const hh=h(),plan=plans[family?1:0],type=$v("type"),cash=type==="cash",disc=type==="Discount";
   const premium=read("premium"),p=selected,form=$("payment").value,annual=form==="yearly"?plan.yearly:12*plan.monthly;
   const years=num("horizon"),promo=$("promo").checked&&Date.now()<offerExpires.getTime();
   const r=rules(),list=items(r),by=mode==="items";
   const own=$v("entry")==="mine";
   $("quotes").hidden=by;$("items").hidden=!by;
   all("mode").forEach(b=>b.setAttribute("aria-pressed",b.dataset.mode===mode));
   const rateKind=customRate||own?"Your quote":p?.src==="sbe"&&family?"Estimated household rate":p?.src==="direct"?"Direct price example":"Published example";
   const label=cash?"Cash price":p?.n||types[type];
   const sub=all("subtitle");
   sub[0].textContent=labelH()+" · Age "+hh.age+" · "+[$v("county"),$v("state")||"U.S. examples",$v("year")].filter(Boolean).join(", ");
   sub[1].textContent=cash?"No insurance":(p?.n||types[type])+" · "+($v("premium")?moneyOf(premium*num("cycle"))+"/yr"+(num("paid")?" before contributions":""):"Add price");
   sub[2].textContent=by?list.reduce((n,i)=>n+i.qty,0)+" procedures · "+$("needs").selectedOptions[0].text:"Annual care quotes";
   sub[3].textContent="DentaSmart "+plan.name+" · "+years+(years>1?" years":" year");
   set("weight",num("ai")+"%");
   set("care-note",$v("needs")==="none"?"Compare premiums and dues alone.":$v("needs")==="custom"?"Choose the services you expect. Use the same care on both sides.":"One exam and cleaning per person each year. Additional treatment is for the first adult in year one.");
   const hint=p?.src==="sbe"&&family?"Sum of example age rates in one area. ":p?.src==="opm"?"Match your rating area and household. ":"";
   set("rate-note",$v("premium")===""?"Use your household quote when there is no exact rate.":rateKind+" · "+moneyOf(premium*num("cycle"))+" per year before employer contributions. "+hint+(num("otherfee")?moneyOf(read("otherfee"))+" fee in year one.":""));
   set("rule-summary",policyText(type,p,r));
   set("ds-bill",plan.name+" · "+moneyOf(annual*100)+" per year before any offer or employer contribution.");
   invalid=validate();
   $("bars").hidden=!!invalid;$("simulation").hidden=!!invalid||unavail();$("buy").hidden=!!invalid||unavail();
   $("fix").hidden=!invalid||pending;$("overview").hidden=step===4||!!invalid;
   $("final").replaceChildren();$("math").replaceChildren();report=[];
   set("method","");set("outcome","");set("status",pending?"Finding published prices…":(cash?"Cash comparison":rateKind)+" · "+label+(p?" · "+nameArea(p,$v("area")):""));
   root.querySelector(".printed-terms").textContent="";
   all("error").forEach(n=>n.hidden=true);
   if(invalid){
     set("outcome",invalid.msg);set("fix","Go to step "+invalid.i);set("modeled","");
     $("final").append(clicker(invalid.msg,toIssue));return;
   }
   const a={type,h:hh,years,premium,periods:num("cycle"),paid:num("paid"),other:read("otherfee"),dues:annual*100,offer:promo,
     multiplier:offerMultiplier,sponsor:num("sponsor"),weight:num("ai"),rules:r,items:list,saving:num("saving"),
     ded:read("ded"),familyDed:family?cap("familyded"):Infinity,cap:cap("max"),childCap:cap("childmax"),
     lifetime:$("lifetime").checked,renew:rulesEdited?null:p?.renew,ratesNext:rulesEdited?null:p?.ratesNext,
     quotes:by?null:{current:read("quote"),member:read("member")}};
   const result=compute(a);
   const sum=k=>result.reduce((v,row)=>v+row[k],0),ds=sum("ds"),baseline=sum("baseline"),both=sum("both");
   const max=Math.max(1,baseline,unavail()?0:ds,cash||unavail()?0:both);
   const primary=type==="Insurance"&&p?.src==="opm"?"FEDVIP":types[type];
   const feesWord=disc?"dues":"premiums";
   const fixed=moneyOf(sum("fixed"))+" "+feesWord+(a.other?" & fees":"")+" + ";
   const dues=moneyOf(sum("dues"))+" membership + ";
   function draw(k,name,total,expression,hide=false){
     const e=root.querySelector('[data-row="'+k+'"]');e.hidden=hide;
     e.querySelector("span").textContent=name;e.querySelector("strong").textContent=moneyOf(total);
     e.querySelector("i").style.width=100*total/max+"%";
     e.querySelector("small").textContent=expression;
   }
   draw("current",primary,baseline,(cash?"":fixed)+moneyOf(sum("normal"))+" care");
   draw("ds","DentaSmart only",ds,dues+moneyOf(sum("quote"))+" care",unavail());
   draw("both","Keep both",both,fixed+dues+moneyOf(sum("combinedCost"))+" care",cash||unavail());
   const message=unavail()?"DentaSmart’s Dental Benefits Plan is unavailable in this state.":baseline===ds?"Both standalone options cost the same.":(ds<baseline?"DentaSmart":primary)+" costs "+moneyOf(Math.abs(baseline-ds))+" less over "+years+(years===1?" year.":" years.");
   set("outcome",message);
   set("method",(by?"Uses sample fees unless edited. ":"Uses your annual quotes. ")+(unavail()?"":cash?"Includes membership dues.":"Keeping both uses the lower separate care quote each year.")+(promo?" First-year offer applied.":""));
   const next=$("continue");bindCheckout(next,getBenefitsCheckoutLink(plan.key,form));next.textContent="Review "+plan.name+" plan";
   if(unavail())return;
   $("final").append(txt("Cost breakdown","h3"));
   if(!cash&&!unavail())$("final").append(txt(both===baseline?"Keeping both leaves your total unchanged.":"Keeping both costs "+moneyOf(Math.abs(both-baseline))+(both<baseline?" less":" more")+" than your current plan.","p","hint"));
   if(by&&!cash&&!disc&&!unavail())$("final").append(txt("Modeled deductible used "+moneyOf(sum("used"))+" · Plan pays "+moneyOf(sum("paid"))+". Final quotes bypass these rules.","p","hint"));
   set("modeled","At "+a.weight+"%, the DentaSmart total would be "+moneyOf(sum("adjusted"))+". This assumes "+moneyOf(ds-sum("adjusted"))+" in "+(by?"basic and major":"quoted")+" care could be avoided.");
   report=[["Plan","Source or area","Household","Year","Current premiums and fees","Current care","Current total","DentaSmart dues","DentaSmart care","DentaSmart total","Keep both total","Hypothetical AI %","Scenario total"]];
   const printed=[sub[0].textContent,metadata||primary,cash?"No premiums":$("rate-note").textContent,by?$("rule-summary").textContent:"Annual care quotes"];
   for(const v of result){
     const y=txt("Year "+v.year+" · "+moneyOf(v.baseline)+" vs. "+moneyOf(v.ds),"h3");
     $("math").append(y);
     const explain=moneyOf(v.fixed)+" fixed + "+moneyOf(v.normal)+" care. DentaSmart "+moneyOf(v.dues)+" dues + "+moneyOf(v.quote)+" care."+(cash?"":" Both "+moneyOf(v.both)+".");
     $("math").append(txt(explain));printed.push(y.textContent+" / "+explain);
     for(const d of v.details){
       const item=d.patient+" · Month "+d.month+" · "+d.qty+" × "+d.title+" · "+moneyOf(d.bill)+" vs. "+moneyOf(d.member)+(d.why?" · "+d.why:"");
       $("math").append(txt(item,"p","detail-line"));printed.push(item);
     }
     report.push([label,metadata||rateKind,sub[0].textContent,v.year,...[v.fixed,v.normal,v.baseline,v.dues,v.quote,v.ds,cash?null:v.both].map(n=>n==null?"":(n/100).toFixed(2)),a.weight,(v.adjusted/100).toFixed(2)]);
   }
   root.querySelector(".printed-terms").textContent=printed.join("\n")+"\nHypothetical only. "+$("modeled").textContent;
 }
 function clearCareQuotes(){write("quote","");write("member","");}
 function refreshHome(changed){
   const preferred=selected?.key,area=$v("area");
   clearCareQuotes();
   demographics();pins.clear();
   if(changed){
     if($v("needs")==="custom"){
       for(const row of all("service")){
         const who=$("patient",row),person=who.selectedOptions[0].text;
         if(!people().includes(person)){row.remove();continue;}
         options(who,people().map((name,k)=>[k,name]),people().indexOf(person));
       }
       if(!all("service").length)write("needs","none");
     }else preset();
   }
   populate(preferred,area);
 }
 all("person").forEach((b,i)=>__setHandler(b, "onclick", ()=>{
   if(family===!!i)return;
   family=!!i;refreshHome(true);
   rememberCheckoutSelection();
 }));
 __setHandler($("family"), "onchange", ()=>refreshHome(true));
 __setHandler($("age"), "onchange", ()=>refreshHome(false));
 function resetFilter(){write("query","");write("market","");}
 __setHandler($("state"), "onchange", ()=>{clearCareQuotes();resetFilter();load();});
 __setHandler($("county"), "onchange", ()=>{clearCareQuotes();pins.clear();populate(selected?.key);});
 __setHandler($("year"), "onchange", ()=>{clearCareQuotes();pins.clear();geography();resetFilter();populate();});
 __setHandler($("type"), "onchange", ()=>{resetFilter();populate();});
 __setHandler($("entry"), "onchange", ()=>{resetFilter();populate();});
 __setHandler($("market"), "onchange", ()=>{write("query","");populate();});
 __setHandler($("choice"), "onchange", ()=>choose());
 __setHandler($("area"), "onchange", ()=>{clearCareQuotes();if(selected&&pins.has(selected.key))pins.get(selected.key).area=$v("area");usePlan();});
 __setHandler($("query"), "oninput", ()=>populate(selected?.key,$v("area")));
 __setHandler($("needs"), "onchange", ()=>{
   preset();update();
 });
 all("mode").forEach(b=>__setHandler(b, "onclick", ()=>{mode=b.dataset.mode;update();}));
 __setHandler($("add"), "onclick", ()=>{
   write("needs","custom");const row=addService(fees.length);
   row.open=true;$("procedure",row).focus();update();
 });
 __setHandler($("cycle"), "onchange", ()=>{write("premium","");customRate=true;update();$("premium").focus();});
 __listen(root, "input", e=>{
   const v=e.target;
   if(v.hasAttribute("data-child-age")){refreshHome(false);return;}
   if(v===$("query")||v.tagName==="SELECT")return;
   if(v===$("premium"))customRate=true;
   if(v.closest("[data-rules]"))rulesEdited=true;
   if(v.closest("[data-service]"))write("needs","custom");
   update();
 });
 __listen(root, "change", e=>{
   const v=e.target;
   if(v.hasAttribute("data-child-age")){refreshHome(false);return;}
   if(v.closest("[data-rules]"))rulesEdited=true;
   if(v.closest("[data-service]"))write("needs","custom");
   if(v.hasAttribute("data-kind")){
     const parent=v.closest("[data-rule]");
     $("share",parent).value=["share","flat"].includes(v.value)?"":"0";
     $("apply",parent).checked=false;
   }
   if(v===$("payment"))rememberCheckoutSelection();
   update();
 });
 __setHandler($("print"), "onclick", ()=>{if(!invalid)window.print();});
 __setHandler($("csv"), "onclick", ()=>{
   if(!report.length||unavail())return;
   const encode=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
   const url=URL.createObjectURL(new Blob([report.map(row=>row.map(encode).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="DentaSmart-comparison.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 });
 function reset(initial){
   const selection=initial?selectedCheckoutState():null;
   family=selection?.plan==="family";mode="items";pins.clear();loadedPlan="";selected=null;
   for(const s of root.querySelectorAll("select"))s.selectedIndex=0;
   write("family","22");write("type","PPO");write("needs","filling");write("payment",selection?.billing||"yearly");
   write("sponsor",0);write("quote","");write("member","");write("ai",25);$("promo").checked=false;
   resetFilter();root.querySelectorAll("details").forEach(d=>d.open=false);
   demographics();write("age","40");makeRules(null,0);preset();maxStep=1;
   root.hidden=false;jump(1,!initial);load(initial);
   if(!initial)rememberCheckoutSelection();
 }
 __setHandler($("restore"), "onclick", ()=>reset(false));
 new MutationObserver(()=>update()).observe($("promo").closest("[data-holiday]"),{attributes:true,attributeFilter:["hidden"]});
 __listen(window, "pageshow", ()=>{if(!root.hidden)update();});
 __listen(window, "popstate", ()=>{
   if(root.hidden)return;
   const selection=selectedCheckoutState(),nextFamily=selection?.plan==="family";
   write("payment",selection?.billing||"yearly");
   if(family!==nextFamily){family=nextFamily;refreshHome(true);}
   else update();
 });
 __listen($("continue"), "click", ()=>{
   bindCheckout($("continue"), getBenefitsCheckoutLink(plans[family?1:0]?.key,$v("payment")));
 }, true);
 reset(true);
})();
// END PACKAGE SCRIPTS
  } catch (error) {
    __cleanup();
    throw error;
  }
  return __cleanup;
}
