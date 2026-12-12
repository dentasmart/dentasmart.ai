import { US_CUSTOMER_PAGES, US_PARTNER_PAGES } from "./usPartnerPages";
/** Approved product facts, with the owner’s December 6 naming and live-offer refinement. Login navigation does not process payment. */
export const US_BENEFIT_RELEASE_STATUS = "live" as const;
export const US_BENEFIT_NAME = "DentaSmart Benefits Plan";
export const US_BENEFITS_LOGIN_URL = "https://subscription.dentasmart.ai/login";
export const US_NETWORK_NAME = "Nationwide Discounted Dental Network with 90,000+ dentists";
// Owner-confirmed December 12, 2026 terms; base prices and checkout stay unchanged.
export const US_HOLIDAY_OFFER = {
  deadline: "December 31, 2026",
  deadlineDate: "2026-12-31",
  code: "HOLIDAYDS025",
  discount: "25%",
} as const;
export const US_PLAN_DISCLOSURE = "Discount plan, this is not insurance";
export const US_PLAN_ELIGIBILITY = "Available in the U.S., except Vermont, Utah and Washington.";
export const US_PLAN_SAVINGS = "Save 20% to 50% on most dental procedures through the Nationwide Discounted Dental Network with 90,000+ dentists.";
export const US_PLAN_SAVINGS_QUALIFIER = "Participation, fees and savings vary by provider, location and procedure. Members pay participating dentists directly. This is a discount plan, not insurance.";
export const US_EXCLUDED_STATES = ["UT", "WA", "VT"] as const;
export const US_BENEFIT_OFFERS = [
  { id: "individual-monthly", label: "Individual", price: "$15", cadence: "/month", commitment: "No 12-month commitment", total: "$180 for 12 months of use", members: "One person" },
  { id: "individual-annual", label: "Individual", price: "$150", cadence: "/year", commitment: "Paid once annually", total: "$30 less than 12 monthly payments", members: "One person" },
  { id: "family-monthly", label: "Family", price: "$30", cadence: "/month", commitment: "No 12-month commitment", total: "$360 for 12 months of use", members: "Up to four total people, including the account holder" },
  { id: "family-annual", label: "Family", price: "$300", cadence: "/year", commitment: "Paid once annually", total: "$60 less than 12 monthly payments", members: "Up to four total people, including the account holder" },
] as const;
export const US_APP_ONLY_OFFERS = [
  { name: "Free Quick Check", price: "$0", billing: "Free", detail: "Mouth photos or supported X-rays. Free X-ray findings are limited.", href: "/download/" },
  { name: "Full Quick Check", price: "$19.99", billing: "Per case", detail: "Full Quick Check report access and unlimited Dr. Din for 30 days.", href: "/pricing/#quick-check" },
  { name: "Treatment Plan Review", price: "$29.99", billing: "Per case", detail: "At least one valid mouth photo or supported X-ray. A plan or quote is optional and alone is insufficient. Unlimited Dr. Din for 30 days.", href: "/pricing/#treatment-plan-review" },
  { name: "Complete Care Individual", price: "$74.99", billing: "Per year", detail: "App-only annual membership for one person. No discounted-provider network.", href: "/pricing/#complete-care" },
  { name: "Complete Care Family", price: "$149.99", billing: "Per year", detail: "App-only annual membership for up to four total people, including the account holder. No discounted-provider network.", href: "/pricing/?plan=family#complete-care" },
] as const;
export const US_INCLUDED_SERVICES = [
  { title: "Unlimited Quick Checks", detail: "Submit mouth photos or supported X-rays for analysis, findings and an Oral Health Score. Keep each report and compare submitted changes over time." },
  { title: "Unlimited Treatment Plan Reviews", detail: "Want a second opinion on proposed care? Use Treatment Plan Review to understand submitted findings, treatment options and possible timing before deciding with your treating dentist." },
  { title: "Unlimited Complete Oral Health Checkups", detail: "Answer guided questions and add your images for a broader report with treatment considerations, possible timelines, an Oral Health Score and risk assessment." },
  { title: "Unlimited Dr. Din conversations", detail: "Ask Dr. Din about your reports and saved history. Keep dental records together, track scores and use personalized weekly tips and reminders for follow-up." },
] as const;
export const US_NETWORK_PROCEDURES = ["Routine oral exams", "Cleanings", "Crowns", "Root canals", "Dentures"] as const;
export const US_NETWORK_EXPLANATION = "Membership gives you access to discounted fees at participating dentists through the Nationwide Discounted Dental Network with 90,000+ dentists. Examples include routine oral exams, cleanings and major work such as crowns, root canals and dentures. Confirm that your specific procedure qualifies and ask the office for its exact fee.";
export const US_DIGITAL_BENEFITS = [
  "Unlimited Quick Checks, Complete Oral Health Checkups and Treatment Plan Reviews during active membership",
  "Oral Health Score and progress tracking based on submitted information",
  "Unlimited Dr. Din AI guidance during active membership",
  "Dental history and reports, with app-delivered personalized weekly tips and reminders",
] as const;
export const US_CORE_FAQS = [
  {
    "question": "Is the Benefits Plan dental insurance?",
    "answer": "No. The DentaSmart Benefits Plan is a discount plan, not insurance. It includes Complete Care app benefits and participating dentists' discounted fees. You pay the office directly; membership does not pay treatment claims or reimburse your bill."
  },
  {
    "question": "Can I use DentaSmart without joining the Benefits Plan?",
    "answer": "Yes. Free Quick Check, Full Quick Check, Treatment Plan Review and Complete Care are separate app-only options. They do not include the Nationwide Discounted Dental Network with 90,000+ dentists."
  },
  {
    "question": "Who can join?",
    "answer": "Eligible U.S. members can join, except in Vermont, Utah and Washington. The standalone DentaSmart app is available internationally."
  },
  {
    "question": "How many people are included in Family?",
    "answer": "Up to four total, including the account holder. No price is established for a fifth Benefits Plan member. The separate Complete Care Family add-on does not apply."
  },
  {
    "question": "Do I still pay the dentist?",
    "answer": "Yes. Dental treatment costs extra and is paid directly to the office. Membership gives access to applicable discounted fees at participating dentists. Confirm participation, the proposed procedure and its exact fee before booking."
  },
  {
    "question": "Can I combine the plan with dental insurance?",
    "answer": "Compare your insurance estimate and the participating dentist's plan fee separately; discounts may not combine. Ask your dentist and insurer which route applies. A membership comparison alone is not a reason to cancel insurance."
  },
  {
    "question": "What does Treatment Plan Review need?",
    "answer": "At least one valid mouth photo or supported dental X-ray. A dentist's plan or quote is optional and is not enough alone. A licensed dentist reviews and approves the generated report before delivery. You and your treating dentist decide care."
  },
  {
    "question": "Are Dr. Din answers reviewed by a dentist?",
    "answer": "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din gives AI-generated replies that are not individually dentist-reviewed. A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery."
  },
  {
    "question": "What happens when paid membership ends?",
    "answer": "Paid app features need active membership. Previously unlocked reports stay in History after expiry; new reports follow the applicable free-plan rules. Ongoing support does not mean a free lifetime subscription."
  },
  {
    "question": "Where do I manage a membership?",
    "answer": "Use the original purchase channel: Apple App Store for iOS purchases, Google Play for Android purchases or DentaSmart.ai for web purchases, whatever device you use now. The membership agreement and its exceptions govern cancellation and refunds."
  },
  {
    "question": "Do I need to submit paperwork after my appointment?",
    "answer": "This is a discount plan, not insurance. You pay the participating office directly at the time of service. Confirm costs and ask about any required forms before your appointment."
  },
  {
    "question": "What if I cannot find a participating dentist nearby?",
    "answer": "Confirm participation with DentaSmart and the dental office before joining, then get the treatment fee in writing before booking. Nearby access is not guaranteed; another local office or a general app listing does not prove network participation. You pay participating offices directly at the time of service. This is a discount plan, not insurance, for eligible U.S. members only, excluding Vermont, Utah and Washington."
  },
  {
    "question": "Am I assigned to a dentist, and can I change dentists?",
    "answer": "You can use any participating dentist and change participating dentists. Confirm the specific office’s current participation and fees before care. A referral or a nearby office does not establish participation. You pay the participating dentist directly; this is a discount plan, not insurance."
  },
  {
    "question": "Does a referral to a nonparticipating specialist include a discount?",
    "answer": "Do not assume a referral includes a discount. Plan savings apply through participating dentists. Confirm participation and costs with the specialist's office before treatment. You pay the participating office directly at the time of service; this is a discount plan, not insurance."
  },
  {
    "question": "Can I use an outside-network dentist, and will I get a discount?",
    "answer": "Plan discounts are offered through participating dentists. Do not assume an outside office offers them. Confirm participation and costs before treatment. You pay the participating office directly at the time of service; this is a discount plan, not insurance."
  },
  {
    "question": "When do app benefits and dental network membership start?",
    "answer": "Included paid app features activate immediately after successful purchase and need active membership. Network membership is effective from the first day of the purchase month, whatever day you buy; the date appears on your card. That does not confirm completed enrollment, office readiness or reimbursement of earlier bills. Confirm active membership, participation and fees before care. You pay the office directly; this is not insurance. Free Quick Check needs no Benefits Plan purchase."
  },
  {
    "question": "How do I access the virtual card or get an additional card?",
    "answer": "For active eligible U.S. members, the documented virtual-card paths are Home → View Benefits → Benefits Plan Details, or Settings → Plans → View DentaSmart Virtual Card. Additional or replacement-card arrangements and printed-card delivery times are not confirmed."
  },
  {
    "question": "Can the discount apply to treatment already underway?",
    "answer": "Do not assume it applies to treatment already started. Confirm the plan's treatment-in-progress rules and the participating office's charges before relying on a discount for remaining work. You pay the office directly; this is a discount plan, not insurance. An earlier effective date does not promise payment of earlier bills."
  },
  {
    "question": "Are orthodontic discounts included?",
    "answer": "The underlying network offers 20% off eligible orthodontic treatment, including braces. Confirm that the provider and exact procedure qualify, and get a written quote before treatment. This is separate from the general 20%–50% savings range. You pay the participating office directly; this is a discount plan, not insurance."
  },
  {
    "question": "What ages and family relationships qualify?",
    "answer": "Family includes up to four eligible people total, including the account holder. The plan is for eligible U.S. members, excluding Vermont, Utah and Washington. Qualifying ages and family relationships are not specified in the approved launch information and must be confirmed before stating someone's eligibility."
  },
  {
    "question": "Can I use the Benefits Plan while traveling?",
    "answer": "The plan is for eligible U.S. members, excluding Vermont, Utah and Washington. International app access does not extend the discount network outside the U.S. Before booking at your destination, confirm office participation and costs. Participation, fees and savings vary by provider, location and procedure. You pay directly; this is not insurance. Travel, residence and provider-location rules still need confirmation; state exclusions do not resolve every travel case."
  },
  {
    "question": "How do I cancel, and can I get a refund?",
    "answer": "The 30-day cancellation right starts from the effective date or receipt of membership materials, whichever is later. The agreement governs a full refund less any applicable processing fee, stopping fee collection within 30 days of receiving an eligible cancellation request, and applicable Florida/Oklahoma pro-rata refunds. Monthly billing has no 12-month commitment. Check the agreement's request requirements. The exact request method, fee and state calculations still need the approved operative agreement."
  },
  {
    "question": "How does the Benefits Plan renew?",
    "answer": "Monthly billing has no 12-month commitment. The displayed yearly total illustrates 12 months of use. Yearly billing is paid once for the year. Renewal timing, authorization, notices and price-change rules have not been verified."
  }
] as const;
export const US_PAGES = [
  {
    "path": "/us",
    "title": "DentaSmart Benefits Plan | Personal AI Dentist and Dental Discounts",
    "description": "DentaSmart Benefits Plan pairs Personal AI Dentist with the Nationwide Discounted Dental Network with 90,000+ dentists in the U.S. Compare membership, app-only options and care costs.",
    "heading": "One plan for dental clarity and discounted care.",
    "intro": "Dental estimates can be unclear when you have no insurance or your coverage falls short. DentaSmart Benefits Plan pairs Personal AI Dentist with the Nationwide Discounted Dental Network with 90,000+ dentists for U.S. adults. Understand care and compare participating-office fees."
  },
  {
    "path": "/us/benefit-plan",
    "title": "DentaSmart Benefits Plan | U.S. Dental Discount Membership",
    "description": "Explore dentist-reviewed app reports and the Nationwide Discounted Dental Network with 90,000+ dentists for U.S. members. Discount plan, not insurance.",
    "heading": "Understand your care. Compare dental costs.",
    "intro": "No dental insurance, a policy limit or an unclear estimate can make care hard to plan. DentaSmart Benefits Plan combines Personal AI Dentist and the Nationwide Discounted Dental Network with 90,000+ dentists in one U.S. membership."
  },
  {
    "path": "/us/pricing",
    "title": "U.S. Pricing | Benefits Plan and App-Only Options",
    "description": "Explore DentaSmart Benefits Plan prices, unlimited Personal AI Dentist services and discounted dental network access. Standalone digital options are shown below.",
    "heading": "Dental clarity and discounted care, in one plan.",
    "intro": "Dental care is hard to plan when the treatment and the bill are unclear. DentaSmart Benefits Plan brings unlimited Personal AI Dentist services and discounted dental network access into one U.S. membership."
  },
  {
    "path": "/us/find-a-dentist",
    "title": "Find a Participating Dentist | U.S. Benefits Plan",
    "description": "Check the Benefits Plan’s participating-dentist route and learn what to confirm about participation, procedures and fees before a visit.",
    "heading": "Confirm your dentist’s participation before booking.",
    "intro": "Participating-dentist search is currently available in the DentaSmart app only. Download it for iOS or Android, then confirm the office’s participation and the fee for your care before booking."
  },
  {
    "path": "/us/how-it-works",
    "title": "How the DentaSmart Benefits Plan Works",
    "description": "Check participating care, choose a Benefits Plan on the website, then download the app after purchase. Learn about reports, fees and membership.",
    "heading": "Dental care and costs can be confusing.",
    "intro": "Without dental insurance, both the care and the bill can be hard to sort out. Check participating care and fees before choosing a plan on the website. Then use DentaSmart’s app to understand your dentist-reviewed report and discuss your options with your treating dentist."
  },
  {
    "path": "/us/faqs",
    "title": "DentaSmart Benefits Plan FAQs",
    "description": "Plain-language answers about the U.S. discount plan, app-only services, family membership, dentist fees and report review.",
    "heading": "Questions before you choose a plan?",
    "intro": "When you're paying for dental care yourself, plan details can be hard to sort out. Get answers about dentist-reviewed app reports, membership costs and participating dentists before you choose the DentaSmart Benefits Plan."
  },
  {
    "path": "/us/download",
    "title": "Download DentaSmart for iOS and Android | U.S.",
    "description": "Download DentaSmart for iOS or Android. Start Free Quick Check without a Benefits Plan, or sign in to use the digital benefits of your active membership.",
    "heading": "Questions about your teeth?",
    "intro": "Choosing dental insurance or a Benefits Plan can be confusing. Start with Free Quick Check to understand your mouth photos or X-rays. Download DentaSmart for iOS or Android, with no Benefits Plan required."
  },
  {
    "path": "/us/dental-discount-plan-vs-insurance",
    "title": "Dental Discount Plan vs. Dental Insurance | DentaSmart",
    "description": "Understand the different payment models of dental discount membership and insurance. Compare actual fees and benefits, without assuming discounts combine.",
    "heading": "Compare dental benefits with dental insurance.",
    "intro": "If you have no dental insurance or your coverage falls short, compare payment routes for the same care. Check actual insurance terms against DentaSmart Benefits Plan membership plus a participating dentist’s confirmed fee."
  },
  {
    "path": "/us/affordable-dental-care",
    "title": "Plan an Affordable Dental Visit | U.S. DentaSmart",
    "description": "Prepare useful questions about an estimate, participating dentists and dental fees. Compare care options without assuming a membership guarantees savings.",
    "heading": "Dental costs are hard to plan",
    "intro": "Dental care can strain your budget when you have no insurance or your policy leaves costs unpaid. A clear estimate and a better understanding of the proposed care can help you compare options before you commit."
  },
  {
    "path": "/us/join",
    "title": "Join the DentaSmart Benefits Plan Online",
    "description": "Choose an Individual or Family Benefits Plan and review annual or monthly payments. Continue through the existing DentaSmart login.",
    "heading": "Choose your DentaSmart Benefits Plan.",
    "intro": "Choose Individual or Family and Monthly or Yearly. Review the billing terms, then use the same DentaSmart login to continue on the web."
  },
  {
    "title": "U.S. Broker, Consultant & Clinic Partnerships | DentaSmart",
    "description": "Explore DentaSmart partnerships for brokers, consultants, dental clinics and DSOs. Compare scope, costs and rollout needs.",
    "heading": "Dental partnerships for advisers and clinics",
    "intro": "Brokers, consultants, dental clinics and DSOs can explore a DentaSmart partnership. Choose your role to review app support, costs and responsibilities before proposing a rollout.",
    "path": "/us/partners"
  },
  {
    "title": "Dental Benefits for Businesses & Organizations | DentaSmart",
    "description": "Discuss dental benefits for U.S. employers, self-funded groups, associations and unions. Review contribution options and a measured pilot before rollout.",
    "heading": "Choose dental support that fits your group",
    "intro": "We focus on businesses with 1–19 or 20–200 employees. Explore a first dental benefit, app support alongside insurance or a member offering for your association or union.",
    "path": "/us/partners/businesses-organizations"
  },
  {
    "title": "Dental benefit partnerships for brokers | DentaSmart",
    "description": "Help clients compare DentaSmart app support, a separate dental discount membership and their actual insurance terms. Discuss a proposed partnership.",
    "heading": "Help clients compare dental benefits",
    "intro": "Help clients understand app support, separate dental discount fees and what members pay. Compare DentaSmart Benefits Plan with their actual insurance terms, then agree on duties before any rollout.",
    "path": "/us/partners/brokers-consultants"
  },
  {
    "title": "Dental Clinic & DSO Partnerships | DentaSmart",
    "description": "Discuss a DentaSmart partnership for patient-held dental records, treatment-plan conversations and between-visit app support. Clinic-led options need scoping.",
    "heading": "Dental app partnerships for clinics and DSOs",
    "intro": "A dental support organization (DSO) helps practices with business tasks. Clinics and DSOs can discuss DentaSmart tools for patient-held records, treatment-plan questions and support between visits. Consent, clinical roles and costs need agreement before a pilot.",
    "path": "/us/partners/dentists-dsos"
  },
  {
    "title": "Dental Insurance vs Benefits Plan Calculator",
    "description": "Compare dental insurance, DentaSmart membership and dentist bills for families or employers. Review dated examples, exact math and five-year estimates.",
    "heading": "Compare dental insurance with DentaSmart",
    "intro": "See premiums, membership fees and dentist bills together. Compare your household or employee benefit using dated insurance examples or your own policy, then check the assumptions behind each result.",
    "path": "/us/compare-dental-costs"
  },
  ...US_CUSTOMER_PAGES,
  ...US_PARTNER_PAGES,
] as const;
export type UsPagePath = typeof US_PAGES[number]["path"];
export function isUsBenefitsPath(path: string): boolean {
  const clean = path.split(/[?#]/)[0];
  return clean === "/us" || clean.startsWith("/us/");
}
export function getUsPage(path: string) {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return US_PAGES.find(page => page.path === clean);
}
export function isFiveDigitZip(value: string): boolean { return /^\d{5}$/.test(value.trim()); }
export function getUsPreviewEligibility(country: string, state: string): "non-us" | "excluded-state" | "check-required" {
  if (country !== "US") return "non-us";
  if ((US_EXCLUDED_STATES as readonly string[]).includes(state)) return "excluded-state";
  return "check-required";
}
