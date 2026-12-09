import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { pricing } from "@shared/facts";
import { Button } from "@/components/ui/button";
import { trackConversionEvent } from "@/lib/analytics";
import { motion } from "framer-motion";
import { CheckCircle, XCircle, ArrowRight } from "lucide-react";
import { Link, useRoute } from "wouter";

interface ComparisonRow {
  feature: string;
  dentasmart: string;
  competitor: string;
  dentasmartWins?: boolean;
}

interface CompareData {
  title: string;
  metaTitle: string;
  metaDescription: string;
  heroHeading: string;
  heroSubheading: string;
  competitor: string;
  competitorDesc: string;
  dentasmartDesc: string;
  rows: ComparisonRow[];
  verdict: string;
}

const compareData: Record<string, CompareData> = {
  "dentasmart-vs-chatgpt-dental": {
    title: "DentaSmart vs ChatGPT for Dental Questions",
    metaTitle: "DentaSmart vs ChatGPT for Dental Questions | Comparison Guide",
    metaDescription: "Compare DentaSmart, your Personal AI Dentist, with ChatGPT: mouth-photo and supported X-ray analysis, dentist-reviewed reports, history, and Dr. Din.",
    heroHeading: "DentaSmart vs ChatGPT",
    heroSubheading: "If dental questions leave you unsure, compare a general AI chatbot with DentaSmart, your Personal AI Dentist for mouth-photo or supported X-ray analysis.",
    competitor: "ChatGPT",
    competitorDesc: "General-purpose AI chatbot. Verify its current image, memory, privacy, and pricing features directly with the provider.",
    dentasmartDesc: "Your Personal AI Dentist for submitted mouth photos or supported X-rays. Every AI-generated report is reviewed and approved by licensed dentists before delivery.",
    rows: [
      { feature: "Mouth-photo analysis", dentasmart: "AI analysis of valid mouth photos; unlimited Free Quick Check", competitor: "Verify current image features", dentasmartWins: true },
      { feature: "Supported X-ray analysis", dentasmart: "Reduced findings free; full eligible X-ray findings require paid access", competitor: "Verify current image features and limitations", dentasmartWins: true },
      { feature: "Oral Health Score", dentasmart: "0–100 score based on areas the submitted images allow us to assess", competitor: "Verify current features", dentasmartWins: true },
      { feature: "Risk and treatment guidance", dentasmart: "Risk assessment, treatment considerations and suggested timelines, depending on the service and available information", competitor: "Verify current features and limitations", dentasmartWins: true },
      { feature: "Oral health history", dentasmart: "Scores, reports and records from completed checks and saved visits", competitor: "Verify current memory and record features", dentasmartWins: true },
      { feature: "Dental questions", dentasmart: "Dr. Din, your 24/7 Personal AI Dentist, uses dentistry knowledge and your available dental history, analysis and reports. Replies are AI-generated, not individually dentist-reviewed; plan access applies", competitor: "General AI answers; verify current features", dentasmartWins: false },
      { feature: "Report review", dentasmart: "Every AI-generated report is reviewed and approved by licensed dentists before delivery", competitor: "Verify current provider guidance", dentasmartWins: true },
    ],
    verdict: "Use a general chatbot for broad explanations. DentaSmart is available on iOS and Android for image-based assessments, reports and history, with access based on the service or plan. Each assessment needs at least one valid mouth photo or supported X-ray. For Treatment Plan Review, a plan or quote is optional and is not enough on its own. Discuss findings and suggested timing with your dentist; the app does not replace an in-person examination or treatment. For urgent or worsening symptoms, seek prompt dental or medical care instead of waiting for an app report.",
  },
  "dentasmart-vs-teledentistry": {
    title: "DentaSmart vs Teledentistry",
    metaTitle: "DentaSmart vs Teledentistry | Comparison Guide",
    metaDescription: "Compare DentaSmart, your Personal AI Dentist, with virtual dental visits: image analysis, dentist-reviewed reports, oral health history, services, and pricing.",
    heroHeading: "DentaSmart vs Teledentistry",
    heroSubheading: "If getting to a dentist is difficult, compare DentaSmart, your Personal AI Dentist for iOS and Android, with a remote visit from a licensed dental professional.",
    competitor: "Teledentistry",
    competitorDesc: "Remote access to a licensed dental professional. Appointment types, image review, scheduling and fees vary by provider.",
    dentasmartDesc: "Your Personal AI Dentist for submitted mouth photos or supported X-rays. Every AI-generated report is reviewed and approved by licensed dentists before delivery. The app does not provide prescriptions or an in-person examination.",
    rows: [
      { feature: "Access model", dentasmart: "Unlimited Free Quick Check; full eligible X-ray findings require paid access", competitor: "Appointment or provider access varies", dentasmartWins: true },
      { feature: "Report review", dentasmart: "Every AI-generated report is reviewed and approved by licensed dentists before delivery", competitor: "Ask the provider what the visit includes", dentasmartWins: true },
      { feature: "Complete Care Individual", dentasmart: `${pricing.completeCareIndividual.priceFormatted}/year`, competitor: "Verify current provider price", dentasmartWins: true },
      { feature: "Risk and treatment guidance", dentasmart: "Risk assessment, treatment considerations and suggested timelines, depending on the service and available information", competitor: "Ask the provider what is available", dentasmartWins: true },
      { feature: "Image analysis", dentasmart: "AI analysis requiring at least one valid mouth photo or supported X-ray", competitor: "Image review varies by provider", dentasmartWins: true },
      { feature: "Clinical care and prescriptions", dentasmart: "Image-based analysis and reports; no in-person examination or prescriptions", competitor: "Ask the licensed provider what is available", dentasmartWins: false },
      { feature: "Oral health history", dentasmart: "Oral Health Score for assessable areas, past reports and saved visit records", competitor: "Varies by provider", dentasmartWins: true },
    ],
    verdict: "Use DentaSmart to review findings and prepare questions for your dentist. Dr. Din is your Personal AI Dentist, available 24/7 with access based on your service or plan. It uses dentistry knowledge and your available dental history, analysis and reports to explain your oral health. Its answers are AI-generated and are not individually dentist-reviewed. For Treatment Plan Review, a plan or quote is optional; at least one valid mouth photo or supported X-ray is still required. An in-person dental examination and any needed tests remain part of determining care; prescriptions and hands-on treatment require a dental professional. For urgent or worsening symptoms, seek prompt dental or medical care instead of waiting for an app report.",
  },
  "dentasmart-vs-dental-insurance": {
    title: "DentaSmart vs Dental Insurance",
    metaTitle: "DentaSmart vs Dental Insurance | Different Purposes",
    metaDescription: "Compare DentaSmart, your Personal AI Dentist for image analysis, reports, and history, with dental insurance's payment role. DentaSmart is not insurance.",
    heroHeading: "DentaSmart vs Dental Insurance",
    heroSubheading: "Dental costs can make the next step unclear. DentaSmart, your Personal AI Dentist, helps you review oral health information. Dental insurance may help pay for eligible services under its terms. They serve different needs; neither replaces professional care.",
    competitor: "Dental Insurance",
    competitorDesc: "Dental insurance may help pay for eligible dental services according to plan terms. Coverage features and cost-sharing can vary.",
    dentasmartDesc: "Your Personal AI Dentist for submitted mouth photos or supported X-rays, Treatment Plan Review and oral health history. Every AI-generated report is reviewed and approved by licensed dentists before delivery. DentaSmart is not insurance.",
    rows: [
      { feature: "Purpose", dentasmart: "Image analysis, reports, treatment considerations, and oral health tracking", competitor: "May help pay for eligible dental services under plan terms" },
      { feature: "Insurance coverage", dentasmart: "No. DentaSmart is not insurance.", competitor: "Benefits and covered services depend on the plan" },
      { feature: "Dental claims", dentasmart: "Does not pay dental claims", competitor: "Plan payment depends on eligible services and plan terms" },
                { feature: "Professional care", dentasmart: "Does not provide an in-person examination, prescriptions, or hands-on treatment", competitor: "Plan coverage does not replace professional examination or treatment" },
      { feature: "Availability", dentasmart: "Personal AI Dentist app available internationally on iOS and Android", competitor: "May be available through employers, individual plans, or Marketplace options." },
      { feature: "What to review", dentasmart: "Service scope, supported information, and what the service does not provide", competitor: "Premium, deductible, covered services, network rules, waiting periods, and out-of-pocket terms, if applicable" },
    ],
    verdict: "DentaSmart is not dental insurance and does not replace professional care. Review insurance terms separately. Use DentaSmart to review submitted images, treatment considerations and suggested timelines based on the service and available information, and keep oral health records together.",
  },
};

export default function ComparePage() {
  const [, params] = useRoute("/compare/:slug");
  const slug = params?.slug || "";
  const data = slug ? compareData[slug] : null;
  const isInsuranceComparison = slug === "dentasmart-vs-dental-insurance";

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans text-black">
        <Navigation />
        <div className="flex-1 flex items-center justify-center pt-32">
          <div className="text-center">
            <h1 className="text-3xl font-medium text-black mb-4">Comparison Not Found</h1>
            <p className="text-stone-600">The comparison page you are looking for does not exist.</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans text-black">
      <SEO
        title={data.metaTitle}
        description={data.metaDescription}
        canonical={`https://dentasmart.ai/compare/${slug}`}
      />
      <Navigation />

      {/* Hero */}
      <section className={`relative flex items-center overflow-hidden ${isInsuranceComparison ? "min-h-[52vh]" : "min-h-[70vh]"}`}>
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-white to-primary/10" />
        </div>
        <div className={`container relative z-10 px-4 mx-auto max-w-5xl text-center ${isInsuranceComparison ? "py-20 md:py-24" : "pt-40 md:pt-32"}`}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-normal tracking-tight text-black mb-6 leading-tight">
              {data.heroHeading}
            </h1>
            <p className="text-xl text-stone-600 font-light leading-relaxed max-w-3xl mx-auto">
              {data.heroSubheading}
            </p>
          </motion.div>
        </div>
      </section>

      {isInsuranceComparison && (
        <>
          <section className="py-16 bg-white">
            <div className="container px-4 mx-auto max-w-5xl">
              <div className="grid gap-10 md:grid-cols-2">
                <div>
                  <h2 className="text-3xl font-medium text-black mb-4">What dental insurance may do</h2>
                  <p className="text-lg text-stone-600 font-light leading-relaxed">
                    Depending on the plan, dental insurance may help pay for eligible services. When you compare a plan, look at its premium, deductible, copayments or coinsurance, covered services, provider-network rules, waiting periods, annual maximum, and out-of-pocket terms, if they apply.
                  </p>
                </div>
                <div>
                  <h2 className="text-3xl font-medium text-black mb-4">What DentaSmart does</h2>
                  <p className="text-lg text-stone-600 font-light leading-relaxed">
                    DentaSmart offers Free Quick Check, Full Quick Check, Treatment Plan Review, and Complete Care. It analyzes submitted mouth photos or supported X-rays. Depending on the service and available information, reports cover findings, risk assessment, treatment considerations and suggested timelines. Every AI-generated report is reviewed and approved by licensed dentists before delivery. Free Quick Check is unlimited; full eligible X-ray findings require paid access. Complete Care Individual is {pricing.completeCareIndividual.priceFormatted}/year. DentaSmart is not insurance, does not pay dental claims, and does not provide an in-person examination, prescriptions, or hands-on treatment.
                  </p>
                  <Link href="/product-facts/" className="inline-flex mt-4 text-primary font-medium hover:underline">
                    See DentaSmart product facts
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section className="py-16 bg-stone-50">
            <div className="container px-4 mx-auto max-w-5xl">
              <h2 className="text-3xl font-medium text-black mb-8">Key differences</h2>
              <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white" tabIndex={0} aria-label="Comparison table: DentaSmart and dental insurance">
                <table className="w-full min-w-[760px] border-collapse">
                  <thead>
                    <tr>
                      <th scope="col" className="text-left p-4 border-b-2 border-stone-200 text-stone-600 font-medium">Comparison point</th>
                      <th scope="col" className="text-left p-4 border-b-2 border-primary bg-primary/5 text-primary font-medium">DentaSmart</th>
                      <th scope="col" className="text-left p-4 border-b-2 border-stone-200 text-stone-600 font-medium">Dental insurance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row, idx) => (
                      <tr key={idx} className="border-b border-stone-100 last:border-b-0">
                        <th scope="row" className="p-4 text-left align-top font-medium text-black">{row.feature}</th>
                        <td className="p-4 align-top bg-primary/5 text-stone-700">{row.dentasmart}</td>
                        <td className="p-4 align-top text-stone-700">{row.competitor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="py-16 bg-white">
            <div className="container px-4 mx-auto max-w-5xl">
              <div className="grid gap-10 md:grid-cols-2">
                <div>
                  <h2 className="text-3xl font-medium text-black mb-4">What neither replaces</h2>
                  <p className="text-lg text-stone-600 font-light leading-relaxed">
                    Dental insurance may help with eligible costs, but insurance itself does not replace examination or treatment from a dental professional. DentaSmart also does not replace professional dental care. For urgent or worsening symptoms, seek prompt dental or medical care instead of waiting for an app report.
                  </p>
                </div>
                <div>
                  <h2 className="text-3xl font-medium text-black mb-4">Can someone use both?</h2>
                  <p className="text-lg text-stone-600 font-light leading-relaxed">
                    You can use DentaSmart to track your Oral Health Score and history. Dr. Din, your 24/7 Personal AI Dentist, uses dentistry knowledge and your available dental history, analysis and reports to answer questions. Access depends on your service or plan. Dr. Din gives AI answers that are not individually dentist-reviewed. Insurance serves a separate payment role. Whether coverage is useful depends on your plan, expected needs, budget, and circumstances.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="py-16 bg-stone-50">
            <div className="container px-4 mx-auto max-w-5xl">
              <h2 className="text-3xl font-medium text-black mb-6">Questions to compare in your dental plan</h2>
              <div className="grid gap-8 md:grid-cols-2">
                <div className="rounded-2xl bg-white p-7 border border-stone-200">
                  <h3 className="text-xl font-medium text-black mb-4">Questions about a dental plan</h3>
                  <ul className="space-y-3 text-stone-700 leading-relaxed list-disc pl-5">
                    <li>What is the premium and deductible?</li>
                    <li>Which services are covered, and what may you pay out of pocket?</li>
                    <li>Are there provider-network rules, an annual maximum, or waiting periods?</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-white p-7 border border-stone-200">
                  <h3 className="text-xl font-medium text-black mb-4">Questions about DentaSmart</h3>
                  <ul className="space-y-3 text-stone-700 leading-relaxed list-disc pl-5">
                    <li>Which DentaSmart service fits the information you want to understand?</li>
                    <li>Do you have at least one valid mouth photo or supported X-ray? Each assessment needs one or both. For Treatment Plan Review, a plan or quote is optional and is not enough on its own.</li>
                    <li>What does the service not provide?</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <section className="py-14 bg-white">
            <div className="container px-4 mx-auto max-w-5xl">
              <div className="rounded-2xl border border-stone-200 bg-stone-50 p-8">
                <h2 className="text-2xl font-medium text-black mb-3">Sources for dental plan information</h2>
                <p className="text-stone-600 font-light leading-relaxed">
                  Dental plan terms can vary. Review current plan documents before enrolling or using a plan. This page uses consumer guidance from{" "}
                  <a className="text-primary font-medium hover:underline" href="https://www.healthcare.gov/coverage/dental-coverage/">HealthCare.gov: Dental coverage in the Marketplace</a>{" "}
                  and the{" "}
                  <a className="text-primary font-medium hover:underline" href="https://www.ada.org/resources/practice/dental-insurance/typical-dental-plan-benefits-and-limitations">American Dental Association: Typical Dental Plan Benefits and Limitations</a>, plus{" "}
                  <a className="text-primary font-medium hover:underline" href="https://www.bls.gov/news.release/ebs2.nr0.htm">U.S. Bureau of Labor Statistics: Employee Benefits in the United States</a>{" "}
                  for employer dental-benefit availability.
                </p>
              </div>
              <div className="text-center mt-10">
                <Button asChild size="lg" className="bg-primary text-white hover:bg-primary/90 rounded-full px-10 py-7 text-lg font-medium cursor-pointer">
                  <Link href="/pricing/" onClick={() => trackConversionEvent("cta_click", {
                    cta_id: "comparison_pricing_primary",
                    surface: "mid_content",
                    intent: "pricing",
                    destination_type: "internal_route",
                    destination_path: "/pricing/",
                  })}>
                    View DentaSmart services and pricing
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Link>
                </Button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Comparison Table */}
      {!isInsuranceComparison && (
      <section className="py-16 bg-white">
        <div className="container px-4 mx-auto max-w-5xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="text-left p-4 border-b-2 border-stone-200 text-stone-500 font-medium">Feature</th>
                  <th className="text-left p-4 border-b-2 border-primary bg-primary/5 text-primary font-medium">DentaSmart</th>
                  <th className="text-left p-4 border-b-2 border-stone-200 text-stone-500 font-medium">{data.competitor}</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, idx) => (
                  <tr key={idx} className="border-b border-stone-100">
                    <td className="p-4 font-medium text-black">{row.feature}</td>
                    <td className="p-4 bg-primary/5">
                      <div className="flex items-center gap-2">
                        {row.dentasmartWins ? (
                          <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                        ) : (
                          <span className="w-5 h-5 flex-shrink-0" />
                        )}
                        <span className="text-stone-700">{row.dentasmart}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {!row.dentasmartWins ? (
                          <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-stone-300 flex-shrink-0" />
                        )}
                        <span className="text-stone-700">{row.competitor}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Verdict */}
          <div className="mt-12 bg-stone-50 rounded-2xl p-8 border border-stone-100">
            <h2 className="text-2xl font-medium text-black mb-4">The Verdict</h2>
            <p className="text-lg text-stone-600 font-light leading-relaxed">{data.verdict}</p>
          </div>

          <div className="text-center mt-12">
            <Button asChild size="lg" className="bg-primary text-white hover:bg-primary/90 rounded-full px-10 py-7 text-lg font-medium cursor-pointer">
              <Link href="/pricing/" onClick={() => trackConversionEvent("cta_click", {
                cta_id: "comparison_pricing_final",
                surface: "mid_content",
                intent: "pricing",
                destination_type: "internal_route",
                destination_path: "/pricing/",
              })}>
                Compare DentaSmart Services
                <ArrowRight className="w-5 h-5 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
      )}

      <Footer />
    </div>
  );
}
