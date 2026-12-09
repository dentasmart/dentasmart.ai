import ComparisonPageTemplate, { ComparisonPageData } from "./comparisons/ComparisonPageTemplate";

const data: ComparisonPageData = {
  slug: "vs-dental-com",
  canonicalPath: "/vs/dental-com",
  optionAName: "DentaSmart",
  optionBName: "Dental.com SmartScan",
  heroTitle: "DentaSmart vs Dental.com:",
  heroHighlight: "How Should You Compare Them?",
  heroDescription: "Use this guide to compare your goal, supported inputs, report detail, price, privacy information, and professional-care boundaries. Verify Dental.com details with the provider before deciding.",
  metaTitle: "DentaSmart vs Dental.com SmartScan (2026) | Comparison Guide",
  metaDescription: "Compare DentaSmart, your Personal AI Dentist, with Dental.com SmartScan. Check image inputs, dentist-reviewed reports, prices, privacy, and care limits.",
  keywords: "dentasmart vs dental.com, dental.com smartscan review, best ai teeth scanner, dental.com vs dentasmart comparison",
  statsStrip: [
    { value: "iOS + Android", label: "DentaSmart Availability" },
    { value: "Free", label: "Mouth-Photo Quick Check" },
  ],
  introTitle: "Compare Each Service,",
  introHighlight: "From Inputs to Follow-Up",
  introDescription: "Dental.com SmartScan is a third-party service. Its current inputs, output, referral model, pricing, and privacy terms should be confirmed directly with Dental.com.",
  introDescription2: "DentaSmart is your Personal AI Dentist on iOS and Android. It analyzes submitted mouth photos or supported dental X-rays and gives an Oral Health Score for assessed areas. Licensed dentists review and approve every AI-generated report before delivery.",
  comparisonTable: [
    { factor: "Mouth-photo workflow", optionA: "Available with supported DentaSmart services", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Dental X-ray workflow", optionA: "Supported by DentaSmart", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Oral Health Score", optionA: "Included with applicable DentaSmart services", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Progress tracking", optionA: "Included with Complete Care", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Price", optionA: "Free Quick Check unlimited; Full Quick Check $19.99 per case", optionB: "Verify current provider price", winner: "tie" },
    { factor: "Platform", optionA: "iOS and Android apps", optionB: "Verify current provider access", winner: "tie" },
    { factor: "Professional-care boundary", optionA: "Image-based assessment; no in-person examination or hands-on treatment", optionB: "Review the provider's current terms", winner: "tie" },
  ],
  optionAProsCons: [
    { text: "Analyzes submitted mouth photos and supported dental X-rays", type: "pro" },
    { text: "Oral Health Score and progress history are available with applicable services", type: "pro" },
    { text: "Published consumer prices make the next purchase decision visible", type: "pro" },
    { text: "Complete Oral Health Checkup offers guided questions and optional self-examination", type: "pro" },
    { text: "Requires app download (iOS and Android)", type: "con" },
    { text: "Does not replace an in-person dental examination", type: "neutral" },
  ],
  optionBProsCons: [
    { text: "Confirm current access requirements on the Dental.com website", type: "neutral" },
    { text: "Confirm current image inputs and report details with the provider", type: "neutral" },
    { text: "Confirm referral options, privacy terms, and total price before use", type: "neutral" },
  ],
  whoShouldChooseA: {
    title: "Choose DentaSmart if you want",
    description: "Depending on the service and information you share, reports can include risk assessment, treatment considerations, and suggested timelines to discuss with your dentist.",
    bestFor: [
      "People who want to understand their X-rays before a dental visit",
      "People tracking changes across new checks and saved reports",
      "People who want cost context before discussing treatment",
      "People without dental insurance who need clarity on priorities",
    ],
  },
  whoShouldChooseB: {
    title: "Choose Dental.com if you want",
    description: "A third-party service whose current workflow and provider options you have verified directly.",
    bestFor: [
      "People who have confirmed the current access method",
      "People who have reviewed the provider's current follow-up options",
      "People who have compared the current price and privacy terms",
    ],
  },
  bottomLine: "Choose based on the image type you have, the output you need, the full price, privacy information, and how each service directs you to professional care. DentaSmart publishes its current consumer prices and supports mouth-photo and dental X-ray workflows. Verify Dental.com details directly before comparing.",
  faqs: [
    { q: "Is Dental.com SmartScan free?", a: "Verify current access and pricing directly with Dental.com. Third-party offers can change and are not controlled by DentaSmart." },
    { q: "Can DentaSmart use my dental X-rays?", a: "DentaSmart analyzes supported dental X-rays and explains findings for the areas it could assess. Free Quick Check shows a reduced subset of eligible X-ray finding data; Full Quick Check unlocks full eligible X-ray insights for one case. Licensed dentists review and approve reports before delivery." },
    { q: "What do I need for a DentaSmart assessment?", a: "Quick Check, Complete Oral Health Checkup, and Treatment Plan Review each require at least one valid mouth photo or supported dental X-ray. You can submit either type or both. A treatment plan or quote is optional for Treatment Plan Review and is not enough on its own. Free Quick Check is unlimited; full eligible X-ray findings require payment." },
    { q: "What can I ask Dr. Din?", a: "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to answer questions about findings, your Oral Health Score and oral health. Its replies are AI-generated. Access depends on your plan or message allowance. Chat answers are not individually reviewed by a dentist. Every AI-generated report is reviewed and approved by licensed dentists before delivery." },
    { q: "How should I compare the apps?", a: "Compare supported image types, report detail, total price, privacy information, and professional-care boundaries. Do not use either app as a substitute for a dental examination." },
    { q: "Do I still need to see a dentist?", a: "Yes. DentaSmart does not replace an in-person dental examination or hands-on treatment. Your treating dentist determines your care. For urgent or worsening symptoms, seek prompt dental or medical care; for severe symptoms, seek emergency care. Do not wait for an app report. Review Dental.com's current professional-care boundaries directly with the provider." },
    { q: "Does DentaSmart work on Android?", a: "Yes. DentaSmart is available on both iOS (App Store) and Android (Google Play)." },
  ],
  relatedPages: [
    { name: "Free AI Teeth Scanner", href: "/free-ai-teeth-scanner/", tagline: "Learn how AI teeth scanning works" },
    { name: "Best AI Dental Apps", href: "/best-ai-dental-apps/", tagline: "Learn how to compare options" },
    { name: "DentaSmart vs Dentistry.One", href: "/vs/dentistry-one/", tagline: "Compare another provider" },
    { name: "How DentaSmart Works", href: "/how-it-works/", tagline: "See the full scanning process" },
  ],
};

export default function VsDentalCom() {
  return <ComparisonPageTemplate data={data} />;
}
