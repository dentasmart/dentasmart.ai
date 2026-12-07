import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, MapPin, Smartphone } from "lucide-react";
import { app } from "@shared/facts";
import { US_PAGE_CONTENT, US_PARTNER_AUDIENCES } from "@shared/usPageContent";
import UsCostComparison from "./UsCostComparison";
import {
  getUsPage,
  getUsPreviewEligibility,
  isFiveDigitZip,
  US_APP_ONLY_OFFERS,
  US_BENEFIT_NAME,
  US_BENEFIT_OFFERS,
  US_CORE_FAQS,
  US_DIGITAL_BENEFITS,
  US_NETWORK_NAME,
  US_PLAN_DISCLOSURE,
  US_PLAN_ELIGIBILITY,
  US_PLAN_SAVINGS,
  US_PLAN_SAVINGS_QUALIFIER,
} from "@shared/usBenefits";
import UsNavigation from "@/components/us/UsNavigation";
import UsFooter from "@/components/us/UsFooter";
import SEO from "@/components/SEO";
import "./us-experience.css";

type PageContent = (typeof US_PAGE_CONTENT)[string];
type BenefitOffer = (typeof US_BENEFIT_OFFERS)[number];

function Action({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  const className = `us-button${secondary ? " us-button-outline" : ""}`;
  const label = <>{children}<ArrowRight size={18} aria-hidden="true" /></>;
  return href.includes("#") ? <a href={href} className={className}>{label}</a> : <Link href={href} className={className}>{label}</Link>;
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
  return <div className="us-plan-cta"><div className="us-actions"><Action href="/us/join/">Choose your plan</Action>{supporting && <Action href="/us/find-a-dentist/" secondary>Check my ZIP</Action>}</div><p className="us-disclosure">{US_PLAN_DISCLOSURE}</p><p className="us-small">{US_PLAN_ELIGIBILITY}</p></div>;
}

function OfferDetails({ offer }: { offer: BenefitOffer }) {
  return <>
    <div className="us-offer-heading"><h3>{offer.label}</h3><span>{offer.id.endsWith("monthly") ? "Monthly billing" : "Annual payment"}</span></div>
    <p className="us-price"><span>{offer.price}</span><span className="us-price-cadence">{offer.cadence}</span></p>
    <p className="us-disclosure">{US_PLAN_DISCLOSURE}</p>
    <p className="us-offer-commitment">{offer.commitment}</p>
    <p>{offer.total}</p>
    {!offer.id.endsWith("monthly") && <p>{offer.price} paid for the year</p>}
    <p className="us-offer-members">{offer.members}</p>
    <p className="us-small">{US_PLAN_ELIGIBILITY}</p>
  </>;
}

function PriceOffers() {
  return <div className="us-offers">{US_BENEFIT_OFFERS.map((offer) => <article className="us-offer" key={offer.id}><OfferDetails offer={offer} /><Action href="/us/join/">Choose your plan</Action><p className="us-disclosure us-offer-cta-note">{US_PLAN_DISCLOSURE}</p></article>)}</div>;
}

const appScreens = {
  quick: {
    src: "/manus-storage/dentasmart-app-free-quick-check_303190e3.webp",
    width: 828,
    height: 1792,
    title: "Photo guidance in Quick Check",
    alt: "DentaSmart Quick Check screen with example mouth photos and an optional complaints field",
    caption: "The photo views are examples, not six required photos. Use at least one valid mouth photo or supported X-ray. Complaints are optional.",
  },
  report: {
    src: "/manus-storage/dentasmart-app-ai-report-sections_5245a13a.webp",
    width: 591,
    height: 1280,
    title: "Find your way around a report",
    alt: "DentaSmart report navigation with evidence, treatment considerations, maintenance and other section links",
    caption: "This screen shows report navigation, not a patient’s results. The available details depend on the assessment and the evidence you submit.",
  },
} as const;

function AppVisual({ path, visualRole }: { path: string; visualRole: string }) {
  // Bind source screens to supported features, never to a simulated member outcome.
  const paired = path === "/us" || path === "/us/benefit-plan";
  const quickFocus = path === "/us/download" || (visualRole.toLowerCase().includes("quick") && !visualRole.toLowerCase().includes("report"));
  const screens = paired ? [appScreens.quick, appScreens.report] : [quickFocus ? appScreens.quick : appScreens.report];
  return <div className={`us-app-visual${paired ? " us-app-visual-pair" : " us-app-visual-single"}`}>{screens.map((screen) => <figure className="us-app-screen" key={screen.src}>
    <img src={screen.src} alt={screen.alt} width={screen.width} height={screen.height} loading="eager" decoding="async" />
    <figcaption><span>{screen.title}</span><p>{screen.caption}</p></figcaption>
  </figure>)}</div>;
}

function AssessmentDetail({ index }: { index: number }) {
  if (index === 0) return <div className="us-step-detail"><p>Each assessment needs at least one valid mouth photo or supported dental X-ray. Either alone can be enough; you may supply both. A six-photo set or an X-ray is not required.</p><p>Supported X-rays include panoramic/OPG, bitewing and periapical images. A proposed treatment plan, quote or estimate is optional for Treatment Plan Review and is not enough on its own.</p></div>;
  if (index === 1) return <div className="us-step-detail"><p>Quick Check complaints are optional. Complete Oral Health Checkup history and self-examination are optional, but its AI follow-up questions are required. Stop any self-test if it hurts; you can say you cannot perform it.</p><p>A new treatment plan received after a Treatment Plan Review report is generated needs a new review. It does not update the old report automatically.</p></div>;
  return <div className="us-step-detail"><p>A licensed dentist reviews and approves the AI image/X-ray findings, score, risk assessment and report before release. The displayed 5–60 minutes is an estimate, not a guaranteed delivery time.</p><p>Read the report, ask Dr. Din about it, then decide on care with your treating dentist. Dr. Din replies are AI-generated and not individually dentist-reviewed. A score of 100 does not mean the whole mouth is disease-free. A report flag does not prove a dentist is wrong or treatment is unnecessary.</p></div>;
}

function ThreeSteps({ content, path }: { content: PageContent; path: string }) {
  return <section className="us-section us-process-band" aria-labelledby="us-process-title"><div className="us-wrap">
    <SectionHeading eyebrow="Your next steps" titleId="us-process-title" title={path === "/us/how-it-works" ? "Check care, choose online, then use the app" : path === "/us/join" ? "Choose, review, then use the app after purchase" : "Take it one step at a time"} />
    <ol className="us-process-steps">{content.steps.map((step, index) => <li key={step.title}><span className="us-step-number" aria-hidden="true">{index + 1}</span><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol>
  </div></section>;
}

function DigitalBenefits() {
  return <div className="us-card us-inclusions"><h3>Included digital benefits while active</h3><ul className="us-check-list">{US_DIGITAL_BENEFITS.map((benefit) => <li key={benefit}><Check size={18} aria-hidden="true" /><span>{benefit}</span></li>)}</ul><p className="us-small">Assessment reports are dentist-reviewed before delivery. Dr. Din replies are AI-generated and not individually dentist-reviewed. Unlimited digital assessments do not mean unlimited in-person treatment.</p></div>;
}

function PlanUse() {
  return <section className="us-section us-wrap us-split" id="using-your-membership"><SectionHeading eyebrow="At the dental office" title="You pay the office for care."><p>The membership gives access to discounted fees at participating dentists. It does not prepay treatment, pay claims or reimburse a bill.</p></SectionHeading><div className="us-card us-prose"><h3>Confirm the office and fee</h3><p>Ask whether the specific dentist participates in the {US_NETWORK_NAME}, can provide your proposed care and will confirm the exact fee in writing.</p><h3>Use your actual member card</h3><p>After successful enrollment, the documented app flow provides a digital member card with member details and an effective date. This preview does not enroll you or issue a card.</p><p>Confirm payment arrangements with the office and keep your estimate and receipt. A card alone does not confirm that the office can provide your treatment.</p></div></section>;
}

function HomeBody() {
  return <>
    <section className="us-section us-wrap"><SectionHeading eyebrow="Start with what you need" title="A dental question, an estimate or a care option."><p>You can explore the app on its own or consider the Benefit Plan. You do not need to choose a membership to use Free Quick Check.</p></SectionHeading><div className="us-topic-cards">
      <Link href="/us/download/" className="us-card"><Smartphone size={28} aria-hidden="true" /><h3>Understand your mouth photos</h3><p>Start a Free Quick Check with a valid mouth photo or supported X-ray. Free X-ray finding data is limited.</p><span className="us-text-link">Explore the free app <ArrowRight size={16} aria-hidden="true" /></span></Link>
      <Link href="/us/affordable-dental-care/" className="us-card"><h3>Make sense of an estimate</h3><p>Read the proposed care and costs before you discuss the options with your treating dentist.</p><span className="us-text-link">Prepare for the visit <ArrowRight size={16} aria-hidden="true" /></span></Link>
      <Link href="/us/benefit-plan/" className="us-card"><h3>Compare a discount membership</h3><p>See how app benefits and discounted fees at participating dentists work together.</p><span className="us-text-link">Explore the Benefit Plan <ArrowRight size={16} aria-hidden="true" /></span><p className="us-disclosure">{US_PLAN_DISCLOSURE}</p><p className="us-small">{US_PLAN_ELIGIBILITY}</p></Link>
    </div></section>
    <section className="us-band"><div className="us-wrap us-split"><SectionHeading title="App support between visits. A separate way to compare dental fees."><p>{US_BENEFIT_NAME} includes Complete Care digital benefits and access to the {US_NETWORK_NAME} for eligible U.S. members.</p><PlanCta supporting /></SectionHeading><div className="us-card"><SavingsNote /><p className="us-small us-spaced">Check participation, treatment availability and the exact fee with the office before booking. The provider lookup is not connected in this staging preview.</p></div></div></section>
  </>;
}

function BenefitBody() {
  return <>
    <section className="us-section us-wrap us-split" id="app-and-membership"><SectionHeading eyebrow="The app and the network" title="Understand the care. Compare the dentist’s fee."><p>The app explains the information you submit in dentist-reviewed reports. The separate discount membership gives access to participating dentists’ fees.</p><SavingsNote /><Link href="/us/find-a-dentist/" className="us-text-link">Check my ZIP before choosing a plan <ArrowRight size={16} aria-hidden="true" /></Link><p className="us-small">ZIP preview only. Provider lookup and enrollment eligibility are not connected.</p></SectionHeading><DigitalBenefits /></section>
    <section className="us-band" id="benefit-prices"><div className="us-wrap"><SectionHeading eyebrow="Membership prices" title="One person or up to four total people."><p>Monthly billing means a 12-month commitment. Annual payment is paid once for the year. Dental treatment is paid separately.</p></SectionHeading><PriceOffers /><p className="us-small us-price-note">Annual savings compare with 12 monthly payments, not a past selling price or a free trial. <Link href="/us/pricing/">Compare all prices and billing details.</Link></p></div></section>
    <PlanUse />
  </>;
}

function BillingDetails() {
  return <details className="us-billing-details"><summary>Cancellation, renewal and billing details <ChevronDown size={20} aria-hidden="true" /></summary><div className="us-prose"><h3>30-day cancellation summary</h3><p>The membership agreement governs a 30-day cancellation right starting from the later of the effective date or receipt of membership materials. The summary provides a full refund less any applicable processing fee and an end to fee collection within 30 days of receiving an eligible cancellation request.</p><p>Applicable Florida/Oklahoma pro-rata provisions and agreement exceptions apply. After the initial period, the 12-month commitment applies subject to agreement exceptions. The exact request method, processing fee and state calculations still need the approved agreement.</p><h3>Details a connected checkout must confirm</h3><p>Amount due today, transaction currency, taxes, any processing or other fees, and Benefit Plan renewal after the initial term are not verified here. Renewal notices and price-change rules need the current membership agreement.</p><p>Management follows the original purchase channel: DentaSmart.ai for website purchases, Apple App Store for iOS purchases and Google Play for Android purchases. This preview cannot take payment, enroll a member or verify activation.</p></div></details>;
}

function PricingBody() {
  return <>
    <nav className="us-page-tabs us-wrap" aria-label="Pricing sections"><a href="#compare-inclusions">Compare inclusions</a><a href="#benefit-membership">Benefit Plan prices</a><a href="#app-only">App-only prices</a><a href="#billing-details">Billing details</a><Link href="/us/compare-dental-costs/">Cost calculator</Link></nav>
    <section className="us-section us-wrap" id="compare-inclusions"><SectionHeading title="Compare the app and the dental discount membership."><p>App-only services do not include network access. Benefit membership includes digital support and discounted fees at participating dentists. You pay for treatment separately.</p></SectionHeading><div className="us-comparison"><table><caption>App-only services and Benefit Plan inclusions</caption><thead><tr><th scope="col">Support</th><th scope="col">Free Quick Check</th><th scope="col">Paid app-only</th><th scope="col">Benefit Plan</th></tr></thead><tbody>
      <tr><th scope="row">Assessments</th><td data-label="Free Quick Check">Unlimited Free Quick Checks. Free X-ray finding data is limited.</td><td data-label="Paid app-only">Full Quick Check or Treatment Plan Review per case. Active Complete Care includes unlimited assessments.</td><td data-label="Benefit Plan">Unlimited Quick Checks, Complete Oral Health Checkups and Treatment Plan Reviews while active.</td></tr>
      <tr><th scope="row">Dr. Din AI guidance</th><td data-label="Free Quick Check">10 messages once per free account.</td><td data-label="Paid app-only">Unlimited for 30 days with Full Quick Check or one-time Treatment Plan Review; unlimited with eligible active subscriptions.</td><td data-label="Benefit Plan">Unlimited while membership is active. Replies are not individually dentist-reviewed.</td></tr>
      <tr><th scope="row">Dental discount network</th><td data-label="Free Quick Check">Not included.</td><td data-label="Paid app-only">Not included, including with Complete Care.</td><td data-label="Benefit Plan">Access to discounted fees at participating dentists. Participation, fees and savings vary.</td></tr>
    </tbody></table></div><p className="us-disclosure us-spaced">{US_PLAN_DISCLOSURE}</p><p className="us-small">{US_PLAN_ELIGIBILITY} Members pay participating offices directly for treatment.</p></section>
    <section className="us-band" id="benefit-membership"><div className="us-wrap"><SectionHeading eyebrow="For eligible U.S. members" title="Benefit Plan prices."><p>Included app benefits require active membership. Family includes up to four total people, including the account holder. A fifth Benefit member price is not established.</p></SectionHeading><PriceOffers /><p className="us-price-note">Annual Individual payment saves $30 compared with 12 monthly payments totaling $180. Annual Family payment saves $60 compared with 12 monthly payments totaling $360. This compares payment schedules; it is not a free trial or free dental treatment.</p><div className="us-pricing-include"><DigitalBenefits /><div className="us-card us-prose"><h3>Dental treatment is paid separately</h3><p>Exams, cleanings and other treatment are paid directly to the participating office. Membership does not pay claims or reimburse treatment.</p><p>Confirm participation, treatment availability and exact fees before booking. A nearby office or ZIP selection does not confirm plan eligibility.</p><Link href="/us/find-a-dentist/" className="us-text-link">Check my ZIP <ArrowRight size={16} aria-hidden="true" /></Link></div></div></div></section>
    <section className="us-section us-wrap" id="app-only"><SectionHeading eyebrow="Separate app-only options" title="Start free or pay for digital support."><p>These existing options are available internationally and do not include the dental discount network. Choose a digital service without joining the Benefit Plan.</p></SectionHeading><div className="us-app-offers">{US_APP_ONLY_OFFERS.map((offer) => <article className="us-card" key={offer.name}><div><h3>{offer.name}</h3><p>{offer.detail}</p></div><div className="us-app-offer-cost"><p><strong>{offer.price}</strong><span>{offer.billing}</span></p><Link className="us-text-link" href={offer.href}>View app-only option <ArrowRight size={16} aria-hidden="true" /></Link></div></article>)}</div><div className="us-pricing-footnotes"><p>Complete Care Family includes up to four total people, including the account holder. Additional active app-only family members are $19.99/year each after those four. This add-on does not apply to the Benefit Plan.</p><p>Complete Care renews annually unless changed or cancelled under applicable billing rules, at the active plan price at renewal. Active add-ons contribute to its renewal total.</p><p>Already an active Benefit member? Your included digital assessments are part of that membership. You do not need to buy them again as app-only assessments.</p></div></section>
    <CostComparisonLink />
    <section className="us-wrap us-section us-section-compact" id="billing-details"><SectionHeading title="Read the billing terms before you commit."><p>The local plan review lets you compare a selection. It does not quote an all-in amount due today or accept an enrollment.</p></SectionHeading><BillingDetails /><PlanCta /></section>
  </>;
}

const states = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
] as const;
type ZipResult = { kind: "invalid" | "unavailable" | "preview"; message: string } | null;

function ZipCheck() {
  const [country, setCountry] = useState("US");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [result, setResult] = useState<ZipResult>(null);
  function checkZip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const geography = getUsPreviewEligibility(country, state);
    if (geography === "non-us") setResult({ kind: "unavailable", message: "The Benefit Plan is unavailable outside the United States. The standalone DentaSmart app remains available internationally." });
    else if (geography === "excluded-state") setResult({ kind: "unavailable", message: "The Benefit Plan is unavailable in Vermont, Utah and Washington. You can still explore DentaSmart’s app-only services." });
    else if (!state) setResult({ kind: "invalid", message: "Choose a state, then enter a five-digit ZIP code." });
    else if (!isFiveDigitZip(zip)) setResult({ kind: "invalid", message: "Enter a five-digit ZIP code, using numbers only." });
    else setResult({ kind: "preview", message: "Provider lookup is not connected in this staging preview. This ZIP does not confirm eligibility or provider availability." });
  }
  return <div className="us-zip-panel us-card"><div className="us-zip-panel-heading"><MapPin size={28} aria-hidden="true" /><div><h2>Check my ZIP</h2><p>Local preview only. No provider search is sent.</p></div></div><form onSubmit={checkZip} noValidate>
    <div className="us-form-row"><div className="us-field"><label htmlFor="country">Country</label><select id="country" value={country} onChange={(event) => { setCountry(event.target.value); setResult(null); }}><option value="US">United States</option><option value="CA">Canada</option><option value="GB">United Kingdom</option><option value="OTHER">Other country</option></select></div><div className="us-field"><label htmlFor="state">U.S. state</label><select id="state" value={state} disabled={country !== "US"} onChange={(event) => { setState(event.target.value); setResult(null); }} aria-describedby="zip-note"><option value="">Choose a state</option>{states.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></div></div>
    <div className="us-field"><label htmlFor="zip">ZIP code</label><input id="zip" type="text" inputMode="numeric" autoComplete="off" value={zip} maxLength={12} aria-invalid={result?.kind === "invalid" && Boolean(state)} aria-describedby={`zip-note${result ? " zip-result" : ""}`} onChange={(event) => { setZip(event.target.value); setResult(null); }} placeholder="5-digit ZIP" /></div>
    <p id="zip-note" className="us-small">{US_PLAN_ELIGIBILITY} A country, state or ZIP selection is not an enrollment eligibility check.</p><button className="us-button" type="submit">Check my ZIP <ArrowRight size={18} aria-hidden="true" /></button><div aria-live="polite" aria-atomic="true">{result && <div className={`us-zip-result us-zip-result-${result.kind}`} id="zip-result"><p>{result.message}</p>{result.kind !== "invalid" && <Link href="/us/download/" className="us-text-link">Explore the separate app-only option <ArrowRight size={16} aria-hidden="true" /></Link>}</div>}</div>
  </form><p className="us-small us-zip-privacy">Input stays in this page’s temporary state. This form makes no lookup request, saves no ZIP and sends no ZIP to analytics.</p></div>;
}

function FindBody() {
  return <section className="us-section us-wrap us-split"><ZipCheck /><div className="us-prose"><SectionHeading title="Ask the office before booking."><p>This preview cannot identify a participating dentist, quote fees or check appointments. A general clinic listing, location or rating does not establish network participation.</p></SectionHeading><ul className="us-question-list"><li>Does this specific dentist participate in the {US_NETWORK_NAME} for this plan?</li><li>Can the office provide your proposed treatment? Will any part need another provider?</li><li>What is the applicable plan fee for each procedure? Can you get an itemized estimate in writing?</li></ul><p>If no participating option is confirmed, do not assume a nearby office accepts the membership. Keep the app-only option while you compare care options.</p><p className="us-disclosure">{US_PLAN_DISCLOSURE}</p><Link href="/us/benefit-plan/" className="us-text-link">Understand the membership <ArrowRight size={16} aria-hidden="true" /></Link></div></section>;
}

function HowBody() {
  return <><section className="us-section us-wrap us-prose"><SectionHeading title="What to know about an app assessment" /><details className="us-billing-details"><summary>Images, follow-up and dentist review <ChevronDown size={20} aria-hidden="true" /></summary><AssessmentDetail index={0} /><AssessmentDetail index={1} /><AssessmentDetail index={2} /></details></section><section className="us-section us-wrap us-split"><SectionHeading eyebrow="After a successful web purchase" title="Download the app to use included digital benefits."><p>Benefit acquisition starts on the website. Downloading the app comes after purchase, so you can use the included app features.</p><PlanCta supporting /></SectionHeading><div className="us-card us-prose"><h3>Activation and the member card</h3><p>Product rules say digital benefits activate after successful purchase. The network effective date is the first day of the purchase month and appears on the member card.</p><p>That date does not confirm network enrollment has finished or an office is ready to apply a discount. It does not promise reimbursement of earlier bills or instant usable network access.</p><p>This staging preview does not purchase a plan, activate features or issue a card.</p><Link href="/us/download/" className="us-text-link">App download information <ArrowRight size={16} aria-hidden="true" /></Link></div></section><PlanUse /></>;
}

function FaqBody() {
  return <section className="us-section us-wrap us-split"><SectionHeading title="Find the answer for your next decision."><p>Compare the price and commitment, check how reports work or learn what to ask a dental office.</p><nav className="us-faq-side-links" aria-label="More detailed answers"><Link href="/us/pricing/">Prices and commitments <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/us/how-it-works/">Reports and membership use <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/us/find-a-dentist/">Participation and ZIP preview <ArrowRight size={16} aria-hidden="true" /></Link></nav></SectionHeading><div className="us-card us-prose"><h3>Need help with a question?</h3><p><a href="mailto:support@dentasmart.ai" className="us-inline-link">Contact DentaSmart</a> for general help. A Benefit-specific billing or cancellation support route is not verified in this preview.</p><p>For an existing purchase, management follows its original purchase channel and agreement. Check unresolved specialist, travel, treatment-in-progress and refund details before relying on them.</p></div></section>;
}

function DownloadBody() {
  return <><section className="us-section us-wrap us-split" id="app-stores"><div className="us-download-card us-card"><Smartphone size={36} aria-hidden="true" /><SectionHeading eyebrow="iOS and Android" title="Use your included app benefits after purchase."><p>After a successful Benefit Plan purchase on the website, download DentaSmart to use the included digital features. This staging preview does not enroll you or activate a membership.</p></SectionHeading><div className="us-store-links"><a href={app.iosUrl} className="us-button" target="_blank" rel="noopener noreferrer">Download on App Store <ArrowUpRight size={18} aria-hidden="true" /></a><a href={app.androidUrl} className="us-button us-button-outline" target="_blank" rel="noopener noreferrer">Get it on Google Play <ArrowUpRight size={18} aria-hidden="true" /></a></div><p className="us-small us-spaced">These are the existing store listings. They do not start Benefit enrollment or establish paid-plan readiness.</p></div><div className="us-prose"><SectionHeading eyebrow="Separate free app option" title="You can start free without a Benefit Plan."><p>Free Quick Check uses at least one valid mouth photo or supported dental X-ray. Either alone can be enough. Free X-ray finding data is limited; a six-photo set is not required.</p></SectionHeading><p>Free accounts have 10 Dr. Din messages once per account. Paid per-case services and active subscriptions have their own limits. Installing the app does not commit you to a membership.</p><p>Assessment reports are dentist-reviewed before delivery. Dr. Din answers are AI-generated and not individually dentist-reviewed.</p><Link href="/us/pricing/#app-only" className="us-text-link">Compare separate app-only options <ArrowRight size={16} aria-hidden="true" /></Link><PlanCta /></div></section><section className="us-band"><div className="us-wrap us-narrow"><SectionHeading title="Have a treatment estimate you want to understand?"><p>Treatment Plan Review needs a valid mouth photo or supported dental X-ray. A proposed plan or quote can add context, but it is optional and cannot be the only evidence.</p></SectionHeading><Action href="/pricing/#treatment-plan-review" secondary>Explore Treatment Plan Review</Action></div></section></>;
}

const comparisonRows = [
  { topic: "What the payment buys", plan: "App benefits and access to discounted fees at participating dentists. Treatment is paid separately.", insurance: "The benefits in your policy. Read its payment, service and network terms." },
  { topic: "Who pays for care", plan: "You pay the participating dentist directly. Membership does not pay claims or reimburse bills.", insurance: "Your policy sets how eligible treatment is paid and what you owe. Confirm the estimate with the insurer and office." },
  { topic: "Which dentist you can use", plan: "Confirm current participation and the exact procedure fee. A nearby office is not proof of participation.", insurance: "Check provider rules and the dentist’s status. In-network and out-of-network terms depend on the policy." },
  { topic: "What to compare", plan: "Membership cost plus the office’s fees for your proposed care, with participation confirmed.", insurance: "Your actual premiums, policy benefits and expected personal treatment costs." },
  { topic: "Using both", plan: "Discount-plan fees are a separate payment route. Discounts may not combine with insurance.", insurance: "Ask your insurer and office how either route applies. Do not assume the two can be stacked." },
];

function ComparisonBody() {
  return <><CostComparisonLink /><section className="us-section us-wrap"><SectionHeading title="Compare the terms for the care you need."><p>The Benefit Plan is a discount membership, not insurance. Your total depends on the membership or policy terms and the dental care you need.</p></SectionHeading><div className="us-comparison"><table><caption>Dental discount membership and dental insurance</caption><thead><tr><th scope="col">Question</th><th scope="col">DentaSmart Benefit Plan</th><th scope="col">Your dental insurance policy</th></tr></thead><tbody>{comparisonRows.map((row) => <tr key={row.topic}><th scope="row">{row.topic}</th><td data-label="Benefit Plan">{row.plan}</td><td data-label="Insurance policy">{row.insurance}</td></tr>)}</tbody></table></div></section><section className="us-band"><div className="us-wrap us-split"><SectionHeading title="Ask for an estimate under each available route."><p>Compare itemized estimates for the same proposed care. Membership price alone is not the total cost of treatment.</p><Action href="/us/affordable-dental-care/" secondary>Prepare your estimate questions</Action></SectionHeading><div className="us-card us-prose"><h3>Keep your insurance decision separate</h3><p>Do not cancel insurance based on membership price alone. Consider the benefits you would give up and discuss the options with your insurer and dentist.</p><p>Check participation, treatment availability, exact fees and the terms that apply to you.</p><PlanCta supporting /></div></div></section></>;
}

function AffordableBody() {
  return <><section className="us-section us-wrap us-split"><SectionHeading eyebrow="Ask for a written estimate" title="Know what is being proposed and what each part costs."><p>You can ask questions before agreeing to a confusing total. Bring the written estimate and available images to your discussion with your treating dentist.</p></SectionHeading><div className="us-card"><h3>Questions to take to the office</h3><ul className="us-question-list"><li>Which tooth or area needs treatment, and what finding supports the recommendation?</li><li>What is the procedure name or code? What does each item cost?</li><li>Which care is urgent, what can safely wait, and what are the risks of waiting?</li><li>What reasonable alternatives can we discuss, with their costs and trade-offs?</li><li>Are exams, images, lab work or follow-up visits charged separately?</li><li>Which payment route applies? Can I get the amount I should expect to pay in writing?</li></ul></div></section><section className="us-band"><div className="us-wrap us-split"><SectionHeading title="Use Treatment Plan Review to understand the recommendation."><p>The app report can explain findings and treatment considerations based on what you submit. A licensed dentist reviews it before delivery. You and your treating dentist decide on care.</p><Action href="/pricing/#treatment-plan-review" secondary>Explore Treatment Plan Review</Action></SectionHeading><div className="us-card us-prose"><h3>Bring an image and a quote if you have one</h3><p>At least one valid mouth photo or supported dental X-ray is required. A proposed plan, quote or estimate is optional and is not enough alone. A plan received after report generation needs a new review.</p><p>Report flags invite questions. They do not prove a dentist is wrong, treatment is unnecessary or a lower-cost option is right for you.</p></div></div></section><section className="us-section us-wrap"><SectionHeading title="Use general cost guides to prepare for the conversation."><p>These educational resources are not Benefit Plan fee schedules or quotes for your visit. Confirm local availability, eligibility and terms.</p></SectionHeading><div className="us-resource-list"><Link href="/dental-costs/" className="us-card"><h3>Dental cost guides</h3><p>Check the details that affect a procedure estimate.</p><ArrowUpRight size={22} aria-hidden="true" /></Link><Link href="/oral-health-hub/affordability/" className="us-card"><h3>Affordability resources</h3><p>Learn about dental schools, community care and payment options.</p><ArrowUpRight size={22} aria-hidden="true" /></Link><Link href="/guides/how-to-read-dental-treatment-plan/" className="us-card"><h3>Read a treatment plan</h3><p>Organize procedures and questions before your appointment.</p><ArrowUpRight size={22} aria-hidden="true" /></Link><Link href="/us/dental-discount-plan-vs-insurance/" className="us-card"><h3>Compare payment routes</h3><p>Separate the membership fee, office fees and insurance terms.</p><ArrowRight size={22} aria-hidden="true" /></Link></div></section></>;
}

function CostComparisonLink() {
  return <section className="us-band"><div className="us-wrap us-split"><SectionHeading eyebrow="Compare known costs" title="Put the same care and people on both sides."><p>Use full annual insurance premiums, the estimated patient share and a confirmed participating-office quote. Organization mode separates employer and member costs.</p></SectionHeading><div className="us-card us-prose"><h3>A one-year cost comparison</h3><p>The tool adds your entered estimates. It does not decide coverage, forecast care or promise savings. Discount-plan fees and insurance benefits may not combine.</p><Action href="/us/compare-dental-costs/" secondary>Use the dental cost calculator</Action></div></div></section>;
}

function PartnerBody({ content, isHub }: { content: PageContent; isHub: boolean }) {
  return <>
    {isHub && <section className="us-section us-wrap"><SectionHeading title="Choose who you serve."><p>Each page covers a different decision. Consumer membership and software partnership are separate paths.</p></SectionHeading><div className="us-partner-audiences">{US_PARTNER_AUDIENCES.map(item => <Link href={item.href} className="us-card" key={item.href}><h3>{item.title}</h3><p>{item.text}</p><span className="us-text-link">Explore this route <ArrowRight size={16} aria-hidden="true" /></span></Link>)}</div><Link href="/us/pricing/" className="us-text-link us-spaced">Individual and Family prices <ArrowRight size={16} aria-hidden="true" /></Link></section>}
    {content.sections?.map((section) => <section key={section.title} className="us-section us-wrap us-split us-partner-module"><SectionHeading title={section.title} /><div className="us-prose"><p>{section.text}</p></div></section>)}
    <CostComparisonLink />
    <section className="us-section us-wrap" id="partner-discussion"><div className="us-card us-partner-contact"><SectionHeading eyebrow="Start with a general outline" title="Discuss a partnership"><p>Tell us your organization type, locations, current benefit or care model, and the use case you want to explore. We can discuss a proposed scope, costs and responsibilities.</p></SectionHeading><a className="us-button" href="mailto:support@dentasmart.ai?subject=DentaSmart%20partnership%20discussion">Email the DentaSmart team <ArrowUpRight size={18} aria-hidden="true" /></a><p className="us-small us-spaced">support@dentasmart.ai · Opens your email app only. This page has no submission form. Do not email patient names, records, images or health information.</p><p className="us-small us-spaced">A discussion does not activate a partnership, enroll members or join a clinic to the discount network. Operational and commercial terms need an agreed proposal.</p><Link href="/us/partners/" className="us-text-link us-spaced">See all partner routes <ArrowRight size={16} aria-hidden="true" /></Link></div></section>
  </>;
}

function JoinBody() {
  const [selectedId, setSelectedId] = useState<BenefitOffer["id"] | null>(null);
  const [reviewedId, setReviewedId] = useState<BenefitOffer["id"] | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const selected = US_BENEFIT_OFFERS.find((offer) => offer.id === selectedId);
  const reviewed = US_BENEFIT_OFFERS.find((offer) => offer.id === reviewedId);
  useLayoutEffect(() => {
    if (reviewedId) reviewHeading.current?.focus();
  }, [reviewedId]);
  return <section className="us-section us-wrap" id="plan-selection"><span id="web-plan-selection" className="us-anchor" /><SectionHeading eyebrow="Local plan selection" title="Choose a plan to review."><p>Compare these four approved offers. Your choice stays on this page only. There is no payment, account form or enrollment.</p></SectionHeading>
    <fieldset className="us-plan-options"><legend>Benefit Plan options</legend><div className="us-offers us-selection-offers">{US_BENEFIT_OFFERS.map((offer) => <label className={`us-offer us-selection-offer${selectedId === offer.id ? " us-selection-offer-selected" : ""}`} key={offer.id}><span className="us-radio-label"><input type="radio" name="benefit-plan" value={offer.id} checked={selectedId === offer.id} onChange={() => { setSelectedId(offer.id); setReviewedId(null); }} /><span>Select {offer.label.toLowerCase()}, {offer.id.endsWith("monthly") ? "monthly billing" : "annual payment"}</span></span><OfferDetails offer={offer} /></label>)}</div></fieldset>
    <div className="us-review-action"><button className="us-button" type="button" disabled={!selected} onClick={() => { if (selected) setReviewedId(selected.id); }}>Review selected plan <ArrowRight size={18} aria-hidden="true" /></button><p className="us-small">{selected ? "Review your selected price, commitment and terms below. This is not a purchase." : "Select one plan to enable the local review."}</p><p className="us-disclosure">{US_PLAN_DISCLOSURE}</p></div>
    {reviewed && <div className="us-review-panel us-card" id="plan-review" aria-labelledby="plan-review-title"><h2 id="plan-review-title" ref={reviewHeading} tabIndex={-1}>Review your selected plan</h2><p className="us-small us-spaced">Local selection only. You have not purchased or enrolled.</p><div className="us-review-grid"><div className="us-review-offer"><OfferDetails offer={reviewed} /><p className="us-small us-spaced">Benefit Family includes up to four total people, including the account holder. The app-only $19.99/year add-on does not apply; no fifth-member Benefit price is established.</p></div><div className="us-prose"><h3>What this selection includes</h3><p>Complete Care digital benefits while active, plus access to discounted fees at participating dentists. Treatment is paid separately, directly to the office.</p><p>Participation, treatment availability and exact fees need confirmation. Provider lookup, independent eligibility checks and purchase integration are not verified in this preview.</p><h3>Documents to review before enrollment</h3><ul className="us-agreement-list"><li><Link href="/terms-of-service/">Existing website Terms of Service <ArrowUpRight size={15} aria-hidden="true" /></Link></li><li><Link href="/privacy-policy/">Existing website Privacy Policy <ArrowUpRight size={15} aria-hidden="true" /></Link></li><li>Consent: approved Benefit enrollment URL pending.</li><li>DentaSmart Benefit Agreement: approved URL pending.</li></ul><p className="us-small">The existing website links are available to read. Benefit-specific terms and all four approved enrollment documents must be verified before checkout can be connected. No agreement is accepted or stored here.</p></div></div><BillingDetails /><div className="us-checkout-gate"><button type="button" className="us-button" disabled aria-describedby="web-checkout-status">Continue to web checkout <ArrowRight size={18} aria-hidden="true" /></button><p id="web-checkout-status">Web checkout is not connected in this staging preview. No payment or enrollment is made.</p><p className="us-disclosure">{US_PLAN_DISCLOSURE}</p><p className="us-small">{US_PLAN_ELIGIBILITY}</p></div></div>}
  </section>;
}

const eyebrowByPath: Record<string, string> = {
  "/us": "DentaSmart · United States",
  "/us/benefit-plan": "For life without dental insurance",
  "/us/pricing": "Compare your options",
  "/us/find-a-dentist": "Before you choose a plan",
  "/us/how-it-works": "App reports and membership",
  "/us/faqs": "Benefit Plan questions",
  "/us/download": "After purchase, use the app",
  "/us/dental-discount-plan-vs-insurance": "Compare ways to pay",
  "/us/affordable-dental-care": "Plan for your dental bill",
  "/us/join": "Choose on the website",
};

export default function UsExperience() {
  const [location] = useLocation();
  const page = getUsPage(location);
  useLayoutEffect(() => {
    if (!page) return;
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
  const isJoin = page.path === "/us/join";
  const isDownload = page.path === "/us/download";
  const isPartner = page.path === "/us/partners" || page.path.startsWith("/us/partners/");
  const isCalculator = page.path === "/us/compare-dental-costs";
  const faqs = page.path === "/us/faqs" ? US_CORE_FAQS : content.faqs;
  return <div className="us-experience">
    <SEO title={page.title} description={page.description} canonical={`https://dentasmart.ai${page.path}/`} textMetadataOwner="us" />
    <UsNavigation />
    <main id="us-main" tabIndex={-1}>
      <section className="us-hero"><div className="us-wrap us-hero-grid"><div className="us-hero-copy">
        {!isHome && <nav className="us-breadcrumb" aria-label="Breadcrumb"><Link href="/us/">United States</Link><span aria-hidden="true">/</span><span>{page.path.split("/").pop()?.replace(/-/g, " ")}</span></nav>}
        <p className="us-eyebrow">{eyebrowByPath[page.path] || (isPartner ? "DentaSmart partnerships" : "Compare entered dental costs")}</p><h1>{content.heading}</h1><p className="us-hero-intro">{content.intro}</p>
        <div className="us-actions"><Action href={content.primaryHref}>{content.primaryCta}</Action>{!isPartner && !isCalculator && !isJoin && !isDownload && page.path !== "/us/find-a-dentist" && <Action href="/us/find-a-dentist/" secondary>Check my ZIP</Action>}</div>
        <p className="us-disclosure us-spaced">{US_PLAN_DISCLOSURE}</p><p className="us-small">{US_PLAN_ELIGIBILITY}</p><p className="us-small us-hero-preview-note">Staging preview. Web checkout and provider lookup are not connected.</p>
      </div><AppVisual path={page.path} visualRole={content.visualRole} /></div></section>
      <section className="us-answer-section us-wrap" aria-labelledby="us-answer-title"><div className="us-answer-card"><p className="us-eyebrow">A clear answer</p><h2 id="us-answer-title">{content.answerTitle}</h2><p>{content.answer}</p></div></section>
      <ThreeSteps content={content} path={page.path} />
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
      {isPartner && <PartnerBody content={content} isHub={page.path === "/us/partners"} />}
      {isCalculator && <UsCostComparison />}
      <section className="us-section us-wrap us-faq-section" aria-labelledby="us-faq-title"><div><p className="us-eyebrow">Before you decide</p><h2 id="us-faq-title">{page.path === "/us/faqs" ? "Benefit Plan FAQs" : "Questions about this next step"}</h2>{page.path !== "/us/faqs" && <Link href="/us/faqs/" className="us-text-link">Read all Benefit Plan FAQs <ArrowRight size={16} aria-hidden="true" /></Link>}</div><FaqList items={faqs} /></section>
      <section className="us-final-section"><div className="us-wrap"><div className="us-final-card"><h2>{content.payoffTitle}</h2><p>{content.payoff}</p><div className="us-actions"><Action href={content.primaryHref}>{content.primaryCta}</Action></div><p className="us-disclosure us-spaced">{US_PLAN_DISCLOSURE}</p><p className="us-small">{US_PLAN_ELIGIBILITY}</p>{isJoin && <p className="us-small us-spaced">This local review cannot take payment or enroll you.</p>}</div><SafetyNote /></div></section>
    </main>
    <UsFooter />
  </div>;
}
