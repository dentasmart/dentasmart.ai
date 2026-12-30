import { describe, expect, it } from "vitest";
import { getUsRedesignPage, US_REDESIGN_PAGES } from "../shared/usRedesign";

const page = (path: string) => getUsRedesignPage(path)!.html;
const names = ["Select Plan", "Sign in and Enroll", "Download the App"];
const benefits = [
  "Unlimited Quick Checks, Complete Oral Health Checkups and Treatment Plan Reviews",
  "Mouth-image and supported X-ray analysis",
  "risk assessments, treatment considerations and possible timelines",
  "Oral Health Score, assessment history and saved reports",
  "available 24/7 using your available dental history and reports",
  "Dental visit records, in-app tips and reminders",
  "Nationwide Discounted Dental Network",
  "90,000+ dentists",
  "Save 20%–50% on most dental procedures at participating offices",
  "Every AI-generated report is reviewed and approved by licensed dentists before delivery",
  "Dr. Din chat replies are AI-generated",
  "Monthly plans have no 12-month commitment",
];

function assertInclusions(html: string) {
  for (const benefit of benefits) expect(html.replace(/<[^>]*>/g, "")).toContain(benefit);
  expect(html).toContain("This is a discount plan, not insurance");
  expect(html).toContain("participation, fees and savings vary");
  expect(html).toContain('href="/us/find-a-dentist/"');
}

describe("Benefits Plan review, enrollment and app access", () => {
  it.each(["/us", "/us/pricing"])("shows complete inclusions in both %s plan cards", path => {
    const cards = page(path).match(/<article class="plan-card"[\s\S]*?<\/article>/g)!;
    expect(cards).toHaveLength(2);
    cards.forEach(assertInclusions);
    expect(cards[0]).toContain('data-monthly="15" data-yearly="150"');
    expect(cards[1]).toContain('data-monthly="30" data-yearly="300"');
    expect(cards[0]).toContain('data-plan-link');
    expect(cards[1]).toContain('data-plan-link');
    expect(cards[1]).toContain("Up to 4 people");
  });

  it("includes all services and network details on the pre-enrollment review", () => {
    const html = page("/us/join");
    assertInclusions(html);
    expect(html).toContain("Review your Benefits Plan");
    expect(html).toContain('data-join-summary');
    expect(html).toContain('data-plan-options');
    expect(html).toContain('data-choose-prompt');
  });

  it.each(["/us", "/us/pricing", "/us/join"])("shows the three-step guide on %s without implying completed enrollment", path => {
    const progress = page(path).match(/<ol class="step-progress"[\s\S]*?<\/ol>/)![0];
    const labels = Array.from(progress.matchAll(/<li[^>]*><span[^>]*>\d<\/span>([^<]+)<\/li>/g), match => match[1]);
    expect(labels).toEqual(names);
    expect(progress.match(/<li(?:\s|>)/g)).toHaveLength(3);
    expect(progress).toContain('<li aria-current="step"><span aria-hidden="true">1</span>Select Plan');
    expect(progress).not.toContain("Review Plan");
    expect(progress).not.toContain("✓");
  });

  it.each(["/us", "/us/pricing"])("places the process above the plan cards on %s", path => {
    const html = page(path);
    expect(html.indexOf('class="step-progress"')).toBeLessThan(html.indexOf('data-plan-card="individual"'));
    expect(html.indexOf('class="step-progress"')).toBeLessThan(html.indexOf('data-plan-card="family"'));
  });

  it.each(["/us", "/us/pricing"])("lets both cards on %s sign in and enroll without a pricing or review detour", path => {
    const html = page(path);
    const cards = html.match(/<article class="plan-card"[\s\S]*?<\/article>/g)!;
    for (const [index, card] of cards.entries()) {
      const plan = index === 0 ? "individual" : "family";
      expect(card).toContain(`href="https://subscription.dentasmart.ai/checkout?plan=benefits_${plan}_monthly" rel="noreferrer" referrerpolicy="no-referrer" data-plan-link data-direct-enrollment>Sign in and Enroll`);
      expect(card).not.toContain('href="/us/join/');
      expect(card).not.toMatch(/>Choose (Individual|Family)</);
    }
    expect(html).not.toContain("Review Plan");
  });

  it.each(Object.keys(US_REDESIGN_PAGES))("uses Enroll Now in the shared %s header without changing plan-selection destination", path => {
    const header = page(path).split("</header>")[0];
    expect(header).toContain('href="/us/pricing/#benefit-membership">Enroll Now</a>');
    expect(header).not.toMatch(/>Join now<|>Join Now</);
  });

  it.each(["/us", "/us/benefit-plan", "/us/how-it-works"])("synchronizes the illustrated journey on %s", path => {
    const steps = page(path).match(/<section class="buy-steps"[\s\S]*?<\/section>/)![0];
    for (const name of names) expect(steps).toContain(`</span>${name}</h3>`);
    expect(steps).toContain("After a successful purchase");
    expect(steps).toContain("iOS or Android");
    expect(steps).toContain("Benefits Agreement");
    expect(steps).not.toContain("Review your total");
  });

  it.each(["/us/how-it-works", "/us/faqs"])("synchronizes the direct enrollment FAQ on %s", path => {
    expect(page(path)).toContain("After a successful purchase, download DentaSmart on iOS or Android and sign in with the same account");
  });

  it("retains the existing login handoff, agreement links, exclusions and conditional app step", () => {
    const html = page("/us/join");
    expect(html).toContain('href="https://subscription.dentasmart.ai/login" rel="noreferrer" referrerpolicy="no-referrer" data-join-checkout>Sign in and enroll');
    expect(html).toContain("confirm your plan, total and Benefits Agreement");
    expect(html).toContain("U.S. only, excluding Utah, Vermont and Washington");
    expect(html).toContain('href="https://dentasmart.ai/terms-of-service/"');
    expect(html).toContain('href="https://dentasmart.ai/privacy-policy/"');
    expect(html).toContain('id="download-after-enrollment"');
    expect(html).toContain("After a successful web purchase");
    expect(html).toContain('href="/us/download/">Download the App');
  });

  it("preserves 24 original routes plus two resource routes and two city guides, the four-step calculator and international Family destination", () => {
    expect(Object.keys(US_REDESIGN_PAGES)).toHaveLength(34);
    expect(page("/us/compare-dental-costs").match(/data-step="/g)).toHaveLength(4);
    expect(page("/us/personal-ai-dentist")).toContain("https://dentasmart.ai/pricing/?plan=family#complete-care");
  });
});
