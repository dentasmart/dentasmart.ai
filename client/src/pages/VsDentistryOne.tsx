import ComparisonPageTemplate, { ComparisonPageData } from "./comparisons/ComparisonPageTemplate";

const data: ComparisonPageData = {
  slug: "vs-dentistry-one",
  canonicalPath: "/vs/dentistry-one",
  optionAName: "DentaSmart",
  optionBName: "Dentistry.One SmileScan",
  heroTitle: "DentaSmart vs Dentistry.One:",
  heroHighlight: "How Should You Compare Them?",
  heroDescription: "Compare your goal, supported inputs, report detail, price, privacy information, and professional-care boundaries. Verify Dentistry.One details directly before deciding.",
  metaTitle: "DentaSmart vs Dentistry.One SmileScan (2026) | Comparison Guide",
  metaDescription: "Compare DentaSmart's Personal AI Dentist with Dentistry.One SmileScan. Check supported inputs, reports, prices, privacy, and care limits.",
  keywords: "dentasmart vs dentistry.one, smilescan review, dentistry one vs dentasmart, best ai dental app comparison",
  statsStrip: [
    { value: "iOS + Android", label: "DentaSmart Availability" },
    { value: "Photos + X-rays", label: "DentaSmart Workflows" },
    { value: "Verify", label: "Dentistry.One Details" },
  ],
  introTitle: "Compare",
  introHighlight: "What Each Offers",
  introDescription: "Dentistry.One SmileScan is a third-party service. Its current inputs, output, consultation model, pricing, and privacy terms should be confirmed directly with Dentistry.One.",
  introDescription2: "DentaSmart is your Personal AI Dentist, available on iOS and Android. It analyzes submitted mouth photos and supported dental X-rays. Every AI-generated report is reviewed and approved by licensed dentists before delivery.",
  comparisonTable: [
    { factor: "Mouth-photo workflow", optionA: "Available with supported DentaSmart services", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Dental X-ray workflow", optionA: "Free Quick Check shows reduced X-ray findings; full eligible findings require paid access", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Oral Health Score", optionA: "Based only on assessed areas; included with applicable services", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Progress tracking", optionA: "Included with Complete Care", optionB: "Verify current provider details", winner: "tie" },
    { factor: "Price", optionA: "Free Quick Check unlimited; Full Quick Check $19.99 per case", optionB: "Verify current provider price", winner: "tie" },
    { factor: "Platform", optionA: "iOS and Android apps", optionB: "Verify current provider access", winner: "tie" },
    { factor: "Professional-care boundary", optionA: "Image-based assessment; no in-person examination or hands-on treatment", optionB: "Review the provider's current terms", winner: "tie" },
  ],
  optionAProsCons: [
    { text: "Analyzes submitted mouth photos and supported dental X-rays", type: "pro" },
    { text: "Oral Health Score and progress history are available with applicable services", type: "pro" },
    { text: "Published consumer prices make the next purchase decision visible", type: "pro" },
    { text: "Applicable reports offer For You and For Dentist views of the same assessment", type: "pro" },
    { text: "Dr. Din is your 24/7 Personal AI Dentist for report and history questions, subject to plan access", type: "pro" },
    { text: "Requires app download (iOS and Android)", type: "con" },
    { text: "Does not replace an in-person dental examination", type: "neutral" },
  ],
  optionBProsCons: [
    { text: "Confirm the current access method on the Dentistry.One website", type: "neutral" },
    { text: "Confirm current image inputs, report detail, and consultation options", type: "neutral" },
    { text: "Confirm privacy terms and total price before use", type: "neutral" },
  ],
  whoShouldChooseA: {
    title: "Choose DentaSmart if you want",
    description: "Depending on the service and available information, reports can include risk assessment, treatment considerations and suggested timelines to discuss with your dentist.",
    bestFor: [
      "People who have X-rays and want to understand what they show",
      "Anyone who wants to compare completed assessments over time",
      "People preparing for a dental visit who want cost context",
      "People without insurance who want to organize treatment questions and cost context",
    ],
  },
  whoShouldChooseB: {
    title: "Choose Dentistry.One if you want",
    description: "A third-party service whose current workflow and consultation options you have verified directly.",
    bestFor: [
      "People who have confirmed the current access method",
      "People who have reviewed the provider's current consultation options",
      "People who have compared the current price and privacy terms",
    ],
  },
  bottomLine: "Choose based on the image type you have, the output you need, the full price, privacy information, and how each service directs you to professional care. DentaSmart publishes its current consumer prices and analyzes submitted mouth photos and supported dental X-rays. Verify Dentistry.One details directly before comparing.",
  faqs: [
    { q: "Is Dentistry.One SmileScan free?", a: "Verify current access and pricing directly with Dentistry.One. Third-party offers can change and are not controlled by DentaSmart." },
    { q: "Can DentaSmart replace a dentist visit?", a: "No. DentaSmart analyzes submitted mouth photos and supported X-rays and explains findings, treatment considerations, and priorities in reports reviewed and approved by licensed dentists before delivery. It does not replace an in-person examination or hands-on treatment. You and your treating dentist decide your care. Do not wait for an app report if you need urgent care." },
    { q: "Which one supports my image type?", a: "Each DentaSmart assessment requires at least one valid mouth photo or supported X-ray; either or both are accepted. For Treatment Plan Review, a plan or quote is optional and is not enough on its own. Verify Dentistry.One's current supported inputs directly with the provider." },
    { q: "Are Dr. Din answers reviewed by dentists?", a: "Dr. Din is your Personal AI Dentist, available 24/7 within your plan's access limits. It uses dentistry knowledge and your available dental history, analysis and reports for AI answers. Chat answers are not individually reviewed by dentists. Assessment reports are reviewed and approved by licensed dentists before delivery." },
    { q: "How should I compare the services?", a: "Compare supported inputs, report detail, total price, privacy information, and professional-care boundaries. Neither should replace professional examination." },
    { q: "Can I use both?", a: "Using more than one service can create overlapping outputs. Compare privacy terms and costs first, and bring unresolved questions to a licensed dentist." },
  ],
  relatedPages: [
    { name: "Free AI Teeth Scanner", href: "/free-ai-teeth-scanner/", tagline: "How AI teeth scanning works" },
    { name: "Best AI Dental Apps", href: "/best-ai-dental-apps/", tagline: "Learn how to compare options" },
    { name: "DentaSmart vs Dental.com", href: "/vs/dental-com/", tagline: "Compare another provider" },
    { name: "How DentaSmart Works", href: "/how-it-works/", tagline: "See the scanning process" },
  ],
};

export default function VsDentistryOne() {
  return <ComparisonPageTemplate data={data} />;
}
