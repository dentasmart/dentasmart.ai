import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Smartphone, Download, Camera, FileCheck2, Search, ClipboardList, CreditCard, Users, MessageSquare, Scale, LogIn, BookOpen, type LucideIcon } from "lucide-react";
import { app } from "@shared/facts";
import { US_PAGE_CONTENT, US_DOWNLOAD_DETAILS } from "@shared/usPageContent";
import { isUsCustomerPath, US_CUSTOMER_GROUPS, US_PARTNER_GROUPS } from "@shared/usPartnerPages";
import UsCostComparison from "./UsCostComparison";
import {
  getUsPage,
  US_APP_ONLY_OFFERS,
  US_BENEFITS_LOGIN_URL,
  US_BENEFIT_OFFERS,
  US_CORE_FAQS,
  US_DIGITAL_BENEFITS,
  US_INCLUDED_SERVICES,
  US_HOLIDAY_OFFER,
  US_NETWORK_NAME,
  US_PLAN_DISCLOSURE,
  US_PLAN_ELIGIBILITY,
  US_PLAN_SAVINGS,
  US_PLAN_SAVINGS_QUALIFIER,
} from "@shared/usBenefits";
import {
  US_NETWORK_CARE_CATEGORIES, US_NETWORK_USE_STEPS, US_NETWORK_PRICING_FAQS,
  US_NETWORK_SAMPLE_FEES, US_NETWORK_SAMPLE_CAPTION, US_NETWORK_SAMPLE_INTRO,
  US_NETWORK_SAMPLE_METHOD, US_NETWORK_SAMPLE_LIMIT, formatNetworkFee,
} from "@shared/usNetworkPricing";
import UsNavigation from "@/components/us/UsNavigation";
import UsFooter from "@/components/us/UsFooter";
import SEO from "@/components/SEO";
import { rememberUsJourney, US_GLOBAL_APP_HREF } from "@/lib/usSiteContext";
import "./us-experience.css";

type PageContent = (typeof US_PAGE_CONTENT)[string];
type BenefitOffer = (typeof US_BENEFIT_OFFERS)[number];

function Action({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  const className = `us-button${secondary ? " us-button-outline" : ""}`;
  const label = <>{children}<ArrowRight size={18} aria-hidden="true" /></>;
  return href.startsWith("https://") || href.includes("#") ? <a href={href} className={className}>{label}</a> : <Link href={href} className={className}>{label}</Link>;
}

function SectionHeading({ eyebrow, title, titleId, children }: { eyebrow?: string; title: string; titleId?: string; children?: ReactNode }) {
  return <div className="us-section-heading">{eyebrow && <p className="us-eyebrow">{eyebrow}</p>}<h2 id={titleId}>{title}</h2>{children && <div className="us-section-intro">{children}</div>}</div>;
}

function SafetyNote() {
  return <aside className="us-safety"><p><strong>Don’t wait on an app for urgent symptoms.</strong> Seek prompt dental or medical care for urgent or worsening symptoms, and emergency care for severe symptoms. App reports are informational and do not replace an in-person dental examination.</p></aside>;
}

function FaqList({ items }: { items: readonly { question: string; answer: string }[] }) {
  return <div className="us-faq-list">{items.map((faq, index) => <details key={faq.question} className="us-faq" open={index === 0}><summary>{faq.question}<ChevronDown size={20} aria-hidden="true" /></summary><p>{faq.answer}</p></details>)}</div>;
}

function SavingsNote() {
  return <div className="us-savings-note"><p>{US_PLAN_SAVINGS}</p><p className="us-small">{US_PLAN_SAVINGS_QUALIFIER}</p></div>;
}

function PlanCta({ supporting = false }: { supporting?: boolean }) {
  return <div className="us-plan-cta"><div className="us-actions"><Action href="/us/pricing/">Explore Dental Benefits Plan</Action>{supporting && <Action href={US_GLOBAL_APP_HREF} secondary>Explore Personal AI Dentist</Action>}</div></div>;
}

function OfferDetails({ offer, compact = false }: { offer: BenefitOffer; compact?: boolean }) {
  if (compact) return <><p className="us-price"><span>{offer.price}</span><span className="us-price-cadence">{offer.cadence}</span></p><div className="us-compact-price-terms"><p className="us-offer-commitment">{offer.commitment}</p>{offer.id.endsWith("monthly") && <p>{offer.total}</p>}<p className="us-offer-members">{offer.members}</p></div></>;
  return <><div className="us-offer-heading"><h3>{offer.label}</h3><span>{offer.id.endsWith("monthly") ? "Monthly" : "Yearly"}</span></div>
    <p className="us-price"><span>{offer.price}</span><span className="us-price-cadence">{offer.cadence}</span></p>
    <p className="us-offer-commitment">{offer.commitment}</p><p>{offer.total}</p><p className="us-offer-members">{offer.members}</p></>;
}

function PriceOffers({ compact = false }: { compact?: boolean }) {
  const id = useId();
  const [size, setSize] = useState<"individual" | "family">("individual");
  const [billing, setBilling] = useState<"monthly" | "annual">("annual");
  const offer = US_BENEFIT_OFFERS.find(item => item.id === `${size}-${billing}`)!;
  return <div className={`us-benefit-selector${compact ? " us-benefit-selector-compact" : ""}`}>
    <div className="us-price-controls"><fieldset><legend>Who is it for?</legend><div className="us-segmented">{(["individual", "family"] as const).map(value => <label key={value}><input type="radio" name={`benefit-size-${id}`} value={value} checked={size === value} onChange={() => setSize(value)} /><span>{value === "individual" ? "Individual" : "Family"}</span></label>)}</div></fieldset>
      <fieldset><legend>How will you pay?</legend><div className="us-segmented">{(["monthly", "annual"] as const).map(value => <label key={value}><input type="radio" name={`benefit-billing-${id}`} value={value} checked={billing === value} onChange={() => setBilling(value)} /><span>{value === "monthly" ? "Monthly" : "Yearly"}</span></label>)}</div></fieldset></div>
    <div className="us-selected-price" aria-live="polite" aria-atomic="true"><OfferDetails offer={offer} compact={compact} /></div>
    <Action href={compact ? US_BENEFITS_LOGIN_URL : "/us/pricing/"}>{compact ? "Buy Benefits Plan" : "Explore Dental Benefits Plan"}</Action><p className="us-small us-selection-note">{compact ? "Confirm your final selection after sign-in. Treatment is paid separately." : "Review included benefits and prices on the U.S. pricing page before continuing to login. Dental treatment is paid separately."}</p>
  </div>;
}

function HolidayOffer() {
  return <aside className="us-holiday-offer" aria-label="Holiday enrollment offer">
    <strong className="us-holiday-label">Holiday Offer:</strong>
    <p>For enrollments by <time dateTime={US_HOLIDAY_OFFER.deadlineDate}>{US_HOLIDAY_OFFER.deadline}</time>, use <strong className="us-holiday-code">{US_HOLIDAY_OFFER.code}</strong> for <strong>{US_HOLIDAY_OFFER.discount}</strong> off the first year.</p>
  </aside>;
}

function PricingChoices() {
  return <div className="us-pricing-choice-row" id="benefit-membership"><article className="us-pricing-choice us-pricing-choice-featured us-benefits-lead">
    <div className="us-benefits-lead-copy"><h2>DentaSmart Benefits Plan</h2><p className="us-product-pair">Personal AI Dentist <span aria-hidden="true">+</span> Nationwide Discounted Dental Network with 90,000+ dentists</p>
      <p className="us-spaced">All three digital assessments are unlimited while your membership is active.</p>
      <ul className="us-check-list"><li><Check size={18} aria-hidden="true" /><span>Quick Check for mouth-photo and X-ray analysis</span></li><li><Check size={18} aria-hidden="true" /><span>Treatment Plan Review for a second look at proposed care</span></li><li><Check size={18} aria-hidden="true" /><span>Complete Oral Health Checkup for a guided assessment</span></li></ul>
      <p className="us-small">Plus unlimited Dr. Din, Oral Health Score tracking and dental history. iOS and Android.</p>
      <p className="us-small us-hero-network-summary">Dental network: reduced fees for checkups, cleanings, fillings, crowns, root canals, dentures and more. Treatment is paid separately.</p>
      <div className="us-hero-detail-links"><a className="us-text-link" href="#compare-inclusions">See everything included <ArrowRight size={16} aria-hidden="true" /></a><a className="us-text-link" href="#network-benefits">See dental network benefits <ArrowRight size={16} aria-hidden="true" /></a></div>
    </div><div className="us-benefits-lead-price"><PriceOffers compact /><p className="us-small us-pricing-boundary">U.S. dental discount membership, not insurance. <Link href="/us/faqs/">Availability and FAQs</Link></p></div>
  </article></div>;
}

const appScreens = {
  quick: {
    src: "/manus-storage/dentasmart-app-free-quick-check_303190e3.webp",
    width: 828, height: 1792,
    title: "Photo guidance in Quick Check",
    alt: "DentaSmart Quick Check screen with example mouth photos and an optional complaints field",
    caption: "The photo views are examples, not six required photos. Use at least one valid mouth photo or supported X-ray. Complaints are optional.",
  },
  report: {
    src: "/manus-storage/public/dentasmart-ai-report-sections-20261208_19803ba1.webp",
    width: 852, height: 1846,
    title: "Find your way around a report",
    alt: "DentaSmart AI Report sections with X-rays and Mouth Photo Analysis, treatment considerations, maintenance, Oral Health Score and other section links",
    caption: "This screen shows report navigation, not a patient’s results. The available details depend on the assessment and the evidence you submit.",
  },
  xray: {
    src: "/manus-storage/public/dentasmart-app-xray-analysis_f7d36a9f.webp",
    width: 1170, height: 2532,
    title: "See the X-ray view in a report",
    alt: "Example DentaSmart AI Report X-ray view with image overlays and listed existing-treatment findings",
    caption: "Example X-ray report view, not your results. DentaSmart analyzes submitted X-rays; every AI-generated report is reviewed and approved by licensed dentists before delivery.",
  },
  membership: {
    src: "/manus-storage/public/dentasmart-benefits-individual-monthly-20261212_1dd4c02b.jpeg",
    width: 738, height: 1600,
    title: "Individual Benefits Plan, paid monthly",
    alt: "DentaSmart app with Individual and Monthly selected at $15 per month, $180 for 12 months of use",
    caption: "Individual is $15/month. $180 illustrates 12 months of use, not a 12-month commitment. Dental treatment is paid separately. Discounts vary by provider, location and procedure.",
  },
  agreements: {
    src: "/manus-storage/public/dentasmart-benefits-agreements_c6379c28.webp",
    width: 1170, height: 2532,
    title: "Read the agreements before paying",
    alt: "DentaSmart app agreement screen with unchecked disclosure, membership agreement and terms checkboxes",
    caption: "An app agreement screen, not web checkout. Start your purchase through the website’s DentaSmart login and review the terms in your account.",
  },
  providers: {
    src: "/manus-storage/public/dentasmart-benefits-provider-search_4122e5d0.webp",
    width: 1170, height: 2532,
    title: "Find dentist details in the app",
    alt: "DentaSmart app provider-directory example with office details, fee-schedule, call and directions controls",
    caption: "Directory example, not live search results. Confirm participation and fees. Discounts vary by provider, location and procedure.",
  },
  member: {
    src: "/manus-storage/public/dentasmart-benefits-member-details_c5a48b72.webp",
    width: 739, height: 1600,
    title: "Keep your membership details handy",
    alt: "DentaSmart Benefits Plan app example showing a digital member card and links to providers and agreements",
    caption: "Sample member details. Names, numbers and dates are illustrative, not a live membership. Confirm enrollment before use.",
  },
} as const;

type ScreenKey = keyof typeof appScreens;
function ScreenFigure({ screenKey, eager = false }: { screenKey: ScreenKey; eager?: boolean }) {
  const screen = appScreens[screenKey];
  return <figure className="us-app-screen" data-us-screen={screenKey}>
    <a className="us-screen-link" href={screen.src} target="_blank" rel="noopener noreferrer" aria-label={`View ${screen.title.toLowerCase()} at full size (opens a new tab)`}>
      <img src={screen.src} alt={screen.alt} width={screen.width} height={screen.height} loading={eager ? "eager" : "lazy"} decoding="async" />
    </a>
    <figcaption><span>{screen.title}<ArrowUpRight size={15} aria-hidden="true" /></span><p>{screen.caption}</p></figcaption>
  </figure>;
}

function AppVisual({ path, visualRole }: { path: string; visualRole: string }) {
  // Source screens explain supported actions, not a patient result or live enrollment.
  const screens: ScreenKey[] = path === "/us" ? ["membership", "xray"]
    : path === "/us/benefit-plan" ? ["membership", "member"]
    : path === "/us/find-a-dentist" ? ["providers"]
    : path === "/us/how-it-works" ? ["member"]
    : path === "/us/join" || path === "/us/faqs" ? ["agreements"]
    : path === "/us/download" ? ["quick"]
    : path === "/us/affordable-dental-care" || path.includes("dentists-dsos") || visualRole.toLowerCase().includes("report") && !path.startsWith("/us/partners") ? ["report"]
    : ["membership"];
  return <div className={`us-app-visual us-app-visual-${screens.length > 1 ? "pair" : "single"}`}>{screens.map(screenKey => <ScreenFigure key={screenKey} screenKey={screenKey} eager />)}</div>;
}

const contextScreens: Record<string, { title: string; screens: ScreenKey[] }> = {
  "/us": { title: "Keep the card and dentist details together.", screens: ["member", "providers"] },
  "/us/benefit-plan": { title: "Find dentist details and read your agreements.", screens: ["providers", "agreements"] },
  "/us/pricing": { title: "Review the membership and agreements.", screens: ["membership", "agreements"] },
  "/us/how-it-works": { title: "Prepare your images and read the agreements.", screens: ["quick", "agreements"] },
  "/us/join": { title: "See what you choose and use after purchase.", screens: ["membership", "member"] },
};
function ContextScreens({ path }: { path: string }) {
  const group = contextScreens[path];
  if (!group) return null;
  return <section className="us-section us-wrap us-screen-section" aria-labelledby="us-app-screens-title">
    <SectionHeading eyebrow="Inside the app" titleId="us-app-screens-title" title={group.title}><p>These are app screens, not live account details. Select a screen to view it at full size. Download the app for iOS or Android to check participating dentists before joining. Explore the Benefits Plan on U.S. pricing, then buy through DentaSmart login on the website.</p></SectionHeading>
    <div className="us-context-screens">{group.screens.map(screenKey => <ScreenFigure key={screenKey} screenKey={screenKey} />)}</div>
  </section>;
}

function AssessmentDetail({ index }: { index: number }) {
  if (index === 0) return <div className="us-step-detail"><p>Each assessment needs at least one valid mouth photo or supported dental X-ray. Either alone can be enough; you may supply both. A six-photo set or an X-ray is not required.</p><p>Supported X-rays include panoramic/OPG, bitewing and periapical images. A proposed treatment plan, quote or estimate is optional for Treatment Plan Review and is not enough on its own.</p></div>;
  if (index === 1) return <div className="us-step-detail"><p>Quick Check complaints are optional. Complete Oral Health Checkup history and self-examination are optional, but its AI follow-up questions are required. Stop any self-test if it hurts; you can say you cannot perform it.</p><p>A new treatment plan received after a Treatment Plan Review report is generated needs a new review. It does not update the old report automatically.</p></div>;
  return <div className="us-step-detail"><p>A licensed dentist reviews and approves the AI image/X-ray findings, score, risk assessment and report before release. The displayed 5–60 minutes is an estimate, not a guaranteed delivery time.</p><p>Read the report, ask Dr. Din about it, then decide on care with your treating dentist. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din replies are AI-generated and not individually dentist-reviewed. A score of 100 does not mean the whole mouth is disease-free. A report flag does not prove a dentist is wrong or treatment is unnecessary.</p></div>;
}

function stepIcon(title: string): LucideIcon {
  if (/download|use the app/i.test(title)) return Smartphone;
  if (/mouth photo|image|x-ray/i.test(title)) return Camera;
  if (/login/i.test(title)) return LogIn;
  if (/report|reviewed/i.test(title)) return FileCheck2;
  if (/dentist|participating|check care|care and fees/i.test(title)) return Search;
  if (/compare|cost|estimates/i.test(title)) return Scale;
  if (/audience|group|client/i.test(title)) return Users;
  if (/discuss|ask|agree|rules/i.test(title)) return MessageSquare;
  if (/answer|records/i.test(title)) return BookOpen;
  if (/membership|plan|enrollment/i.test(title)) return CreditCard;
  return ClipboardList;
}

function StepSymbol({ icon: Icon }: { icon: LucideIcon }) {
  return <span className="us-step-symbol" aria-hidden="true"><Icon size={38} strokeWidth={1.6} /></span>;
}

function DownloadStepVisual({ index }: { index: number }) {
  if (index === 0) return <div className="us-step-download-visual" aria-hidden="true"><Smartphone size={86} strokeWidth={1.4} /><Download size={32} /><span>iOS · Android</span></div>;
  return <div className="us-step-preview"><ScreenFigure screenKey={index === 1 ? "quick" : "report"} /></div>;
}

function ThreeSteps({ content, path }: { content: PageContent; path: string }) {
  const isDownload = path === "/us/download";
  return <section className={`us-section us-process-band${isDownload ? " us-download-process" : ""}`} aria-labelledby="us-process-title"><div className="us-wrap">
    <SectionHeading eyebrow="Your next steps" titleId="us-process-title" title={isDownload ? "Start Free Quick Check in three steps" : path === "/us/how-it-works" ? "Check care, choose online, then use the app" : path === "/us/join" ? "Choose, review, then use the app after purchase" : "Take it one step at a time"} />
    <ol className="us-process-steps">{content.steps.map((step, index) => <li key={step.title}><div className="us-step-heading"><span className="us-step-number" aria-hidden="true">{index + 1}</span>{!isDownload && <StepSymbol icon={stepIcon(step.title)} />}</div><h3>{step.title}</h3><p>{step.text}</p>{isDownload && <DownloadStepVisual index={index} />}</li>)}</ol>
  </div></section>;
}

function DigitalBenefits() {
  return <div className="us-card us-inclusions"><h3>Included digital benefits while active</h3><ul className="us-check-list">{US_DIGITAL_BENEFITS.map((benefit) => <li key={benefit}><Check size={18} aria-hidden="true" /><span>{benefit}</span></li>)}</ul><p className="us-small">Assessment reports are dentist-reviewed before delivery. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din replies are AI-generated and not individually dentist-reviewed. Unlimited digital assessments do not mean unlimited in-person treatment.</p></div>;
}

function PlanUse() {
  return <section className="us-section us-wrap us-split" id="using-your-membership"><SectionHeading eyebrow="At the dental office" title="You pay the office for care."><p>The membership gives access to discounted fees at participating dentists. It does not prepay treatment, pay claims or reimburse a bill.</p></SectionHeading><div className="us-card us-prose"><h3>Confirm the office and fee</h3><p>Ask whether the specific dentist participates in the {US_NETWORK_NAME}, can provide your proposed care and will confirm the exact fee in writing.</p><h3>Use your actual member card</h3><p>After successful enrollment, the documented app flow provides a digital member card with member details and an effective date.</p><p>Confirm payment arrangements with the office and keep your estimate and receipt. A card alone does not confirm that the office can provide your treatment.</p></div></section>;
}

function HomeBody() {
  return <><section className="us-section us-wrap"><SectionHeading eyebrow="What you get" title="Understand your teeth and compare the dentist’s fee."><p>One U.S. membership brings app support and network access together. You can also choose Personal AI Dentist on its own.</p></SectionHeading><div className="us-topic-cards">
    <Link href="/us/pricing/" className="us-card"><h3>DentaSmart Benefits Plan</h3><p>Personal AI Dentist plus the Nationwide Discounted Dental Network with 90,000+ dentists. See the included app benefits and how participating dentists’ discounted fees work.</p><span className="us-text-link">Explore Dental Benefits Plan <ArrowRight size={16} aria-hidden="true" /></span></Link>
    <Link href="/us/affordable-dental-care/" className="us-card"><h3>Understand a treatment estimate</h3><p>Use Treatment Plan Review to understand submitted findings and treatment considerations before a conversation with your treating dentist.</p><span className="us-text-link">Make sense of proposed care <ArrowRight size={16} aria-hidden="true" /></span></Link>
    <Link href={US_GLOBAL_APP_HREF} className="us-card"><Smartphone size={28} aria-hidden="true" /><h3>Personal AI Dentist</h3><p>See the globally available app, or start Free Quick Check on iOS or Android. The standalone app has no dental discount network.</p><span className="us-text-link">Explore Personal AI Dentist <ArrowRight size={16} aria-hidden="true" /></span></Link></div></section>
    <section className="us-band"><div className="us-wrap us-split"><SectionHeading title="See how the membership fits the care you need."><p>DentaSmart Benefits Plan includes active Complete Care digital benefits and access to the Nationwide Discounted Dental Network with 90,000+ dentists.</p><PlanCta supporting /></SectionHeading><div className="us-card"><SavingsNote /><p className="us-small us-spaced">Confirm the office’s participation, treatment availability and exact fee before booking.</p><Link className="us-text-link" href="/us/compare-dental-costs/">Compare dental costs <ArrowRight size={16} aria-hidden="true" /></Link><Link className="us-text-link" href="/us/dental-discount-plan-vs-insurance/">Benefits Plan vs. dental insurance <ArrowRight size={16} aria-hidden="true" /></Link></div></div></section></>;
}

function BenefitBody() {
  return <><section className="us-section us-wrap us-split" id="app-and-membership"><SectionHeading eyebrow="The app and the network" title="Understand the care. Compare the dentist’s fee."><p>Personal AI Dentist explains the information you submit through dentist-reviewed reports. The network gives you access to participating dentists’ discounted fees.</p><SavingsNote /><Link href="/us/dental-discount-plan-vs-insurance/" className="us-text-link">Compare Benefits Plan with insurance <ArrowRight size={16} aria-hidden="true" /></Link></SectionHeading><DigitalBenefits /></section>
    <section className="us-band" id="benefit-prices"><div className="us-wrap us-split"><SectionHeading eyebrow="Simple membership choices" title="Individual or Family. Monthly or Yearly."><p>Family includes up to four total people, including you. Monthly billing has no 12-month commitment. You pay the dental office separately for treatment.</p><p>Want app support without network access? <Link href={US_GLOBAL_APP_HREF} className="us-inline-link">Explore Personal AI Dentist.</Link></p></SectionHeading><div className="us-card"><PriceOffers /></div></div></section><PlanUse /></>;
}

function BillingDetails() {
  return <details className="us-billing-details"><summary>Cancellation, renewal and billing details <ChevronDown size={20} aria-hidden="true" /></summary><div className="us-prose"><h3>Read the billing terms</h3><p>Monthly billing has no 12-month commitment. The displayed $180 Individual and $360 Family totals illustrate 12 months of use. Yearly billing is paid once for the year. Review the full amount due, any taxes or fees, renewal terms and required agreements in your account before paying.</p><h3>30-day cancellation summary</h3><p>The membership agreement governs a 30-day cancellation right starting from the later of the effective date or receipt of membership materials. It provides a full refund less any applicable processing fee and an end to fee collection within 30 days of receiving an eligible cancellation request. Applicable Florida/Oklahoma pro-rata provisions and agreement exceptions apply.</p><p>Check your agreement for the exact cancellation method, applicable fees and renewal terms. Manage a purchase through its original channel: DentaSmart.ai, Apple App Store or Google Play.</p><p>{US_PLAN_ELIGIBILITY} Treatment is paid separately. {US_PLAN_DISCLOSURE}.</p></div></details>;
}

function NetworkPricingDetails() {
  return <section className="us-band us-network-pricing" id="network-benefits" aria-labelledby="network-benefits-title"><div className="us-wrap">
    <SectionHeading eyebrow="Nationwide Discounted Dental Network with 90,000+ dentists" titleId="network-benefits-title" title="Know what the dental network adds to your membership."><p>When you need in-person care, your membership gives you access to participating dentists’ reduced fees. You pay the office for treatment; the membership does not pay the bill for you.</p><SavingsNote /><p className="us-small us-spaced">Participating-dentist search is currently available in the DentaSmart app only. Download it for iOS or Android, then confirm the office’s participation and your treatment fee before booking.</p><div className="us-actions us-spaced"><Action href="/us/download/#app-stores" secondary>Download app to find a participating dentist</Action><a className="us-text-link" href="#sample-dental-fees">See sample dental fees <ArrowRight size={16} aria-hidden="true" /></a></div></SectionHeading>
    <h3 className="us-network-subheading">From routine visits to major dental work</h3><div className="us-network-care-grid">{US_NETWORK_CARE_CATEGORIES.map(item => <article className="us-card" key={item.title}><Check size={22} aria-hidden="true" /><h4>{item.title}</h4><p>{item.detail}</p></article>)}</div>
    <div className="us-network-facts"><article><h3>Choose a participating dentist</h3><p>Use any participating dentist and change participating dentists. Check the office’s current participation and fees before care.</p></article><article><h3>Use discounts again</h3><p>Visit as often as you need, with no annual network savings limit. You still pay for each visit, and your dentist recommends appropriate care.</p></article><article><h3>No insurance claim for the discount</h3><p>Present your active member card and pay the office’s applicable fee. Ask about any office forms or payment arrangements before the visit.</p></article></div>
    <div className="us-network-use" aria-labelledby="network-use-title"><h3 id="network-use-title">Use the network in three steps</h3><div className="us-network-use-grid">{US_NETWORK_USE_STEPS.map((step, index) => <article key={step.title}><div className="us-step-heading"><span className="us-step-number" aria-hidden="true">{index + 1}</span><StepSymbol icon={[ClipboardList, CreditCard, CreditCard][index]} /></div><h4>{step.title}</h4><p>{step.text}</p></article>)}</div></div>
    <div className="us-network-insurance-note us-card"><h3>A dental insurance alternative with a different payment model</h3><p>You pay membership for access, then pay the participating dentist directly. There are no insurance claims paid or bills reimbursed by this membership. Already insured? Compare the insured estimate with the separate network fee for the same care. Discounts may not combine.</p><Link href="/us/dental-discount-plan-vs-insurance/" className="us-text-link">Benefits Plan vs. dental insurance <ArrowRight size={16} aria-hidden="true" /></Link><p className="us-small">Check the benefits you would give up before cancelling insurance. {US_PLAN_ELIGIBILITY}</p></div>
    <section className="us-network-samples" id="sample-dental-fees" aria-labelledby="sample-dental-fees-title"><SectionHeading eyebrow="A closer look at fees" titleId="sample-dental-fees-title" title="Sample dental fees: see how the discount works."><p>{US_NETWORK_SAMPLE_INTRO}</p></SectionHeading><div className="us-network-fee-table"><table role="table" aria-describedby="sample-fee-method sample-fee-limit"><caption>{US_NETWORK_SAMPLE_CAPTION}</caption><thead><tr><th scope="col">Dental procedure</th><th scope="col">Standard-fee benchmark</th><th scope="col">Sample network fee</th><th scope="col">Illustrative difference</th></tr></thead><tbody>{US_NETWORK_SAMPLE_FEES.map(row => <tr key={row.procedure}><th scope="row">{row.procedure}</th><td data-label="Standard-fee benchmark">{formatNetworkFee(row.standard)}</td><td data-label="Sample network fee">{formatNetworkFee(row.network)}</td><td data-label="Illustrative difference">{formatNetworkFee(row.standard - row.network)}</td></tr>)}</tbody></table></div><div className="us-pricing-footnotes"><p id="sample-fee-method">{US_NETWORK_SAMPLE_METHOD}</p><p id="sample-fee-limit">{US_NETWORK_SAMPLE_LIMIT}</p></div><Link href="/us/compare-dental-costs/" className="us-text-link">Compare membership and treatment costs <ArrowRight size={16} aria-hidden="true" /></Link></section>
    <section className="us-network-questions" aria-labelledby="network-questions-title"><SectionHeading titleId="network-questions-title" title="The details to know before you buy." /><FaqList items={US_NETWORK_PRICING_FAQS} /></section>
  </div></section>;
}

function StandalonePricing() {
  return <section className="us-section us-wrap" id="app-only"><SectionHeading eyebrow="Prefer digital support on its own?" title="Standalone Personal AI Dentist, available globally."><p>Start with Free Quick Check or choose a paid digital service without joining DentaSmart Benefits Plan. These options do not include the dental discount network.</p><Action href={US_GLOBAL_APP_HREF} secondary>Explore Personal AI Dentist</Action></SectionHeading><p className="us-small us-spaced">Free accounts include 10 Dr. Din messages once per account, not each month. Free X-ray finding data is limited.</p><div className="us-app-offers">{US_APP_ONLY_OFFERS.map(offer => <article className="us-card" key={offer.name}><div><h3>{offer.name}</h3><p>{offer.detail}</p></div><div className="us-app-offer-cost"><p><strong>{offer.price}</strong><span>{offer.billing}</span></p><Link className="us-text-link" href={offer.href}>Explore this Personal AI Dentist option <ArrowRight size={16} aria-hidden="true" /></Link></div></article>)}</div><div className="us-pricing-footnotes"><p>Complete Care Family includes up to four total people, including the account holder. Additional active app-only family members are $19.99/year each after those four. This add-on does not apply to DentaSmart Benefits Plan.</p><p>Complete Care renews annually unless changed or cancelled under applicable billing rules, at the active plan price. Active add-ons contribute to its renewal total.</p><p>Already an active Benefits Plan member? Your included digital assessments are part of that membership. You do not need to buy them again as app-only assessments.</p></div></section>;
}

function PricingBody() {
  return <><nav className="us-page-tabs us-wrap" aria-label="Pricing sections"><a href="#benefit-membership">Dental Benefits Plan</a><a href="#app-only">Standalone Personal AI Dentist</a><a href="#compare-inclusions">Included services</a><a href="#network-benefits">Dental network</a><a href="#billing-details">Billing details</a><Link href="/us/compare-dental-costs/">Cost calculator</Link></nav>
    <section className="us-section us-wrap" id="compare-inclusions"><SectionHeading eyebrow="Included during active membership" title="Keep checking, understanding and tracking your teeth."><p>Use all three assessments as often as you need during active membership, without buying each case separately. Every AI-generated report is reviewed and approved by licensed dentists before delivery.</p></SectionHeading><div className="us-included-services">{US_INCLUDED_SERVICES.map(service => <article className="us-card" key={service.title}><h3>{service.title}</h3><p>{service.detail}</p></article>)}</div><div className="us-pricing-footnotes"><p>Each assessment needs at least one valid mouth photo or supported X-ray. A treatment plan or quote is optional for Treatment Plan Review and is not enough alone.</p><p>Report details depend on the service and information submitted. You and your treating dentist decide care. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din replies are AI-generated and not individually dentist-reviewed.</p></div></section>
    <NetworkPricingDetails />
    <CostComparisonLink />
    <section className="us-wrap us-section us-section-compact" id="billing-details"><SectionHeading title="Read the billing terms before paying."><p>Confirm your membership, full amount due and agreements through DentaSmart login before paying.</p></SectionHeading><BillingDetails /><PlanCta /></section></>;
}

function FindBody() {
  return <section className="us-section us-wrap us-split"><div className="us-card us-prose"><SectionHeading title="Find participating dentists in the DentaSmart app."><p>Participating-dentist search is currently available in the app only. Download DentaSmart for iOS or Android to explore the directory. Confirm the office’s current participation and your exact treatment fee before joining or booking.</p></SectionHeading><Action href="/us/download/#app-stores">Download app to find a participating dentist</Action><p className="us-small">A directory listing, location or rating does not confirm participation or a fee for your care.</p></div><div className="us-prose"><h2>Ask the office before booking.</h2><ul className="us-question-list"><li>Does this dentist participate in the {US_NETWORK_NAME} for DentaSmart Benefits Plan?</li><li>Can the office provide the proposed treatment, or will part need another provider?</li><li>What is the plan fee for each procedure? Can I get an itemized quote in writing?</li></ul><p>If no participating option is confirmed, do not assume another nearby office accepts the membership.</p><Link href={US_GLOBAL_APP_HREF} className="us-text-link">Explore Personal AI Dentist on its own <ArrowRight size={16} aria-hidden="true" /></Link></div></section>;
}

function HowBody() {
  return <><section className="us-section us-wrap us-prose"><SectionHeading title="What to know about an app assessment" /><details className="us-billing-details"><summary>Images, follow-up and dentist review <ChevronDown size={20} aria-hidden="true" /></summary><AssessmentDetail index={0} /><AssessmentDetail index={1} /><AssessmentDetail index={2} /></details></section><section className="us-section us-wrap us-split"><SectionHeading eyebrow="After a successful web purchase" title="Download the app to use included digital benefits."><p>Benefits Plan acquisition starts on the website. Downloading the app comes after purchase, so you can use the included app features.</p><PlanCta supporting /></SectionHeading><div className="us-card us-prose"><h3>Activation and the member card</h3><p>Product rules say digital benefits activate after successful purchase. The network effective date is the first day of the purchase month and appears on the member card.</p><p>That date does not confirm network enrollment has finished or an office is ready to apply a discount. It does not promise reimbursement of earlier bills or instant usable network access.</p><Link href="/us/download/" className="us-text-link">App download information <ArrowRight size={16} aria-hidden="true" /></Link></div></section><PlanUse /></>;
}

function FaqBody() {
  return <section className="us-section us-wrap us-split"><SectionHeading title="Find the answer for your next decision."><p>Compare the price and commitment, check how reports work or learn what to ask a dental office.</p><nav className="us-faq-side-links" aria-label="More detailed answers"><Link href="/us/pricing/">Prices and billing terms <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/us/how-it-works/">Reports and membership use <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/us/find-a-dentist/">Confirm dentist participation <ArrowRight size={16} aria-hidden="true" /></Link></nav></SectionHeading><div className="us-card us-prose"><h3>Need help with a question?</h3><p><a href="mailto:support@dentasmart.ai" className="us-inline-link">Contact DentaSmart</a> for general help. For an existing purchase, check the support details and terms in your account.</p><p>For an existing purchase, management follows its original purchase channel and agreement. Check unresolved specialist, travel, treatment-in-progress and refund details before relying on them.</p></div></section>;
}

function DownloadBody() {
  const d = US_DOWNLOAD_DETAILS;
  return <><section className="us-section us-wrap us-split" id="app-stores"><div className="us-download-card us-card"><Smartphone size={36} aria-hidden="true" /><SectionHeading eyebrow="iOS and Android" title={d.storeTitle}><p>{d.storeIntro}</p></SectionHeading><div className="us-store-links"><a href={app.iosUrl} className="us-button" target="_blank" rel="noopener noreferrer">Download on App Store <ArrowUpRight size={18} aria-hidden="true" /></a><a href={app.androidUrl} className="us-button us-button-outline" target="_blank" rel="noopener noreferrer">Get it on Google Play <ArrowUpRight size={18} aria-hidden="true" /></a></div><p className="us-small us-spaced">Already a member? Sign in to the account you used for your Benefits Plan purchase.</p></div><div className="us-prose"><SectionHeading eyebrow="No membership purchase needed" title={d.freeTitle}><p>{d.freeIntro}</p></SectionHeading><p>{d.freeLimits}</p><p className="us-spaced">{d.freeNext}</p><Link href="/us/pricing/" className="us-text-link">Explore Dental Benefits Plan <ArrowRight size={16} aria-hidden="true" /></Link></div></section>
    <section className="us-band" id="download-membership-options"><div className="us-wrap us-split"><SectionHeading eyebrow="Your next step" title={d.membershipTitle}><p>{d.membershipIntro}</p><p>{d.membershipPayment}</p><div className="us-actions us-spaced"><Action href="/us/pricing/">Explore Dental Benefits Plan</Action><Link href="/us/dental-discount-plan-vs-insurance/" className="us-text-link">Compare Benefits Plan with insurance <ArrowRight size={16} aria-hidden="true" /></Link></div><p className="us-small us-spaced">{US_PLAN_ELIGIBILITY} Review and buy on the website. Downloading the app does not enroll you.</p></SectionHeading><DigitalBenefits /></div></section>
    <section className="us-section us-wrap us-narrow"><SectionHeading title={d.treatmentTitle}><p>{d.treatmentIntro}</p></SectionHeading><Link href="/us/pricing/" className="us-button us-button-outline">Explore Benefits Plan with unlimited Treatment Plan Review <ArrowRight size={18} aria-hidden="true" /></Link></section></>;
}

const comparisonRows = [
  { topic: "What the payment buys", plan: "App benefits and access to discounted fees at participating dentists. Treatment is paid separately.", insurance: "The benefits in your policy. Read its payment, service and network terms." },
  { topic: "Who pays for care", plan: "You pay the participating dentist directly. Membership does not pay claims or reimburse bills.", insurance: "Your policy sets how eligible treatment is paid and what you owe. Confirm the estimate with the insurer and office." },
  { topic: "Deductibles and benefit limits", plan: "Compare the membership fee plus the participating office’s treatment quote. Membership does not contribute toward the treatment bill.", insurance: "Deductibles, copayments, annual limits and covered services depend on the policy. Check which apply to your proposed care." },
  { topic: "Which dentist you can use", plan: "Confirm current participation and the exact procedure fee. A nearby office is not proof of participation.", insurance: "Check provider rules and the dentist’s status. In-network and out-of-network terms depend on the policy." },
  { topic: "What to compare", plan: "Membership cost plus the office’s fees for your proposed care, with participation confirmed.", insurance: "Your actual premiums, policy benefits and expected personal treatment costs." },
  { topic: "Using both", plan: "Discount-plan fees are a separate payment route. Discounts may not combine with insurance.", insurance: "Ask your insurer and office how either route applies. Do not assume the two can be stacked." },
];

function ComparisonBody() {
  return <><CostComparisonLink /><section className="us-section us-wrap"><SectionHeading title="Compare the terms for the care you need."><p>The Benefits Plan is a discount membership, not insurance. Your total depends on the membership or policy terms and the dental care you need.</p></SectionHeading><div className="us-comparison"><table><caption>Dental discount membership and dental insurance</caption><thead><tr><th scope="col">Question</th><th scope="col">DentaSmart Benefits Plan</th><th scope="col">Your dental insurance policy</th></tr></thead><tbody>{comparisonRows.map((row) => <tr key={row.topic}><th scope="row">{row.topic}</th><td data-label="Benefits Plan">{row.plan}</td><td data-label="Insurance policy">{row.insurance}</td></tr>)}</tbody></table></div></section><section className="us-band"><div className="us-wrap us-split"><SectionHeading title="Ask for an estimate under each available route."><p>Compare itemized estimates for the same proposed care. Membership price alone is not the total cost of treatment.</p><Action href="/us/affordable-dental-care/" secondary>Prepare your estimate questions</Action></SectionHeading><div className="us-card us-prose"><h3>Keep your insurance decision separate</h3><p>Do not cancel insurance based on membership price alone. Consider the benefits you would give up and discuss the options with your insurer and dentist.</p><p>Check participation, treatment availability, exact fees and the terms that apply to you.</p><PlanCta supporting /></div></div></section></>;
}

function AffordableBody() {
  return <><section className="us-section us-wrap us-split"><SectionHeading eyebrow="Ask for a written estimate" title="Know what is being proposed and what each part costs."><p>You can ask questions before agreeing to a confusing total. Bring the written estimate and available images to your discussion with your treating dentist.</p></SectionHeading><div className="us-card"><h3>Questions to take to the office</h3><ul className="us-question-list"><li>Which tooth or area needs treatment, and what finding supports the recommendation?</li><li>What is the procedure name or code? What does each item cost?</li><li>Which care is urgent, what can safely wait, and what are the risks of waiting?</li><li>What reasonable alternatives can we discuss, with their costs and trade-offs?</li><li>Are exams, images, lab work or follow-up visits charged separately?</li><li>Which payment route applies? Can I get the amount I should expect to pay in writing?</li></ul></div></section><section className="us-band"><div className="us-wrap us-split"><SectionHeading title="Use Treatment Plan Review to understand the recommendation."><p>The app report can explain findings and treatment considerations based on what you submit. A licensed dentist reviews and approves it before delivery. You and your treating dentist decide on care.</p><Action href="/pricing/#treatment-plan-review" secondary>Explore Treatment Plan Review</Action></SectionHeading><div className="us-card us-prose"><h3>Bring an image and a quote if you have one</h3><p>At least one valid mouth photo or supported dental X-ray is required. A proposed plan, quote or estimate is optional and is not enough alone. A plan received after report generation needs a new review.</p><p>Report flags invite questions. They do not prove a dentist is wrong, treatment is unnecessary or a lower-cost option is right for you.</p></div></div></section><section className="us-section us-wrap"><SectionHeading title="Use general cost guides to prepare for the conversation."><p>These educational resources are not Benefits Plan fee schedules or quotes for your visit. Confirm local availability, eligibility and terms.</p></SectionHeading><div className="us-resource-list"><Link href="/dental-costs/" className="us-card"><h3>Dental cost guides</h3><p>Check the details that affect a procedure estimate.</p><ArrowUpRight size={22} aria-hidden="true" /></Link><Link href="/oral-health-hub/affordability/" className="us-card"><h3>Affordability resources</h3><p>Learn about dental schools, community care and payment options.</p><ArrowUpRight size={22} aria-hidden="true" /></Link><Link href="/guides/how-to-read-dental-treatment-plan/" className="us-card"><h3>Read a treatment plan</h3><p>Organize procedures and questions before your appointment.</p><ArrowUpRight size={22} aria-hidden="true" /></Link><Link href="/us/dental-discount-plan-vs-insurance/" className="us-card"><h3>Compare payment routes</h3><p>Separate the membership fee, office fees and insurance terms.</p><ArrowRight size={22} aria-hidden="true" /></Link></div></section></>;
}

function CostComparisonLink() {
  return <section className="us-band"><div className="us-wrap us-split"><SectionHeading eyebrow="Compare dental costs" title="See membership, premiums and dentist bills together."><p>Compare a household or workforce using dated insurance examples or your actual policy. Check the same people and care, with separate member and employer costs.</p></SectionHeading><div className="us-card us-prose"><h3>One year, five years and the math behind both</h3><p>Review estimates and source assumptions, then confirm policy terms and participating-office fees. Results do not decide coverage or promise savings. Discount fees and insurance benefits may not combine.</p><Action href="/us/compare-dental-costs/" secondary>Use the dental cost calculator</Action></div></div></section>;
}

function PartnerBody({ content, path }: { content: PageContent; path: string }) {
  const isCustomer = isUsCustomerPath(path);
  const groups = (isCustomer ? US_CUSTOMER_GROUPS : US_PARTNER_GROUPS).filter(group => path === "/us/partners" || path === group.href.replace(/\/$/, ""));
  return <>
    {groups.map(group => <section className="us-section us-wrap" key={group.href}><SectionHeading title={group.title}><p>{group.description}</p><Link className="us-text-link" href={group.href}>{isCustomer ? "Explore your group’s options" : "Explore this partnership group"} <ArrowRight size={16} aria-hidden="true" /></Link></SectionHeading><div className="us-partner-audiences">{group.items.map(item => <Link href={item.href} className="us-card" key={item.href}><h3>{item.title}</h3><p>{item.description}</p><span className="us-text-link">{isCustomer ? "Explore dental support" : "See when a partnership fits"} <ArrowRight size={16} aria-hidden="true" /></span></Link>)}</div></section>)}
    {content.sections?.map((section) => <section key={section.title} className="us-section us-wrap us-split us-partner-module"><SectionHeading title={section.title} /><div className="us-prose"><p>{section.text}</p></div></section>)}
    <CostComparisonLink />
    <section className="us-section us-wrap" id={isCustomer ? "business-discussion" : "partner-discussion"}><div className="us-card us-partner-contact"><SectionHeading eyebrow="Start with a general outline" title={isCustomer ? "Discuss your group’s needs" : "Discuss a partnership"}><p>Tell us your organization type, locations, current benefit or care model, and the use case you want to explore. We can discuss a proposed scope, costs and responsibilities.</p></SectionHeading><a className="us-button" href={isCustomer ? "mailto:support@dentasmart.ai?subject=DentaSmart%20business%20benefits%20discussion" : "mailto:support@dentasmart.ai?subject=DentaSmart%20partnership%20discussion"}>Email the DentaSmart team <ArrowUpRight size={18} aria-hidden="true" /></a><p className="us-small us-spaced">support@dentasmart.ai · Opens your email app only. This page has no submission form. Do not email patient names, records, images or health information.</p><p className="us-small us-spaced">{isCustomer ? "A discussion does not enroll members or start an employee or member offering. Payment, enrollment and support arrangements need confirmation before rollout." : "A discussion does not activate a partnership, enroll members or join a clinic to the discount network. Operational and commercial terms need an agreed proposal."}</p><Link href={isCustomer ? US_CUSTOMER_GROUPS[0].href : "/us/partners/"} className="us-text-link us-spaced">{isCustomer ? "See business and organization options" : "See all partner routes"} <ArrowRight size={16} aria-hidden="true" /></Link></div></section>
  </>;
}

function JoinBody() {
  return <section className="us-section us-wrap" id="plan-selection"><span id="web-plan-selection" className="us-anchor" /><div className="us-split"><div><SectionHeading eyebrow="DentaSmart Benefits Plan" title="Individual or Family. Monthly or Yearly."><p>Check the full membership cost here, then continue through the existing DentaSmart login. Your final membership selection, agreements and payment happen in your account.</p></SectionHeading><DigitalBenefits /><p className="us-small us-spaced">{US_PLAN_ELIGIBILITY} Membership is a dental discount plan, not insurance. Confirm network participation and exact treatment fees before booking.</p></div><div className="us-card"><PriceOffers /><p className="us-small us-spaced">Review Terms and Conditions, Privacy Policy, Consent and the DentaSmart Benefits Agreement before paying. Continuing to login does not purchase or activate a membership.</p><div className="us-actions"><Link href="/terms-of-service/" className="us-text-link">Terms of Service</Link><Link href="/privacy-policy/" className="us-text-link">Privacy Policy</Link></div><BillingDetails /></div></div></section>;
}

const eyebrowByPath: Record<string, string> = {
  "/us": "DentaSmart · Dental Benefits Plan",
  "/us/benefit-plan": "With or without dental insurance",
  "/us/pricing": "Compare your options",
  "/us/find-a-dentist": "Before you choose a plan",
  "/us/how-it-works": "App reports and membership",
  "/us/faqs": "Benefits Plan questions",
  "/us/download": "Your Personal AI Dentist · iOS and Android",
  "/us/dental-discount-plan-vs-insurance": "Compare ways to pay",
  "/us/affordable-dental-care": "Plan for your dental bill",
  "/us/join": "Choose on the website",
};

export default function UsExperience() {
  const [location] = useLocation();
  const page = getUsPage(location);
  useLayoutEffect(() => {
    if (!page) return;
    rememberUsJourney();
    // Initial HTML remains authoritative before hydration. On these new routes only,
    // Helmet owns text metadata after hydration; remove its unmanaged SSR duplicates
    // so a previous U.S. page cannot leave a stale social title or description.
    const selectors = [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
      'meta[name="twitter:title"]',
      'meta[name="twitter:description"]',
    ];
    document.querySelectorAll(selectors.join(",")).forEach((element) => {
      if (element.getAttribute("data-dentasmart-text-owner") !== "us") element.remove();
    });
  }, [page?.path]);
  // Exact route ownership and unknown-path NotFound handling belong to App.
  if (!page) return null;
  const content = US_PAGE_CONTENT[page.path];
  if (!content) return null;
  const isHome = page.path === "/us";
  const isPricing = page.path === "/us/pricing";
  const isJoin = page.path === "/us/join";
  const isDownload = page.path === "/us/download";
  const isCustomer = isUsCustomerPath(page.path);
  const isPartner = !isCustomer && (page.path === "/us/partners" || page.path.startsWith("/us/partners/"));
  const isAudience = isCustomer || isPartner;
  const isCalculator = page.path === "/us/compare-dental-costs";
  const faqs = page.path === "/us/faqs" ? US_CORE_FAQS : content.faqs;
  const audienceGroup = [...US_CUSTOMER_GROUPS, ...US_PARTNER_GROUPS].find(group => page.path.startsWith(group.href));
  const audienceTitle = audienceGroup?.items.find(item => item.href === `${page.path}/`)?.title
    ?? (isCustomer ? US_CUSTOMER_GROUPS[0].title : page.path.split("/").pop()?.replace(/-/g, " "));
  return <div className="us-experience">
    <SEO title={page.title} description={page.description} canonical={`https://dentasmart.ai${page.path}/`} textMetadataOwner="us" />
    <UsNavigation />
    <main id="us-main" tabIndex={-1}>
      {isPricing ? <section className="us-hero us-pricing-hero"><div className="us-wrap"><HolidayOffer /><h1>{content.heading}</h1><p className="us-hero-intro">{content.intro}</p><PricingChoices /></div></section> : <section className="us-hero"><div className="us-wrap us-hero-grid"><div className="us-hero-copy">
        {(isHome || page.path === "/us/benefit-plan") && <HolidayOffer />}
        {!isHome && <nav className="us-breadcrumb" aria-label="Breadcrumb"><Link href="/us/">United States</Link><span aria-hidden="true">/</span>{isPartner && page.path !== "/us/partners" && <><Link href="/us/partners/">Partners</Link><span aria-hidden="true">/</span></>}{audienceGroup && <><Link href={audienceGroup.href}>{isCustomer ? "For businesses" : audienceGroup.title}</Link><span aria-hidden="true">/</span></>}<span>{audienceTitle}</span></nav>}
        <p className="us-eyebrow">{eyebrowByPath[page.path] || (isCustomer ? "For businesses and organizations" : isPartner ? "DentaSmart partnerships" : "Compare dental insurance and membership")}</p><h1>{content.heading}</h1><p className="us-hero-intro">{content.intro}</p>
        <div className="us-actions"><Action href={content.primaryHref}>{content.primaryCta}</Action>{!isAudience && !isCalculator && !isJoin && !isDownload && <Action href={US_GLOBAL_APP_HREF} secondary>Explore Personal AI Dentist</Action>}</div>
        <p className="us-small us-spaced">U.S. bundle: Personal AI Dentist + Nationwide Discounted Dental Network with 90,000+ dentists. <Link className="us-inline-link" href={US_GLOBAL_APP_HREF}>Personal AI Dentist, available globally.</Link></p>
      </div><AppVisual path={page.path} visualRole={content.visualRole} /></div></section>}
      {isPricing && <StandalonePricing />}
      <section className="us-answer-section us-wrap" aria-labelledby="us-answer-title"><div className="us-answer-card"><p className="us-eyebrow">A clear answer</p><h2 id="us-answer-title">{content.answerTitle}</h2><p>{content.answer}</p></div></section>
      {!isCalculator && <ThreeSteps content={content} path={page.path} />}
      {page.path === "/us" && <HomeBody />}
      {page.path === "/us/benefit-plan" && <BenefitBody />}
      {page.path === "/us/pricing" && <PricingBody />}
      {page.path === "/us/find-a-dentist" && <FindBody />}
      {page.path === "/us/how-it-works" && <HowBody />}
      {page.path === "/us/faqs" && <FaqBody />}
      {page.path === "/us/download" && <DownloadBody />}
      {page.path === "/us/dental-discount-plan-vs-insurance" && <ComparisonBody />}
      {page.path === "/us/affordable-dental-care" && <AffordableBody />}
      {isJoin && <JoinBody />}
      {isAudience && <PartnerBody content={content} path={page.path} />}
      {isCalculator && <><UsCostComparison /><ThreeSteps content={content} path={page.path} /></>}
      {!isDownload && <ContextScreens path={page.path} />}
      <section className="us-section us-wrap us-faq-section" aria-labelledby="us-faq-title"><div><p className="us-eyebrow">Before you decide</p><h2 id="us-faq-title">{page.path === "/us/faqs" ? "Benefits Plan FAQs" : "Questions about this next step"}</h2>{page.path !== "/us/faqs" && <Link href="/us/faqs/" className="us-text-link">Read all Benefits Plan FAQs <ArrowRight size={16} aria-hidden="true" /></Link>}</div><FaqList items={faqs} /></section>
      <section className="us-final-section"><div className="us-wrap"><div className="us-final-card"><h2>{content.payoffTitle}</h2><p>{content.payoff}</p><div className="us-actions"><Action href={isDownload ? "/us/pricing/" : content.primaryHref}>{isDownload ? "Explore Dental Benefits Plan" : content.primaryCta}</Action></div>{!isDownload && <div className="us-actions"><Action href="/us/compare-dental-costs/" secondary>Use the cost calculator</Action><Action href="/us/download/" secondary>Download the app</Action></div>}</div><SafetyNote /></div></section>
    </main>
    <UsFooter />
  </div>;
}
