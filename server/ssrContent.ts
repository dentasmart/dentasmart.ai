import { getUsRedesignPage } from "../shared/usRedesign";
/**
 * Server-Side Content Injection for SEO
 *
 * Problem: SPA pages serve only `<div id="root"></div>` in raw HTML.
 * Crawlers that don't execute JS (SEMrush, some Googlebot passes) see empty pages,
 * resulting in "low text-to-HTML ratio" warnings on 279+ pages.
 *
 * Solution: Inject a hidden <noscript>-style content block into the HTML template
 * BEFORE the React root div. This content is real, visible text that crawlers index.
 * When React hydrates, it renders over this content (the SSR block is inside #ssr-content
 * which gets display:none once JS runs).
 *
 * The content includes: H1, intro paragraph, key sections with H2s, internal links,
 * and breadcrumb navigation  -  all the signals crawlers need.
 */

import { listBlogPosts } from "./blogDb";
import { staticRoutes } from "../shared/routes";
import { oralHealthHubResourceGroups } from "../shared/oralHealthHub";
import { app, brand } from "../shared/facts";
import { US_PAGE_CONTENT, US_DOWNLOAD_DETAILS } from "../shared/usPageContent";
import { isUsCustomerPath, US_CUSTOMER_GROUPS, US_PARTNER_GROUPS } from "../shared/usPartnerPages";
import { getTargetedCostGuide, renderTargetedCostGuideHtml, renderQuoteTreatmentPlanHtml } from "../shared/existingEstimateGuides";
import {
  getUsPage,
  isUsBenefitsPath,
  US_APP_ONLY_OFFERS,
  US_BENEFIT_NAME,
  US_BENEFIT_OFFERS,
  US_BENEFITS_LOGIN_URL,
  US_CORE_FAQS,
  US_DIGITAL_BENEFITS,
  US_INCLUDED_SERVICES,
  US_HOLIDAY_OFFER,
  US_PLAN_DISCLOSURE,
  US_PLAN_ELIGIBILITY,
  US_PLAN_SAVINGS,
  US_PLAN_SAVINGS_QUALIFIER,
} from "../shared/usBenefits";

import {
  US_NETWORK_CARE_CATEGORIES, US_NETWORK_USE_STEPS, US_NETWORK_PRICING_FAQS,
  US_NETWORK_SAMPLE_FEES, US_NETWORK_SAMPLE_CAPTION, US_NETWORK_SAMPLE_INTRO,
  US_NETWORK_SAMPLE_METHOD, US_NETWORK_SAMPLE_LIMIT, formatNetworkFee,
} from "../shared/usNetworkPricing";

const SITE_URL = "https://dentasmart.ai";
const sourceControlledSsrPaths = new Set(staticRoutes.map((route) => route.path.replace(/\/+$/, "") || "/"));

function isSourceControlledSsrPath(path: string): boolean {
  return sourceControlledSsrPaths.has(path.replace(/\/+$/, "") || "/");
}

interface SSRContent {
  html: string;
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** U.S. copy comes only from the approved regional contract, never global prices or DB content. */
function generateUsPageContent(path: string): string | null {
  const redesign = getUsRedesignPage(path);
  if (redesign) return redesign.html;
  const page = getUsPage(path);
  if (!page) return null;
  const content = US_PAGE_CONTENT[page.path];
  if (!content) return null;

  const holidayOffer = ["/us", "/us/pricing", "/us/benefit-plan"].includes(page.path) ? `<aside aria-label="Holiday enrollment offer"><p><strong>Holiday Offer:</strong></p><p>For enrollments by <time datetime="${US_HOLIDAY_OFFER.deadlineDate}">${escapeHtmlText(US_HOLIDAY_OFFER.deadline)}</time>, use <strong>${escapeHtmlText(US_HOLIDAY_OFFER.code)}</strong> for <strong>${escapeHtmlText(US_HOLIDAY_OFFER.discount)}</strong> off the first year.</p></aside>` : "";
  const isJoin = page.path === "/us/join";
  const isCustomer = isUsCustomerPath(page.path);
  const isPartner = !isCustomer && (page.path === "/us/partners" || page.path.startsWith("/us/partners/"));
  const isAudience = isCustomer || isPartner;
  const isCalculator = page.path === "/us/compare-dental-costs";
  const showBenefits = ["/us", "/us/benefit-plan", "/us/how-it-works", "/us/join"].includes(page.path);
  const showPrices = page.path === "/us/pricing" || page.path === "/us/benefit-plan" || isJoin;
  const benefitDetails = showBenefits ? `
  <h2>${escapeHtmlText(US_BENEFIT_NAME)}</h2>
  <p>${escapeHtmlText(US_PLAN_SAVINGS)} ${escapeHtmlText(US_PLAN_SAVINGS_QUALIFIER)}</p>
  <ul>${US_DIGITAL_BENEFITS.map((benefit) => `<li>${escapeHtmlText(benefit)}</li>`).join("")}</ul>
  <p>A licensed dentist reviews and approves assessment reports before delivery. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din replies are AI-generated and not individually dentist-reviewed. Reports are informational and do not replace an in-person dental exam.</p>` : "";
  const benefitPrices = showPrices ? `
  <section id="benefit-membership"><h2>Benefits Plan pricing</h2>
  ${US_BENEFIT_OFFERS.map((offer) => `<section>
    <h3>${escapeHtmlText(offer.label)}: ${escapeHtmlText(offer.price)}${escapeHtmlText(offer.cadence)}</h3>
    <p>${escapeHtmlText(offer.commitment)}. ${escapeHtmlText(offer.total)}. ${escapeHtmlText(offer.members)}.</p>
    ${offer.cadence === "/year" ? `<p>${escapeHtmlText(offer.price)} paid for the year.</p>` : ""}
  </section>`).join("\n")}
  <p>${escapeHtmlText(US_PLAN_DISCLOSURE)}. Treatment is paid separately. <a href="/us/faqs/">Read availability and membership FAQs</a>.</p></section>` : "";
  const appPrices = page.path === "/us/pricing" ? `
  <section id="app-only"><h2>Standalone Personal AI Dentist, available globally.</h2><a href="/?view=app">Explore Personal AI Dentist</a>
  ${US_APP_ONLY_OFFERS.map((offer) => `<section>
    <h3>${escapeHtmlText(offer.name)}: ${escapeHtmlText(offer.price)} (${escapeHtmlText(offer.billing)})</h3>
    <p>${escapeHtmlText(offer.detail)}</p>
    <a href="${escapeHtmlText(offer.href)}">Explore ${escapeHtmlText(offer.name)}</a>
  </section>`).join("\n")}</section>` : "";
  const pricingInclusions = page.path === "/us/pricing" ? `<section id="compare-inclusions"><h2>Included during active membership</h2>${US_INCLUDED_SERVICES.map(service => `<section><h3>${escapeHtmlText(service.title)}</h3><p>${escapeHtmlText(service.detail)}</p></section>`).join("")}<p>Every AI-generated report is reviewed and approved by licensed dentists before delivery. Each assessment needs at least one valid mouth photo or supported X-ray. A treatment plan or quote is optional for Treatment Plan Review and is not enough alone. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din replies are AI-generated and not individually dentist-reviewed.</p></section><section id="network-benefits"><h2>Know what the dental network adds to your membership.</h2><p>When you need in-person care, your membership gives you access to participating dentists’ reduced fees. You pay the office for treatment; the membership does not pay the bill for you.</p><p>${escapeHtmlText(US_PLAN_SAVINGS)} ${escapeHtmlText(US_PLAN_SAVINGS_QUALIFIER)}</p><h3>From routine visits to major dental work</h3>${US_NETWORK_CARE_CATEGORIES.map(item => `<section><h4>${escapeHtmlText(item.title)}</h4><p>${escapeHtmlText(item.detail)}</p></section>`).join("")}
    <h3>Choose a participating dentist</h3><p>Use any participating dentist and change participating dentists. Check the office’s current participation and fees before care.</p><h3>Use discounts again</h3><p>Visit as often as you need, with no annual network savings limit. You still pay for each visit, and your dentist recommends appropriate care.</p><h3>No insurance claim for the discount</h3><p>Present your active member card and pay the office’s applicable fee. Ask about any office forms or payment arrangements before the visit.</p>
    <h3>Use the network in three steps</h3><ol>${US_NETWORK_USE_STEPS.map(step => `<li><h4>${escapeHtmlText(step.title)}</h4><p>${escapeHtmlText(step.text)}</p></li>`).join("")}</ol>
    <h3>A dental insurance alternative with a different payment model</h3><p>You pay membership for access, then pay the participating dentist directly. There are no insurance claims paid or bills reimbursed by this membership. Already insured? Compare the insured estimate with the separate network fee for the same care. Discounts may not combine.</p><p>Check the benefits you would give up before cancelling insurance. ${escapeHtmlText(US_PLAN_ELIGIBILITY)}</p><p>Participating-dentist search is currently available in the DentaSmart app only. Download it for iOS or Android, then confirm the office’s participation and your treatment fee before booking.</p><a href="/us/download/#app-stores">Download app to find a participating dentist</a><a href="/us/dental-discount-plan-vs-insurance/">Benefits Plan vs. dental insurance</a>
    <section id="sample-dental-fees"><h2>Sample dental fees: see how the discount works.</h2><p>${escapeHtmlText(US_NETWORK_SAMPLE_INTRO)}</p><table><caption>${escapeHtmlText(US_NETWORK_SAMPLE_CAPTION)}</caption><thead><tr><th scope="col">Dental procedure</th><th scope="col">Standard-fee benchmark</th><th scope="col">Sample network fee</th><th scope="col">Illustrative difference</th></tr></thead><tbody>${US_NETWORK_SAMPLE_FEES.map(row => `<tr><th scope="row">${escapeHtmlText(row.procedure)}</th><td>${formatNetworkFee(row.standard)}</td><td>${formatNetworkFee(row.network)}</td><td>${formatNetworkFee(row.standard-row.network)}</td></tr>`).join("")}</tbody></table><p>${escapeHtmlText(US_NETWORK_SAMPLE_METHOD)}</p><p>${escapeHtmlText(US_NETWORK_SAMPLE_LIMIT)}</p><a href="/us/compare-dental-costs/">Compare membership and treatment costs</a></section>
    <h2>The details to know before you buy.</h2>${US_NETWORK_PRICING_FAQS.map(faq => `<section><h3>${escapeHtmlText(faq.question)}</h3><p>${escapeHtmlText(faq.answer)}</p></section>`).join("")}</section>` : "";
  const faqs = page.path === "/us/faqs" ? US_CORE_FAQS : content.faqs;
  const faqContent = faqs.length ? `
  <h2>Questions before you choose</h2>
  ${faqs.map((faq) => `<section><h3>${escapeHtmlText(faq.question)}</h3><p>${escapeHtmlText(faq.answer)}</p></section>`).join("\n")}` : "";
  const joinSelection = isJoin ? `
  <section id="plan-selection" aria-labelledby="us-plan-selection-title">
    <h2 id="us-plan-selection-title">Choose Individual or Family, then Monthly or Yearly</h2>
    <p>Individual is for one person. Family includes up to four total people, including the account holder. Monthly billing has no 12-month commitment. The yearly total illustrates 12 months of use.</p>
    <p>Explore prices and included benefits on the U.S. pricing page before continuing to DentaSmart login. Confirm eligibility and read the membership agreement, billing and cancellation terms before purchase. Dental treatment is paid separately.</p>
    <p>${escapeHtmlText(US_PLAN_DISCLOSURE)}. ${escapeHtmlText(US_PLAN_ELIGIBILITY)}</p>
    <a href="/us/pricing/">Explore Dental Benefits Plan</a>
  </section>` : "";

  const partnerGroups = (isCustomer ? US_CUSTOMER_GROUPS : US_PARTNER_GROUPS).filter(group => page.path === "/us/partners" || page.path === group.href.replace(/\/$/, ""));
  const partnerContent = isAudience ? `
    ${partnerGroups.map(group => `<section><h2><a href="${escapeHtmlText(group.href)}">${escapeHtmlText(group.title)}</a></h2><p>${escapeHtmlText(group.description)}</p><nav>${group.items.map(item => `<section><h3><a href="${escapeHtmlText(item.href)}">${escapeHtmlText(item.title)}</a></h3><p>${escapeHtmlText(item.description)}</p></section>`).join("")}</nav></section>`).join("")}
    ${(content.sections || []).map(section => `<section><h2>${escapeHtmlText(section.title)}</h2><p>${escapeHtmlText(section.text)}</p></section>`).join("")}
    <section id="${isCustomer ? "business-discussion" : "partner-discussion"}"><h2>${isCustomer ? "Discuss your group’s needs" : "Discuss a partnership"}</h2><p>Tell us your organization type, locations, current benefit or care model, and the use case you want to explore. Scope costs, responsibilities, consent and operational checks before rollout.</p><a href="${isCustomer ? "mailto:support@dentasmart.ai?subject=DentaSmart%20business%20benefits%20discussion" : "mailto:support@dentasmart.ai?subject=DentaSmart%20partnership%20discussion"}">Email the DentaSmart team</a><p>Opens your email app only. No submission form. Do not email patient names, records, images or health information.</p><p>${isCustomer ? "A discussion does not enroll members or start an employee or member offering. Payment, enrollment and support arrangements need confirmation before rollout." : "A discussion does not activate a partnership, enroll members or join a clinic to the discount network."}</p><a href="${isCustomer ? US_CUSTOMER_GROUPS[0].href : "/us/partners/"}">${isCustomer ? "See business and organization options" : "See all partner routes"}</a></section>` : "";
  const calculatorContent = isCalculator ? `<section id="cost-calculator"><h2>Dental insurance and membership cost comparison</h2><p>Enable JavaScript to use the local calculator. Compare individual or family costs, or employer, employee and combined costs. Preloaded insurance designs and fee schedules are dated historical examples, not live quotes.</p><p>Insurance cost includes full annual premiums plus the patient treatment estimate after modeled policy terms. Benefits Plan cost includes annual membership plus dentist bills at the selected fee assumptions for the same people and care. Check deductibles, waiting periods, insurer payment limits, fee assumptions and current policy overrides.</p><p>Individual: $150 paid annually or $15/month ($180 for 12 months of use). Family: $300 paid annually or $30/month ($360 for 12 months of use), up to four total people. More than four needs a verified full-family quote. Monthly billing has no 12-month commitment. Treatment is separate.</p><p>Employer planning supports no benefit, purchased insurance and self-funded paid claims plus administration. Five-year estimates use editable cost-growth assumptions. The base case assumes 0% AI care reduction; optional sensitivity is an unproven planning assumption, not a promised outcome.</p><p>Local save, autosave, JSON import and export, CSV, PDF and optional fragment share links are available in the interactive tool. Answers are not submitted to an API. A share link contains readable scenario assumptions; do not enter personal or patient information. No coverage decision, enrollment, payment or verified provider lookup occurs.</p><p>State selection does not verify enrollment eligibility. The Benefits Plan is unavailable in Vermont, Utah and Washington or outside the U.S. Confirm participation and written fees before deciding.</p><a href="/us/join/">Compare Benefits Plan choices</a><a href="/us/partners/businesses-organizations/">Discuss an organization proposal</a></section>` : "";
  const downloadDetails = page.path === "/us/download" ? `<section id="app-stores"><h2>${escapeHtmlText(US_DOWNLOAD_DETAILS.storeTitle)}</h2><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.storeIntro)}</p><a href="${escapeHtmlText(app.iosUrl)}" target="_blank" rel="noopener noreferrer">Download on App Store</a><a href="${escapeHtmlText(app.androidUrl)}" target="_blank" rel="noopener noreferrer">Get it on Google Play</a><h2>${escapeHtmlText(US_DOWNLOAD_DETAILS.freeTitle)}</h2><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.freeIntro)}</p><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.freeLimits)}</p><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.freeNext)}</p><a href="/us/pricing/">Explore Dental Benefits Plan</a></section><section id="download-membership-options"><h2>${escapeHtmlText(US_DOWNLOAD_DETAILS.membershipTitle)}</h2><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.membershipIntro)}</p><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.membershipPayment)}</p><p>${escapeHtmlText(US_PLAN_ELIGIBILITY)}</p><a href="/us/pricing/">Explore Dental Benefits Plan</a><a href="/us/dental-discount-plan-vs-insurance/">Compare Benefits Plan with insurance</a></section><section><h2>${escapeHtmlText(US_DOWNLOAD_DETAILS.treatmentTitle)}</h2><p>${escapeHtmlText(US_DOWNLOAD_DETAILS.treatmentIntro)}</p><a href="/us/pricing/">Explore Benefits Plan with unlimited Treatment Plan Review</a></section>` : "";
  const calculatorLink = ["/us/pricing", "/us/dental-discount-plan-vs-insurance"].includes(page.path) || isAudience ? `<section><h2>Compare dental insurance and membership costs</h2><p>Compare premiums, membership and dentist bills for the same people and care. Review dated examples or your policy, one-year and five-year estimates, and separate employer and member costs. Confirm actual terms and office fees; no guaranteed savings or coverage decision.</p><a href="/us/compare-dental-costs/">Use the dental cost calculator</a></section>` : "";
  const insuranceComparison = page.path === "/us/dental-discount-plan-vs-insurance" || isCalculator ? `
  <section><h2>What insurance and membership pay for</h2><p>Dental insurance may pay for eligible covered care under the policy. Premiums, deductibles, covered services, annual limits and your share of treatment costs depend on that policy.</p><p>${escapeHtmlText(US_BENEFIT_NAME)} provides app reports and access to discounted fees at participating dentists. Members pay treatment costs directly; membership does not pay claims or reimburse treatment. Compare quotes for the same care. Discounts may not combine with insurance, and membership price alone is not a reason to cancel a policy.</p></section>` : "";

  return `
<article>
  <p>${page.path === "/us" ? "DentaSmart · Dental Benefits Plan" : `${escapeHtmlText(brand.productName)} · ${escapeHtmlText(brand.tagline)}`}</p>
  <h1>${escapeHtmlText(page.heading)}</h1>
  ${holidayOffer}
  <p>${escapeHtmlText(page.intro)}</p>
  <a href="${escapeHtmlText(content.primaryHref)}">${escapeHtmlText(content.primaryCta)}</a>
  ${page.path === "/us" ? `<a href="/?view=app">Explore Personal AI Dentist</a>` : ""}
  ${page.path === "/us/pricing" ? benefitPrices + appPrices : ""}
  <section><h2>${escapeHtmlText(content.answerTitle)}</h2><p>${escapeHtmlText(content.answer)}</p></section>
  <h2>Your next steps</h2>
  <ol aria-label="${page.path === "/us/download" ? "Start Free Quick Check in three steps" : "Benefits Plan joining steps"}">${content.steps.map((step) => `<li><h3>${escapeHtmlText(step.title)}</h3><p>${escapeHtmlText(step.text)}</p></li>`).join("")}</ol>
  ${benefitDetails}
  ${page.path === "/us/pricing" ? "" : benefitPrices}
  ${pricingInclusions}
  ${joinSelection}
  ${partnerContent}
  ${calculatorContent}
  ${calculatorLink}
  ${downloadDetails}
  ${insuranceComparison}
  ${faqContent}
  <section><h2>${escapeHtmlText(content.payoffTitle)}</h2><p>${escapeHtmlText(content.payoff)}</p>${page.path === "/us/download" ? `<a href="/us/pricing/">Explore Dental Benefits Plan</a>` : ""}</section>
  ${!isJoin && !isAudience && !isCalculator ? `<section aria-label="${page.path === "/us/pricing" ? "Buy Benefits Plan" : "Explore Dental Benefits Plan"}">
    <a href="${page.path === "/us/pricing" ? escapeHtmlText(US_BENEFITS_LOGIN_URL) : "/us/pricing/"}">${page.path === "/us/pricing" ? "Buy Benefits Plan" : "Explore Dental Benefits Plan"}</a>
  </section>` : ""}
  <p>The U.S. ${escapeHtmlText(US_BENEFIT_NAME)} bundles Complete Care app benefits with access to participating dentists’ discounted fees. The standalone Personal AI Dentist app is available internationally without the dental discount network.</p>
  <nav aria-label="U.S. information">
    <a href="/us/benefit-plan/">${escapeHtmlText(US_BENEFIT_NAME)}</a> |
    <a href="/us/pricing/">U.S. pricing</a> |
    <a href="/us/faqs/">U.S. FAQs</a> |
    <a href="/?view=app">Personal AI Dentist</a> |
    <a href="/us/download/">App download</a> |
    <a href="/us/partners/businesses-organizations/">Organizations</a> |
    <a href="/us/partners/">Partners</a> |
    <a href="/us/compare-dental-costs/">Dental cost calculator</a>
  </nav>
</article>`;
}

function generateOralHealthHubContent(): string {
  const resourceLinks = oralHealthHubResourceGroups
    .flatMap((group) => group.links)
    .map((link) => `      <li><a href="${link.href}">${escapeHtmlText(link.title)}</a></li>`)
    .join("\n");

  return `
<article>
  <h1>Clear Answers for Your Oral Health</h1>
  <p>Explore easy-to-understand guides on dental conditions, symptoms, treatments, costs, and prevention. Find useful information, understand your options, and prepare better questions for your dentist.</p>
  <h2>Explore Oral Health Resources</h2>
  <nav>
    <ul>
${resourceLinks}
    </ul>
  </nav>
  <h2>Take the Next Step Toward Understanding Your Oral Health</h2>
  <p>DentaSmart analyzes supported mouth photos, dental X-rays, and records to explain findings and treatment considerations based on the available information. Every generated report is reviewed and approved by licensed dentists before delivery. Ask Dr. Din AI about your report and dental history.</p>
  <p><a href="/download/">Start Free Quick Check</a> | <a href="/how-it-works/">Explore How It Works</a></p>
</article>`;
}

// ─── Content generators by page type ─────────────────────────────────

function generateHomepageContent(): string {
  return `
<article>
  <h1>Better Teeth. Lower Costs</h1>
  <p>DentaSmart, your Personal AI Dentist, analyzes supported mouth photos, dental X-rays, symptoms, and records to help you understand your oral health.</p>
  <h2>How DentaSmart Works</h2>
  <p>Submit mouth photos or supported X-rays for detailed analysis. Reports can include image-linked findings, treatment considerations, suggested timelines, risk assessments and an Oral Health Score, based on your service and submitted information. Every AI-generated report is reviewed and approved by licensed dentists before delivery. Talk to Dr. Din about the details and your saved oral health history.</p>
  <h2>Why People Choose DentaSmart</h2>
  <ul>
    <li>Analysis of supported mouth photos and dental X-rays</li>
    <li>Oral Health Score tracking based on areas assessed from available information</li>
    <li>Dental records and report history in one place</li>
    <li>Dr. Din AI conversations about reports, findings, history, and dental questions</li>
    <li>Treatment Plan Review for priorities, possible alternatives, and questions about a dentist-provided plan</li>
    <li>Family profiles for up to 4 members</li>
  </ul>
  <h2>Explore Dental Health Resources</h2>
  <nav>
    <ul>
      <li><a href="/conditions">Dental Conditions Guide</a></li>
      <li><a href="/symptoms">Dental Symptoms Checker</a></li>
      <li><a href="/dental-costs">Dental Cost Guides</a></li>
      <li><a href="/treatments">Treatment Guides</a></li>
      <li><a href="/guides">Oral Health Guides</a></li>
      <li><a href="/comparisons">Treatment Comparisons</a></li>
      <li><a href="/oral-health-hub">Oral Health Hub</a></li>
    </ul>
  </nav>
  <h2>Download DentaSmart</h2>
  <p>Available now on iOS and Android. Start with unlimited Free Quick Checks using supported mouth photos, supported X-rays, or both. Mouth photos do not require an X-ray. Free X-ray results show a reduced subset of eligible findings; Full Quick Check unlocks full eligible X-ray insights for one case. Full Quick Check, Treatment Plan Review, and Complete Care are paid services with prices shown before purchase.</p>
  <p><a href="/download">Download the App</a> | <a href="/pricing">View Pricing</a> | <a href="/how-it-works">How It Works</a></p>
</article>`;
}

function generateConditionContent(slug: string): string {
  const titles: Record<string, string> = {
    "toothache": "Toothache: Causes, Relief & When to See a Dentist",
    "cavities": "Cavities: Signs, Prevention & Treatment Options",
    "gum-disease": "Gum Disease: Stages, Symptoms & Treatment",
    "wisdom-teeth-pain": "Wisdom Teeth Pain: Causes, Symptoms & Removal Guide",
    "teeth-whitening": "Teeth Whitening: Methods, Safety & Results",
    "sensitive-teeth": "Sensitive Teeth: Causes, Remedies & When to See a Dentist",
    "cracked-tooth": "Cracked Tooth: Types, Symptoms & Treatment",
    "dental-abscess": "Dental Abscess: Symptoms, Causes & Emergency Treatment",
    "root-canal": "Root Canal: What to Expect, Cost & Recovery",
    "dental-crown": "Dental Crown: Types, Process & Care",
    "teeth-grinding": "Teeth Grinding (Bruxism): Causes, Damage & Treatment",
    "dental-implants": "Dental Implants: Process, Cost & Recovery",
    "dry-socket": "Dry Socket: Prevention, Symptoms & Treatment After Extraction",
    "oral-thrush": "Oral Thrush: Causes, Symptoms & Treatment",
    "tmj-disorder": "TMJ Disorder: Causes, Symptoms & Relief",
    "periodontitis": "Periodontitis: Advanced Gum Disease Treatment",
    "gingivitis-vs-periodontitis": "Gingivitis vs Periodontitis: Key Differences Explained",
  };
  const title = titles[slug] || `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Guide`;
  const readableSlug = slug.replace(/-/g, ' ');
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/conditions">Conditions</a> &gt; ${title.split(':')[0]}</nav>
  <h1>${title}</h1>
  <p>Learn about ${readableSlug}  -  what causes it, how to recognize the symptoms, available treatment options, and when you should see a dentist. This guide provides clear, easy-to-understand information to help you make informed decisions about your oral health.</p>
  <h2>What Is ${title.split(':')[0]}?</h2>
  <p>Dental conditions can affect people differently. This general guide can help you recognize common topics to discuss with a dentist, but it cannot determine what is causing your symptoms.</p>
  <h2>Common Symptoms</h2>
  <p>Symptoms related to ${readableSlug} can have different causes and levels of urgency. A dentist can assess your situation, and severe or worsening symptoms may need prompt professional care.</p>
  <h2>Treatment Options</h2>
  <p>Treatment for ${readableSlug} varies by the cause and your specific situation. A dentist can evaluate your needs and recommend appropriate care. DentaSmart can help you review submitted dental information before your appointment.</p>
  <h2>Review Your Oral Health Findings</h2>
  <p>DentaSmart analyzes supported mouth photos, dental X-rays, and records to explain findings and treatment considerations based on the available information. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/conditions">Browse All Conditions</a> | <a href="/symptom-quiz">Take the Symptom Quiz</a></p>
</article>`;
}

function generateSymptomContent(slug: string): string {
  const readableSlug = slug.replace(/-/g, ' ');
  const title = readableSlug.replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/symptoms">Symptoms</a> &gt; ${title}</nav>
  <h1>${title}: Causes & What to Do</h1>
  <p>Experiencing ${readableSlug}? This guide helps you understand the possible causes, when it is serious, and what steps you should take next. Get clear information so you can make confident decisions about your dental health.</p>
  <h2>What Causes ${title}?</h2>
  <p>There are several possible causes for ${readableSlug}. Some are minor and resolve on their own, while others may need professional attention. Understanding the difference helps you decide when to see a dentist.</p>
  <h2>When to See a Dentist</h2>
  <p>If your ${readableSlug} persists for more than a few days, is severe, or is accompanied by other symptoms like swelling or fever, you should see a dentist promptly.</p>
  <h2>How DentaSmart Can Help</h2>
  <p>DentaSmart analyzes supported mouth photos, dental X-rays, symptoms, and records to explain findings based on the available information. Every generated report is reviewed and approved by licensed dentists before delivery. A licensed dentist must diagnose the cause of symptoms.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/symptoms">Browse All Symptoms</a> | <a href="/symptom-quiz">Take the Symptom Quiz</a></p>
</article>`;
}

function generateCostContent(slug: string): string {
  const targetedGuide = getTargetedCostGuide(slug);
  if (targetedGuide) return renderTargetedCostGuideHtml(targetedGuide);
  const readableSlug = slug.replace(/-cost$/, '').replace(/-/g, ' ');
  const title = readableSlug.replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/dental-costs">Dental Costs</a> &gt; ${title} Cost</nav>
  <h1>${title} Cost: Average Prices With & Without Insurance</h1>
  <p>How much does a ${readableSlug} cost? This guide breaks down average prices, what affects the cost, insurance coverage options, and ways to save money on your ${readableSlug} treatment.</p>
  <h2>Average Cost Breakdown</h2>
  <p>The cost of a ${readableSlug} varies depending on your location, the complexity of the procedure, the materials used, and whether you have dental insurance. We provide typical price ranges to help you plan.</p>
  <h2>With vs Without Insurance</h2>
  <p>Dental insurance can significantly reduce your out-of-pocket costs for a ${readableSlug}. Learn what typical coverage looks like and what you might pay with and without a plan.</p>
  <h2>Ways to Save</h2>
  <p>There are several strategies to reduce the cost of your ${readableSlug}, including dental schools, payment plans, discount plans, and comparing quotes from multiple providers.</p>
  <h2>Review Your Treatment Plan</h2>
  <p>DentaSmart's Treatment Plan Review analyzes your submitted plan, quote, and supporting records to explain treatment considerations and priorities based on the available information. Every generated report is reviewed and approved by licensed dentists before delivery. Confirm treatment needs and actual prices with a licensed dental professional.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/dental-costs">Browse All Cost Guides</a> | <a href="/pricing">DentaSmart Pricing</a></p>
</article>`;
}

function generateTreatmentContent(slug: string): string {
  const readableSlug = slug.replace(/-procedure$|-treatment$/g, '').replace(/-/g, ' ');
  const title = readableSlug.replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/treatments">Treatments</a> &gt; ${title}</nav>
  <h1>${title} Procedure: Step-by-Step Guide & Recovery</h1>
  <p>Learn exactly what happens during a ${readableSlug} procedure, from your first consultation to full recovery. This guide covers what to expect, how long it takes, pain management, and aftercare tips.</p>
  <h2>What to Expect</h2>
  <p>A ${readableSlug} procedure typically involves several steps. Understanding the process beforehand can help reduce anxiety and prepare you for a smooth experience.</p>
  <h2>Recovery & Aftercare</h2>
  <p>Recovery time varies depending on the complexity of your ${readableSlug}. Follow your dentist's aftercare instructions for the best outcome.</p>
  <h2>Cost Information</h2>
  <p>The cost of a ${readableSlug} depends on several factors. DentaSmart's Treatment Plan Review helps you understand a submitted plan and quote, possible alternatives, and questions to discuss with your dentist. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/treatments">Browse All Treatments</a> | <a href="/dental-costs">Cost Guides</a></p>
</article>`;
}

function generateComparisonContent(slug: string): string {
  if (slug === "dentasmart-vs-chatgpt-dental") {
    return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/comparisons">Comparisons</a> &gt; DentaSmart vs ChatGPT</nav>
  <h1>DentaSmart vs ChatGPT: How Purpose-Built and General AI Tools Differ</h1>
  <p>Compare DentaSmart's mouth-photo, dental X-ray, and record analysis, report history, and Dr. Din AI conversations with a general AI chatbot. Every DentaSmart-generated report is reviewed and approved by licensed dentists before delivery.</p>
  <p><a href="/download">Start with a Free Quick Check</a> | <a href="/pricing#treatment-plan-review">Review a Treatment Plan</a></p>
</article>`;
  }

  const readableSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/comparisons">Comparisons</a> &gt; ${readableSlug}</nav>
  <h1>${readableSlug}: Complete Comparison Guide</h1>
  <p>Trying to decide between dental treatment options? This side-by-side comparison covers cost, comfort, durability, treatment time, and results to help you make the right choice for your situation.</p>
  <h2>Key Differences</h2>
  <p>Understanding the key differences between these options helps you have a more informed conversation with your dentist and choose the treatment that best fits your needs and budget.</p>
  <h2>Cost Comparison</h2>
  <p>Cost is often a major factor in dental treatment decisions. We compare typical prices for each option with and without insurance coverage.</p>
  <h2>Which Is Right for You?</h2>
  <p>The best choice depends on your dental situation, budget, and preferences. DentaSmart's Treatment Plan Review explains priorities and possible alternatives from your submitted plan and supporting information, while a licensed dentist must recommend treatment. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/comparisons">Browse All Comparisons</a> | <a href="/dental-costs">Cost Guides</a></p>
</article>`;
}

function generateGuideContent(slug: string): string {
  if (slug === "how-to-read-dental-treatment-plan") return renderQuoteTreatmentPlanHtml();
  const readableSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/guides">Guides</a> &gt; ${readableSlug}</nav>
  <h1>${readableSlug}: Oral Health Guide</h1>
  <p>Read practical information about ${slug.replace(/-/g, ' ')}, including care options, prevention steps, and signs that may need professional attention.</p>
  <h2>Why This Matters</h2>
  <p>Use this guide to understand common concerns, keep notes, and prepare questions for a dentist.</p>
  <h2>Practical Tips</h2>
  <p>Review the recommendations below and choose the steps that fit your routine. A dentist can advise you based on your health history and symptoms.</p>
  <h2>Get Personalized Guidance</h2>
  <p>DentaSmart analyzes supported mouth photos, dental X-rays, and records to explain findings and treatment considerations. Every generated report is reviewed and approved by licensed dentists before delivery. Track assessed oral health over time and ask Dr. Din AI about your reports and history.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/guides">Browse All Guides</a> | <a href="/oral-health-hub">Oral Health Hub</a></p>
</article>`;
}

function generateLifeStageContent(slug: string): string {
  const readableSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/life-stages">Life Stages</a> &gt; ${readableSlug}</nav>
  <h1>${readableSlug}: Dental Care Guide</h1>
  <p>Dental care needs change at every stage of life. This guide covers what you need to know about oral health for this life stage, including common concerns, preventive care, and when to see a dentist.</p>
  <h2>Key Dental Concerns</h2>
  <p>Understanding the unique dental challenges at this life stage helps you take proactive steps to maintain a healthy smile.</p>
  <h2>Preventive Care Tips</h2>
  <p>Prevention is always better than treatment. Learn the habits and routines that protect oral health during this important stage.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/life-stages">Browse All Life Stages</a> | <a href="/guides">Oral Health Guides</a></p>
</article>`;
}

function generateEmergencyContent(slug: string): string {
  const readableSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/dental-emergencies">Dental Emergencies</a> &gt; ${readableSlug}</nav>
  <h1>${readableSlug}: Emergency Dental Care Guide</h1>
  <p>A dental emergency requires quick action. This guide tells you exactly what to do, how to manage pain, and when you need to see a dentist immediately.</p>
  <h2>What to Do Right Now</h2>
  <p>If you are experiencing a dental emergency, follow these steps immediately while you arrange to see a dentist.</p>
  <h2>When to Go to the ER</h2>
  <p>Some dental emergencies require emergency room care. Learn the signs that indicate you need immediate medical attention.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/dental-emergencies">All Dental Emergencies</a> | <a href="/find-a-dentist">Find a Dentist</a></p>
</article>`;
}

function generateLifestyleContent(slug: string): string {
  const readableSlug = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/lifestyle">Lifestyle & Oral Health</a> &gt; ${readableSlug}</nav>
  <h1>${readableSlug}: How It Affects Your Oral Health</h1>
  <p>Your lifestyle choices directly impact your dental health. This guide explains the connection between ${slug.replace(/-/g, ' ')} and oral health, with practical tips for protecting your smile.</p>
  <h2>The Connection</h2>
  <p>Understanding how ${slug.replace(/-/g, ' ')} affects your teeth and gums helps you make better choices for your overall health.</p>
  <h2>Practical Tips</h2>
  <p>Small changes in your daily habits can make a big difference for your oral health. Here is what you can do starting today.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/lifestyle">All Lifestyle Guides</a> | <a href="/guides">Oral Health Guides</a></p>
</article>`;
}

function generateStaticPageContent(path: string): string | null {
  const pages: Record<string, string> = {
    "/how-it-works": `
<article>
  <h1>Understand your oral health in 3 steps.</h1>
  <p>Your Personal AI Dentist analyzes mouth photos and supported X-rays. See findings, treatment considerations, suggested timelines, risk assessments and an Oral Health Score, depending on your service and submitted information.</p>
  <h2>Step 1: Add Your Information</h2>
  <p>Add at least one valid mouth photo or supported X-ray. Either or both are accepted. Add history, symptoms and an optional treatment plan or quote as relevant to your service.</p>
  <h2>Step 2: Receive Your Dentist-Reviewed Report</h2>
  <p>DentaSmart analyzes your submission. Every AI-generated report is reviewed and approved by licensed dentists before delivery. Review your findings, score and the treatment insights included with your service.</p>
  <h2>Step 3: Talk to Dr. Din and Track Your History</h2>
  <p>Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Keep reports and scores together to track changes over time. Individual chat answers are AI-generated and are not individually reviewed by dentists.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/features">See All Features</a> | <a href="/pricing">View Pricing</a></p>
</article>`,
    "/features": `
<article>
  <h1>Everything you need to understand your oral health.</h1>
  <p>Your Personal AI Dentist analyzes mouth photos, supported dental X-rays and records. Reports can include detailed findings, treatment considerations, suggested timelines, risk assessments and an Oral Health Score, depending on your service and submitted information. Every AI-generated report is reviewed and approved by licensed dentists before delivery.</p>
  <h2>Photo and X-Ray Analysis</h2>
  <p>Upload supported mouth photos or dental X-rays to review findings and treatment considerations based on the available information. Free X-ray results show a reduced subset of eligible findings; Full Quick Check unlocks full eligible X-ray insights for one case.</p>
  <h2>Oral Health Score</h2>
  <p>Review a 0-100 summary based only on assessed areas. Quick Check, Complete Oral Health Checkup and Treatment Plan Review contribute to one shared chronological score history. Home shows the latest completed assessment's score.</p>
  <h2>Dr. Din AI Conversations</h2>
  <p>Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Individual chat answers are AI-generated and are not individually reviewed by dentists.</p>
  <h2>Treatment Plan Review</h2>
  <p>Add at least one valid mouth photo or supported X-ray. A treatment plan or quote is optional and is not enough on its own. Review treatment considerations, possible alternatives, priorities, suggested timelines and risks if delayed, where supported by the assessment and available information.</p>
  <h2>Family Profiles</h2>
  <p>Complete Care Family covers up to 4 total members, including the primary user. Review current included features before purchase.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/pricing">View Pricing</a> | <a href="/how-it-works">How It Works</a></p>
</article>`,
    "/pricing": `
<article>
  <h1>Know what's happening before it costs you.</h1>
  <p>Start with unlimited Free Quick Checks using supported mouth photos, supported X-rays, or both. Choose Full Quick Check, Treatment Plan Review, or annual Complete Care only when you need those services. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <h2>Free Quick Check</h2>
  <p>Free Quick Check accepts supported mouth photos, supported X-rays, or both. Mouth photos do not require an X-ray. Free X-ray results show a reduced subset of eligible finding data.</p>
  <h2>Full Quick Check - $19.99 per case</h2>
  <p>A one-time service with full eligible X-ray insights for one supported case. Discuss findings and treatment decisions with your treating dentist; the report does not replace an in-person examination.</p>
  <h2>Treatment Plan Review - $29.99 per case</h2>
  <p>A $29.99 review for one case, with findings, treatment considerations, suggested timelines, risk assessments and possible alternatives based on submitted information. At least one valid mouth photo or supported X-ray is required; a treatment plan or quote is optional and is not enough on its own.</p>
  <h2>Complete Care  -  $74.99/year (Individual) or $149.99/year (Family)</h2>
  <p>Complete Care is $74.99/year for one person or $149.99/year for up to 4 total members, including the primary user. Additional members are $19.99/year after the included four. Review current plan details before purchase.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/features">See All Features</a> | <a href="/how-it-works">How It Works</a></p>
</article>`,
    "/download": `
<article>
  <h1>Download DentaSmart on your phone.</h1>
  <p>Download the DentaSmart app on iOS or Android and start with unlimited Free Quick Checks using supported mouth photos, supported X-rays, or both. Free X-ray results show a reduced subset of eligible findings; Full Quick Check unlocks full eligible X-ray insights for one case. Full Quick Check, Treatment Plan Review, and Complete Care are paid services. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <h2>iOS  -  Available Now</h2>
  <p>Download DentaSmart from the Apple App Store, then review the paid service options before purchase.</p>
  <h2>Android  -  Available Now</h2>
  <p>Download DentaSmart from Google Play, then review the paid service options before purchase.</p>
  <p><a href="/pricing">View Pricing</a> | <a href="/features">See All Features</a> | <a href="/how-it-works">How It Works</a></p>
</article>`,
    "/best-ai-dental-apps": `
<article>
  <h1>Best AI Dental Apps in 2026: How to Compare Without Guessing</h1>
</article>`,
    "/free-ai-teeth-scanner": `
<article>
  <h1>Start with a Free AI Mouth Photo Check No X-Ray Required</h1>
</article>`,
    "/faqs": `
<article>
  <h1>DentaSmart FAQs: Common Questions Answered</h1>
  <p>Find answers to frequently asked questions about DentaSmart, including analysis, dentist-reviewed and approved reports, pricing, privacy, and iOS and Android availability.</p>
  <h2>How does DentaSmart work?</h2>
  <p>Add at least one valid mouth photo or supported X-ray for your selected assessment. Reports can include findings, treatment considerations, suggested timelines, risk assessments and an Oral Health Score, depending on your service and information. Every AI-generated report is reviewed and approved by licensed dentists before delivery.</p>
  <h2>What can I discuss with Dr. Din?</h2>
  <p>Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Individual chat answers are AI-generated and are not individually reviewed by dentists. An in-person dentist examines you and determines treatment.</p>
  <h2>What should I do in an emergency?</h2>
  <p>For a dental emergency, get urgent in-person care. If you have trouble breathing or swallowing, go to a hospital emergency department immediately.</p>
  <h2>How much does DentaSmart cost?</h2>
  <p>Free Quick Check is unlimited, with a reduced subset of eligible X-ray findings shown. Full Quick Check is $19.99 per case and unlocks full eligible X-ray insights. Treatment Plan Review is $29.99 per case. Complete Care is $74.99/year for individuals or $149.99/year for families of up to 4 total members, including the primary user. Additional family members are $19.99/year after the included four.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/pricing">View Pricing</a> | <a href="/features">See All Features</a></p>
</article>`,
    "/employers": `
<article>
  <h1>Help employees navigate dental questions with clearer information.</h1>
  <p>DentaSmart analyzes supported mouth photos, dental X-rays, and records to help employees understand findings and treatment considerations. Every generated report is reviewed and approved by licensed dentists before delivery. DentaSmart is not dental insurance.</p>
  <h2>Plan a Responsible Pilot</h2>
  <p>Confirm eligibility, employer pricing, implementation timing, support, privacy responsibilities, professional-care boundaries, and success measures during discovery.</p>
  <h2>What Employees Can Use</h2>
  <p>Depending on the agreed service access, employees can use reports, Treatment Plan Review, Oral Health Score history, dental records, and Dr. Din AI conversations.</p>
  <p><a href="/team">Meet the Team</a> | <a href="/features">See Product Features</a> | <a href="/pricing">View Consumer Pricing</a></p>
</article>`,
    "/team": `
<article>
  <h1>Meet the DentaSmart Team</h1>
  <p>DentaSmart is built by product, technology, and dental professionals working to make oral health information easier to understand. Leadership, strategic advisory, and content-review roles are identified separately.</p>
  <p><a href="/how-it-works">How DentaSmart Works</a> | <a href="/features">Our Features</a> | <a href="/download">Download the App</a></p>
</article>`,
    "/editorial-policy": `
<article>
  <h1>Editorial Policy</h1>
  <p>DentaSmart publishes plain-language oral health education to help people prepare for conversations with dental professionals. Website content is educational and does not replace diagnosis or treatment by a licensed professional.</p>
  <h2>Sources, review, and updates</h2>
  <p>Where a page includes sources or review information, the display is governed by available page data. AI assistance is not clinical review, and AI-generated blog content is saved as a draft before manual publication.</p>
  <p><a href="/ai-use-disclosure">AI Use Disclosure</a> | <a href="/corrections-policy">Corrections Policy</a> | <a href="/product-facts">Product Facts</a></p>
</article>`,
    "/corrections-policy": `
<article>
  <h1>Corrections Policy</h1>
  <p>To report a suspected content error, contact DentaSmart Support with the page URL and helpful context. Material errors may lead to a content update when appropriate.</p>
  <h2>Review labels and dates</h2>
  <p>Review labels and dates are displayed only when page governance data supports them. DentaSmart does not publish a fixed response or correction timeline.</p>
  <p><a href="mailto:support@dentasmart.ai">Contact DentaSmart Support</a> | <a href="/editorial-policy">Editorial Policy</a></p>
</article>`,
    "/ai-use-disclosure": `
<article>
  <h1>AI Use Disclosure</h1>
  <p>Your Personal AI Dentist uses AI for mouth-photo and supported X-ray analysis. Reports can include findings, treatment considerations, suggested timelines, risk assessments and an Oral Health Score, depending on the service and available information. Licensed dentists review and approve every AI-generated assessment report before delivery.</p>
  <h2>Talk to Dr. Din</h2>
  <p>Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Individual chat answers are AI-generated and are not individually reviewed by dentists. The app does not replace an in-person dental examination or hands-on treatment.</p>
  <h2>Editorial use</h2>
  <p>Website articles provide general oral health information and do not replace diagnosis or treatment by a licensed professional. AI-generated blog content is saved as a draft and is not automatically published. Editorial AI assistance does not itself constitute clinical review.</p>
  <p><a href="/editorial-policy">Editorial Policy</a> | <a href="/product-facts">Product Facts</a></p>
</article>`,
    "/product-facts": `
<article>
  <h1>Product Facts</h1>
  <p>DentaSmart is available on iOS and Android. Free Quick Check is unlimited and accepts supported mouth photos, supported X-rays, or both. Mouth photos do not require an X-ray. Free X-ray results show a reduced subset of eligible finding data; Full Quick Check unlocks full eligible X-ray insights for one case. Full Quick Check, Treatment Plan Review, and Complete Care are paid services.</p>
  <h2>Verified pricing</h2>
  <ul><li>Free Quick Check: $0, unlimited checks</li><li>Full Quick Check: $19.99 per case</li><li>Treatment Plan Review: $29.99 per case</li><li>Complete Care: $74.99/year individual or $149.99/year family, up to four total members including the primary user</li><li>Additional family members: $19.99/year after the included four total members</li></ul>
  <p>Your Personal AI Dentist analyzes submitted mouth photos, supported dental X-rays, symptoms and records. Reports can include an Oral Health Score, risk assessments, treatment considerations, priorities and suggested timelines, based on your service and submitted information. Every AI-generated report is reviewed and approved by licensed dentists before delivery. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Individual chat answers are AI-generated and are not individually reviewed by dentists. DentaSmart does not replace an in-person dental examination or hands-on treatment.</p>
  <p><a href="/pricing">View Pricing</a> | <a href="/download">Download DentaSmart</a> | <a href="/features">See Features</a></p>
</article>`,
    "/instant-scan": `
<article>
  <h1>Understand your mouth photos and dental X-rays.</h1>
  <p>Upload supported mouth photos or dental X-rays for analysis through your selected DentaSmart service. Review findings and treatment considerations based on the available information. Every generated report is reviewed and approved by licensed dentists before delivery. Free X-ray results show a reduced subset of eligible findings; Full Quick Check unlocks full eligible X-ray insights for one case.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/pricing">View Service Pricing</a> | <a href="/photo-guide">Photo Guide</a></p>
</article>`,
    "/photo-guide": `
<article>
  <h1>Photo Guide: How to Take the Best Dental Photos</h1>
  <p>Learn how to take clear, well-lit mouth photos for supported DentaSmart services. Follow practical tips for lighting, angles, and what to capture.</p>
  <p><a href="/pricing">View Service Pricing</a> | <a href="/download">Download DentaSmart</a> | <a href="/how-it-works">How It Works</a></p>
</article>`,
    "/oral-health-hub": generateOralHealthHubContent(),
    "/oral-health-hub/conditions": `
<article>
  <h1>Something wrong with your teeth? Learn what to watch for.</h1>
</article>`,
    "/oral-health-hub/symptoms": `
<article>
  <h1>What is your mouth trying to tell you?</h1>
</article>`,
    "/privacy-policy": `
<article>
  <h1>Privacy Policy</h1>
</article>`,
    "/terms-of-service": `
<article>
  <h1>Terms and Conditions</h1>
</article>`,
    "/vs/dental-com": `
<article>
  <h1>DentaSmart vs Dental.com: How Should You Compare Them?</h1>
</article>`,
    "/vs/dentistry-one": `
<article>
  <h1>DentaSmart vs Dentistry.One: How Should You Compare Them?</h1>
</article>`,
    "/symptom-quiz": `
<article>
  <h1>Dental Symptom Quiz: Check Your Oral Health</h1>
  <p>Use DentaSmart's free dental symptom quiz to organize what you are experiencing and review general oral-health guidance. It does not diagnose the cause of discomfort. Seek professional care for severe, worsening, or urgent symptoms.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/symptoms">Browse Symptoms</a> | <a href="/conditions">Dental Conditions</a></p>
</article>`,
    "/find-a-dentist": `
<article>
  <h1>Find a Dentist Near You</h1>
  <p>Find a trusted dentist near you with DentaSmart's dentist finder. Search by location, specialty, and insurance acceptance. Get the care you need from a provider you can trust.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/guides/dental-visit-guide">Dental Visit Guide</a></p>
</article>`,
    "/answers": `
<article>
  <h1>Dental Answers: Dental Q&amp;A</h1>
  <p>Review general information about dental symptoms, treatments, costs, and oral health, and prepare questions for your dentist.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/oral-health-hub">Oral Health Hub</a> | <a href="/symptom-quiz">Symptom Quiz</a></p>
</article>`,
    "/stories": `
<article>
  <h1>Ways to Use DentaSmart</h1>
  <p>Explore product-use examples for Free Quick Check, Full Quick Check, Treatment Plan Review, or ongoing Complete Care monitoring. These examples are not customer testimonials. DentaSmart analyzes supported mouth photos, dental X-rays, and records, with Dr. Din AI conversations about reports and history. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/how-it-works">How It Works</a> | <a href="/pricing">View Pricing</a></p>
</article>`,
    "/conditions": `
<article>
  <h1>Dental Conditions Guide: Common Oral Health Issues</h1>
  <p>Learn about common dental conditions including toothaches, cavities, gum disease, wisdom teeth pain, and more. Get clear explanations and know when to see a dentist.</p>
  <nav>
    <ul>
      <li><a href="/conditions/toothache">Toothache</a></li>
      <li><a href="/conditions/cavities">Cavities</a></li>
      <li><a href="/conditions/gum-disease">Gum Disease</a></li>
      <li><a href="/conditions/wisdom-teeth-pain">Wisdom Teeth Pain</a></li>
      <li><a href="/conditions/sensitive-teeth">Sensitive Teeth</a></li>
      <li><a href="/conditions/cracked-tooth">Cracked Tooth</a></li>
      <li><a href="/conditions/dental-abscess">Dental Abscess</a></li>
      <li><a href="/conditions/root-canal">Root Canal</a></li>
      <li><a href="/conditions/dental-crown">Dental Crown</a></li>
      <li><a href="/conditions/teeth-grinding">Teeth Grinding</a></li>
      <li><a href="/conditions/dental-implants">Dental Implants</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/symptoms">Symptoms Checker</a> | <a href="/treatments">Treatment Guides</a></p>
</article>`,
    "/symptoms": `
<article>
  <h1>Dental Symptoms Checker: Identify Your Oral Health Issues</h1>
  <p>Browse common dental symptoms like tooth pain, bleeding gums, jaw pain, and more. Learn what they mean and when to see a dentist.</p>
  <nav>
    <ul>
      <li><a href="/symptoms/tooth-pain-when-biting">Tooth Pain When Biting</a></li>
      <li><a href="/symptoms/bleeding-gums">Bleeding Gums</a></li>
      <li><a href="/symptoms/tooth-sensitivity">Tooth Sensitivity</a></li>
      <li><a href="/symptoms/jaw-pain">Jaw Pain</a></li>
      <li><a href="/symptoms/bad-breath">Bad Breath</a></li>
      <li><a href="/symptoms/swollen-gums">Swollen Gums</a></li>
      <li><a href="/symptoms/loose-tooth">Loose Tooth</a></li>
      <li><a href="/symptoms/dry-mouth">Dry Mouth</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/symptom-quiz">Take the Symptom Quiz</a> | <a href="/conditions">Dental Conditions</a></p>
</article>`,
    "/dental-costs": `
<article>
  <h1>Dental Costs Guide: How Much Do Dental Procedures Cost?</h1>
  <p>Find out how much common dental procedures cost, from cleanings to implants. Compare prices with and without insurance and learn how to save.</p>
  <nav>
    <ul>
      <li><a href="/dental-costs/root-canal-cost">Root Canal Cost</a></li>
      <li><a href="/dental-costs/dental-implant-cost">Dental Implant Cost</a></li>
      <li><a href="/dental-costs/braces-cost">Braces Cost</a></li>
      <li><a href="/dental-costs/veneers-cost">Veneers Cost</a></li>
      <li><a href="/dental-costs/wisdom-teeth-removal-cost">Wisdom Teeth Removal Cost</a></li>
      <li><a href="/dental-costs/dental-crown-cost">Dental Crown Cost</a></li>
      <li><a href="/dental-costs/dental-cleaning-cost">Dental Cleaning Cost</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/treatments">Treatment Guides</a> | <a href="/pricing">DentaSmart Pricing</a></p>
</article>`,
    "/treatments": `
<article>
  <h1>Dental Treatment Guides: What to Expect</h1>
  <p>Learn about common dental treatments including root canals, implants, crowns, and more. Understand what to expect, recovery time, and costs.</p>
  <nav>
    <ul>
      <li><a href="/treatments/root-canal-procedure">Root Canal</a></li>
      <li><a href="/treatments/dental-implant-procedure">Dental Implants</a></li>
      <li><a href="/treatments/dental-crown-procedure">Dental Crowns</a></li>
      <li><a href="/treatments/braces-treatment">Braces</a></li>
      <li><a href="/treatments/teeth-whitening-procedure">Teeth Whitening</a></li>
      <li><a href="/treatments/veneers-procedure">Veneers</a></li>
      <li><a href="/treatments/wisdom-teeth-removal">Wisdom Teeth Removal</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/dental-costs">Cost Guides</a> | <a href="/comparisons">Compare Treatments</a></p>
</article>`,
    "/comparisons": `
<article>
  <h1>Dental Comparisons: Side-by-Side Treatment Guides</h1>
  <p>Compare popular dental treatments side by side. Braces vs Invisalign, implants vs dentures, crowns vs veneers, and more. Make informed decisions about your dental care.</p>
  <nav>
    <ul>
      <li><a href="/comparisons/braces-vs-invisalign">Braces vs Invisalign</a></li>
      <li><a href="/comparisons/dental-implants-vs-dentures">Implants vs Dentures</a></li>
      <li><a href="/comparisons/crown-vs-veneer">Crown vs Veneer</a></li>
      <li><a href="/comparisons/electric-vs-manual-toothbrush">Electric vs Manual Toothbrush</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/treatments">Treatment Guides</a> | <a href="/dental-costs">Cost Guides</a></p>
</article>`,
    "/guides": `
<article>
  <h1>Oral Health Guides: Expert Dental Care Tips</h1>
  <p>Browse DentaSmart's expert oral health guides covering brushing, flossing, dental visits, affordable care, second opinions, and more. Practical advice for better dental health.</p>
  <nav>
    <ul>
      <li><a href="/guides/brushing-guide">Brushing Guide</a></li>
      <li><a href="/guides/flossing-guide">Flossing Guide</a></li>
      <li><a href="/guides/dental-visit-guide">Dental Visit Guide</a></li>
      <li><a href="/guides/affordable-dental-care">Affordable Dental Care</a></li>
      <li><a href="/guides/when-to-get-dental-second-opinion">When to Get a Second Opinion</a></li>
      <li><a href="/guides/preventing-expensive-dental-problems">Preventing Expensive Problems</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/oral-health-hub">Oral Health Hub</a> | <a href="/conditions">Dental Conditions</a></p>
</article>`,
    "/life-stages": `
<article>
  <h1>Dental Care by Life Stage: Baby to Senior Guide</h1>
  <p>Dental care needs change as you age. Browse our life-stage guides for babies, children, teens, pregnant women, and seniors.</p>
  <nav>
    <ul>
      <li><a href="/life-stages/baby-teething-guide">Baby Teething</a></li>
      <li><a href="/life-stages/childrens-dental-health">Children's Dental Health</a></li>
      <li><a href="/life-stages/teen-braces-guide">Teen Braces</a></li>
      <li><a href="/life-stages/pregnancy-dental-care">Pregnancy Dental Care</a></li>
      <li><a href="/life-stages/senior-dental-care">Senior Dental Care</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/guides">Oral Health Guides</a></p>
</article>`,
    "/dental-emergencies": `
<article>
  <h1>Dental Emergencies: What to Do & When to Get Help</h1>
  <p>Know what to do in a dental emergency. Quick guides for knocked-out teeth, broken teeth, severe toothaches, and dental abscesses.</p>
  <nav>
    <ul>
      <li><a href="/dental-emergencies/knocked-out-tooth">Knocked Out Tooth</a></li>
      <li><a href="/dental-emergencies/broken-tooth">Broken Tooth</a></li>
      <li><a href="/dental-emergencies/severe-toothache">Severe Toothache</a></li>
      <li><a href="/dental-emergencies/dental-abscess">Dental Abscess</a></li>
      <li><a href="/dental-emergencies/dental-emergency-guide">Emergency Guide</a></li>
    </ul>
  </nav>
  <p><a href="/find-a-dentist">Find a Dentist</a> | <a href="/download">Download DentaSmart</a></p>
</article>`,
    "/sms-consent": `
<article>
  <h1>SMS Communication Preferences</h1>
  <p>Choose whether to receive DentaSmart customer care-related or one-on-one communication messages.</p>
  <h2>Your choice</h2>
  <p>By clicking here you consent to receive sms customer care-related or one-on-one communication messages from DentaSmart. Message frequency may vary. Standard Message and Data Rates may apply. Reply STOP to opt out. Reply Help for help. <a href="https://dentasmart.ai/privacy-policy/">https://dentasmart.ai/privacy-policy/</a> <a href="https://dentasmart.ai/terms-of-service/">https://dentasmart.ai/terms-of-service/</a>.</p>
</article>`,
    "/lifestyle": `
<article>
  <h1>Lifestyle & Oral Health: How Habits Affect Your Teeth</h1>
  <p>Learn how lifestyle choices like smoking, diet, diabetes, and sports affect your oral health. Practical tips for protecting your smile.</p>
  <nav>
    <ul>
      <li><a href="/lifestyle/smoking-and-oral-health">Smoking & Oral Health</a></li>
      <li><a href="/lifestyle/diabetes-and-dental-care">Diabetes & Dental Care</a></li>
      <li><a href="/lifestyle/diet-and-teeth">Diet & Your Teeth</a></li>
      <li><a href="/lifestyle/sports-mouthguards">Sports Mouthguards</a></li>
      <li><a href="/lifestyle/oral-piercing-risks">Oral Piercing Risks</a></li>
    </ul>
  </nav>
  <p><a href="/download">Download DentaSmart</a> | <a href="/guides">Oral Health Guides</a></p>
</article>`,
  };
  return pages[path] || null;
}

// ─── Blog post content from DB ───────────────────────────────────────
let blogContentCache: Map<string, string> = new Map();
let blogContentCacheTime = 0;
const BLOG_CONTENT_CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function refreshBlogContentCache(): Promise<void> {
  try {
    const result = await listBlogPosts({ publishedOnly: true, limit: 1000 });
    const newCache = new Map<string, string>();
    for (const post of result.posts) {
      const path = `/oral-health-hub/${post.slug}`;
      const title = post.title || post.slug.replace(/-/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
      // Extract first 500 chars of content as plain text for SSR
      let excerpt = "";
      if ((post as any).content) {
        excerpt = (post as any).content
          .replace(/<[^>]+>/g, '') // strip HTML
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 500);
      }
      newCache.set(path, `
<article>
  <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/oral-health-hub">Oral Health Hub</a> &gt; ${title}</nav>
  <h1>${title}</h1>
  <p>${excerpt || `Read about ${title} on DentaSmart's Oral Health Hub. Expert dental health information and guidance to help you understand your oral health.`}</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/oral-health-hub">Browse All Articles</a> | <a href="/symptom-quiz">Take the Symptom Quiz</a></p>
</article>`);
    }
    blogContentCache = newCache;
    blogContentCacheTime = Date.now();
  } catch (e) {
    console.error("[SSRContent] Failed to refresh blog content cache:", e);
  }
}

// ─── Main resolver ───────────────────────────────────────────────────
export async function resolveSSRContent(urlPath: string): Promise<SSRContent | null> {
  const cleanPath = urlPath.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";

  // Exact regional owners only; unknown U.S. paths get no fallback or DB lookup.
  if (isUsBenefitsPath(cleanPath)) {
    const html = generateUsPageContent(cleanPath);
    return html ? { html } : null;
  }

  // Homepage
  if (cleanPath === "/") {
    return { html: generateHomepageContent() };
  }

  // Static pages
  const staticContent = generateStaticPageContent(cleanPath);
  if (staticContent) {
    return { html: staticContent };
  }

  // Condition pages
  if (cleanPath.startsWith("/conditions/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/conditions/", "");
    if (slug) return { html: generateConditionContent(slug) };
  }

  // Symptom pages
  if (cleanPath.startsWith("/symptoms/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/symptoms/", "");
    if (slug) return { html: generateSymptomContent(slug) };
  }

  // Cost pages
  if (cleanPath.startsWith("/dental-costs/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/dental-costs/", "");
    if (slug) return { html: generateCostContent(slug) };
  }

  // Treatment pages
  if (cleanPath.startsWith("/treatments/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/treatments/", "");
    if (slug) return { html: generateTreatmentContent(slug) };
  }

  // Comparison pages
  if (cleanPath.startsWith("/comparisons/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/comparisons/", "");
    if (slug) return { html: generateComparisonContent(slug) };
  }
  if (cleanPath.startsWith("/compare/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/compare/", "");
    if (slug) return { html: generateComparisonContent(slug) };
  }

  // Guide pages
  if (cleanPath.startsWith("/guides/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/guides/", "");
    if (slug) return { html: generateGuideContent(slug) };
  }

  // Life stage pages
  if (cleanPath.startsWith("/life-stages/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/life-stages/", "");
    if (slug) return { html: generateLifeStageContent(slug) };
  }

  // Emergency pages
  if (cleanPath.startsWith("/dental-emergencies/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/dental-emergencies/", "");
    if (slug) return { html: generateEmergencyContent(slug) };
  }

  // Lifestyle pages
  if (cleanPath.startsWith("/lifestyle/")) {
    if (!isSourceControlledSsrPath(cleanPath)) return null;
    const slug = cleanPath.replace("/lifestyle/", "");
    if (slug) return { html: generateLifestyleContent(slug) };
  }

  // Blog posts (from DB)
  if (cleanPath.startsWith("/oral-health-hub/")) {
    const subPath = cleanPath.replace("/oral-health-hub/", "");
    // Skip hub landing pages (already handled as static)
    if (subPath && !["affordability", "second-opinion", "prevention", "conditions", "symptoms"].includes(subPath)) {
      if (Date.now() - blogContentCacheTime > BLOG_CONTENT_CACHE_TTL) {
        await refreshBlogContentCache();
      }
      const blogContent = blogContentCache.get(cleanPath);
      if (blogContent) return { html: blogContent };
      // Do not synthesize health content for an unknown, unavailable, or unpublished blog slug.
      return null;
    }
  }

  // Hub landing pages
  if (cleanPath === "/oral-health-hub/affordability") {
    return { html: `
<article>
  <h1>Affordable Dental Care Hub</h1>
  <p>Explore resources for affordable dental care. Find tips on saving money, insurance alternatives, and low-cost dental options near you.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/dental-costs">Cost Guides</a> | <a href="/guides/affordable-dental-care">Affordable Care Guide</a></p>
</article>` };
  }
  if (cleanPath === "/oral-health-hub/second-opinion") {
    return { html: `
<article>
  <h1>Dental Second Opinion Hub</h1>
  <p>A clinical second opinion comes from another licensed dentist. Browse these resources to prepare questions and understand how to seek one when appropriate.</p>
  <p>DentaSmart's Treatment Plan Review analyzes a dentist-provided plan, quote, and supporting records to explain treatment considerations, priorities, possible alternatives, and questions to discuss based on the available information. Every generated report is reviewed and approved by licensed dentists before delivery.</p>
  <p><a href="/pricing#treatment-plan-review">View Treatment Plan Review</a> | <a href="/guides/when-to-get-dental-second-opinion">Second Opinion Guide</a></p>
</article>` };
  }
  if (cleanPath === "/oral-health-hub/prevention") {
    return { html: `
<article>
  <h1>Dental Prevention Hub</h1>
  <p>Prevention is the best dental care. Browse guides on brushing, flossing, diet, and habits that keep your teeth and gums healthy.</p>
  <p><a href="/download">Download DentaSmart</a> | <a href="/guides">Oral Health Guides</a></p>
</article>` };
  }

  return null;
}
