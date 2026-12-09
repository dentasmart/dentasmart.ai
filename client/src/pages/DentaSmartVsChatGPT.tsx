import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import ExternalSources from "@/components/ExternalSources";
import FAQSchema from "@/components/FAQSchema";
import { Button } from "@/components/ui/button";
import { trackAppDownload, trackConversionEvent, getAppStoreUrl, getPlayStoreUrl } from "@/lib/analytics";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle, MinusCircle, Smartphone, Shield, Clock, TrendingUp, Heart, DollarSign, Users } from "lucide-react";
import { Link } from "wouter";
import { brand } from "@shared/facts";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 },
};

const comparisonRows = [
  { feature: "Built for oral health", dentasmart: "Yes. Designed around teeth, gums, X-rays, symptoms, treatment plans, reports, and dental history.", chatgpt: "General AI assistant that can answer dental questions among many other topics.", dentasmartWins: true },
  { feature: "Mouth photo analysis", dentasmart: "Yes. Analyzes submitted valid mouth photos. Complete Oral Health Checkup also offers optional guided self-examination.", chatgpt: "Can accept images, but not built as a dental monitoring system.", dentasmartWins: true },
  { feature: "Dental X-ray workflow", dentasmart: "Yes. Free Quick Check accepts supported X-rays and shows a reduced subset of eligible finding data. Paid Full Quick Check unlocks the full eligible X-ray findings for one case.", chatgpt: "Verify current image features directly with the provider.", dentasmartWins: true },
  { feature: "Oral Health Score", dentasmart: "Yes. A 0–100 summary based only on the areas DentaSmart could assess from available evidence, with your score history for comparison.", chatgpt: "No dedicated oral-health scoring system.", dentasmartWins: true },
  { feature: "Monitoring over time", dentasmart: "Yes. Compare submitted reports, scores, symptoms, images, and visits, including tooth-level findings where assessed.", chatgpt: "Memory can help personalization, but it is not a dental record or tooth-by-tooth timeline.", dentasmartWins: true },
  { feature: "Treatment Plan Review", dentasmart: "Yes. The paid service uses submitted images and supporting information to explain treatment considerations, priorities, and suggested timelines where supported. A dentist's plan or quote is optional. Licensed dentists review and approve the report before delivery.", chatgpt: "Can explain general dental terms, but does not provide a DentaSmart Treatment Plan Review.", dentasmartWins: true },
  { feature: "Cost context", dentasmart: "Yes. Helps you understand submitted treatment costs and prepare questions; it is not a provider quote or savings guarantee.", chatgpt: "General cost explanations only.", dentasmartWins: true },
  { feature: "Family oral-health tracking", dentasmart: "Yes. Complete Care Family includes separate profiles and records for up to 4 total members, including the account holder.", chatgpt: "Not designed for family dental profiles.", dentasmartWins: true },
  { feature: "Dentist visit history", dentasmart: "Yes. Stores visits, prescriptions, bills, notes, reports, images, and X-rays.", chatgpt: "Not built as a dental record system.", dentasmartWins: true },
  { feature: "Dr. Din", dentasmart: "Your 24/7 Personal AI Dentist uses dentistry knowledge and your available dental history, analysis and reports for AI answers. Individual replies are not reviewed by a dentist. Access depends on your plan or service.", chatgpt: "General chatbot without DentaSmart report context.", dentasmartWins: true },
  { feature: "Best use", dentasmart: "Free Quick Checks, Treatment Plan Review, oral health monitoring, cost context, and family dental records.", chatgpt: "General Q&A and broad explanations. Verify current features directly.", dentasmartWins: false },
];

const faqs = [
  { question: "Can ChatGPT analyze dental images?", answer: "Third-party image features can change, so verify ChatGPT's current capabilities and professional-care boundaries directly. DentaSmart analyzes submitted mouth photos and supported dental X-rays, with reports reviewed and approved by licensed dentists before delivery." },
  { question: "Does ChatGPT have memory for dental conversations?", answer: "Third-party memory and privacy features can change, so review the provider's current terms. DentaSmart can organize supported reports, scores, visits, and treatment-plan information in an oral health record." },
  { question: "Is DentaSmart a replacement for a dentist?", answer: "No. DentaSmart explains image findings and treatment considerations and keeps oral health records together. Every AI-generated report is reviewed and approved by licensed dentists before delivery. The app does not replace an in-person dental examination or hands-on treatment. Your treating dentist examines you and determines your care." },
  { question: "Can DentaSmart help me understand a treatment plan?", answer: "Yes. DentaSmart's paid Treatment Plan Review can explain treatment considerations, priorities, suggested timelines, and questions to discuss, based on available information. At least one valid mouth photo or supported X-ray is required. A dentist's plan or quote is optional and is not enough on its own. Licensed dentists review and approve the report before delivery." },
  { question: "How much does DentaSmart cost compared to ChatGPT?", answer: "Third-party pricing can change, so verify ChatGPT's current terms directly. DentaSmart offers unlimited Free Quick Checks, Full Quick Check for $19.99 per case, Treatment Plan Review for $29.99 per case, and Complete Care individual and family annual plans." },
  { question: "Can I use both DentaSmart and ChatGPT?", answer: "Yes. Use ChatGPT for general explanations about dental topics. DentaSmart is your Personal AI Dentist for submitted image analysis, reports, and oral health history, with features based on your service and available information." },
  { question: "Does DentaSmart organize tooth history?", answer: "DentaSmart can organize tooth records, treatments, images, and notes over time so you can compare findings and discuss changes with your dentist." },
  { question: "What about reminders?", answer: "DentaSmart provides personalized weekly oral-health tips and reminders in the app. Follow your dentist's care schedule. Seek prompt dental or medical care for urgent or worsening symptoms, and emergency care for severe symptoms. Do not wait for an app report or reminder." },
];

export default function DentaSmartVsChatGPT() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans text-black selection:bg-primary/20">
      <SEO
        title="DentaSmart vs ChatGPT for Dental Questions | Comparison Guide"
        description="Compare DentaSmart, your Personal AI Dentist, with ChatGPT: submitted image analysis, dentist-reviewed and approved reports, records, pricing, and Dr. Din."
        canonical="https://dentasmart.ai/compare/dentasmart-vs-chatgpt-dental"
        keywords="dentasmart vs chatgpt, chatgpt dental advice, ai dental app, chatgpt for teeth, dentasmart comparison, ai oral health"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "MedicalWebPage",
            name: "DentaSmart vs ChatGPT for Dental Questions",
            description: "Compare DentaSmart, your Personal AI Dentist, with ChatGPT: submitted image analysis, dentist-reviewed and approved reports, records, pricing, and Dr. Din.",
            url: "https://dentasmart.ai/compare/dentasmart-vs-chatgpt-dental",
            inLanguage: "en-US",
            isPartOf: { "@type": "WebSite", name: "DentaSmart", url: "https://dentasmart.ai" },
            audience: { "@type": "MedicalAudience", name: "Patients" },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: "https://dentasmart.ai" },
              { "@type": "ListItem", position: 2, name: "Compare", item: "https://dentasmart.ai/compare/dentasmart-vs-chatgpt-dental" },
            ],
          },
        ]}
      />
      <FAQSchema faqs={faqs} />
      <Navigation />

      {/* ═══════════════════════════════════════════════════════════════════
          HERO SECTION
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="relative flex items-center overflow-hidden bg-gradient-to-br from-white via-accent/5 to-primary/5">
        <div className="absolute inset-0 z-0 opacity-30">
          <div className="absolute top-20 right-20 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute bottom-10 left-10 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
        </div>
        <div className="container relative z-10 px-4 mx-auto max-w-6xl pt-40 pb-12 md:pt-36 md:pb-16">
          <motion.div {...fadeUp}>
            <div className="inline-flex items-center gap-2 bg-primary/10 px-4 py-2 rounded-full text-teal-700 text-sm font-medium mb-6">
              <Shield className="w-4 h-4" /> Product Comparison
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-normal tracking-tight text-black mb-4 leading-[1.1] max-w-5xl">
              DentaSmart vs ChatGPT:{" "}
              <span className="italic text-teal-700">Personal AI Dentist vs general chatbot</span>
            </h1>
            <p className="text-lg md:text-xl text-stone-600 font-light leading-relaxed max-w-3xl mb-4">
              ChatGPT can answer general questions. DentaSmart is your Personal AI Dentist. It analyzes submitted mouth photos and supported X-rays, explains findings and treatment considerations, and keeps oral health records together. Every AI-generated report is reviewed and approved by licensed dentists before delivery. Neither service replaces an in-person dental examination.
            </p>
            <p className="text-sm text-stone-500 mb-8 font-medium">
              {brand.tagline}
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Button asChild size="lg" className="bg-teal-700 text-white hover:bg-teal-800 rounded-full px-8 py-6 text-base font-medium cursor-pointer transition-all hover:scale-105 shadow-lg w-full sm:w-auto">
                <Link href="/download/" onClick={() => trackConversionEvent("download_hub_open", {
                  cta_id: "vs_chatgpt_hero_free_quick_check",
                  surface: "hero",
                  intent: "quick_check",
                  destination_type: "internal_route",
                  destination_path: "/download/",
                })}>
                  Start with a Free Quick Check
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-teal-700 text-teal-700 hover:bg-teal-50 rounded-full px-8 py-6 text-base font-medium cursor-pointer w-full sm:w-auto">
                <Link href="/pricing/#treatment-plan-review" onClick={() => trackConversionEvent("cta_click", {
                  cta_id: "vs_chatgpt_hero_treatment_plan_review",
                  surface: "hero",
                  intent: "treatment_plan_review",
                  destination_type: "internal_route",
                  destination_path: "/pricing/",
                })}>
                  Review a Treatment Plan
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-5 bg-stone-50 border-y border-stone-100">
        <div className="container px-4 mx-auto max-w-4xl">
          <p className="text-sm text-stone-600 leading-relaxed">
            <span className="font-medium text-stone-800">Comparison scope:</span> DentaSmart-controlled product details are maintained in our <Link href="/product-facts/" className="text-action underline underline-offset-2 hover:text-action-hover">Product Facts</Link> page. Third-party capabilities and pricing can change, so verify them directly with the provider before making a decision.
          </p>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          THE SIMPLE ANSWER
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-white border-b border-stone-100">
        <div className="container px-4 mx-auto max-w-4xl">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-6">
              The simple answer
            </h2>
            <div className="bg-stone-50 rounded-2xl p-6 md:p-8 border border-stone-100 mb-6">
              <p className="text-lg md:text-xl text-stone-800 font-medium leading-relaxed mb-4">
                Use ChatGPT when you want a general explanation.
              </p>
              <p className="text-lg md:text-xl text-teal-700 font-medium leading-relaxed">
                Use DentaSmart when the question is about <span className="italic">your</span> mouth.
              </p>
            </div>
            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed mb-4">
              ChatGPT can explain dental terms, procedures, and general oral-health concepts.
            </p>
            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed">
              Each DentaSmart assessment requires at least one valid mouth photo or supported X-ray; you can submit both. A treatment plan or quote is optional for Treatment Plan Review and is not enough on its own. Depending on your service and available information, reports can include risk assessment, treatment considerations, and suggested timelines. Compare your Oral Health Score history and ask Dr. Din about your reports.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          COMPARISON TABLE
      ═══════════════════════════════════════════════════════════════════ */}
      <section id="comparison-table" className="py-12 bg-stone-50">
        <div className="container px-4 mx-auto max-w-6xl">
          <motion.div {...fadeUp} className="mb-8">
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-2">
              DentaSmart vs ChatGPT: side by side
            </h2>
            <p className="text-base md:text-lg text-stone-600 font-light max-w-3xl">
              Here is how they compare on the factors that matter for your oral health.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="-mx-4 md:mx-0 overflow-x-auto"
          >
            <table className="w-full bg-white rounded-none md:rounded-2xl overflow-hidden border border-stone-200 min-w-[650px]">
              <thead>
                <tr className="bg-stone-900 text-white">
                  <th className="text-left py-3 px-3 md:px-5 font-medium text-xs md:text-sm w-[22%]">Feature</th>
                  <th className="text-left py-3 px-3 md:px-5 font-medium text-xs md:text-sm w-[42%]">
                    <span className="text-primary">DentaSmart</span>
                  </th>
                  <th className="text-left py-3 px-3 md:px-5 font-medium text-xs md:text-sm w-[36%]">ChatGPT</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row, idx) => (
                  <tr key={idx} className={`border-t border-stone-100 ${idx % 2 === 0 ? "bg-white" : "bg-stone-50/50"}`}>
                    <td className="py-3 px-3 md:px-5 font-medium text-black text-xs md:text-sm">{row.feature}</td>
                    <td className="py-3 px-3 md:px-5 text-xs md:text-sm">
                      <div className="flex items-start gap-2">
                        {row.dentasmartWins ? (
                          <CheckCircle className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                        ) : (
                          <MinusCircle className="w-4 h-4 text-stone-400 flex-shrink-0 mt-0.5" />
                        )}
                        <span className={row.dentasmartWins ? "text-stone-800 font-medium" : "text-stone-700"}>{row.dentasmart}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 md:px-5 text-xs md:text-sm">
                      <div className="flex items-start gap-2">
                        {!row.dentasmartWins ? (
                          <CheckCircle className="w-4 h-4 text-stone-500 flex-shrink-0 mt-0.5" />
                        ) : (
                          <MinusCircle className="w-4 h-4 text-stone-300 flex-shrink-0 mt-0.5" />
                        )}
                        <span className="text-stone-600">{row.chatgpt}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>

          {/* CTA after table */}
          <div className="text-center mt-10">
            <Button asChild size="lg" className="bg-teal-700 text-white hover:bg-teal-800 rounded-full px-8 py-6 text-base font-medium cursor-pointer transition-all hover:scale-105 shadow-lg">
              <Link href="/download/" onClick={() => trackConversionEvent("download_hub_open", {
                cta_id: "vs_chatgpt_table_free_quick_check",
                surface: "mid_content",
                intent: "quick_check",
                destination_type: "internal_route",
                destination_path: "/download/",
              })}>
                Start with a Free Quick Check <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          STORY SECTION
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-white">
        <div className="container px-4 mx-auto max-w-4xl">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-6 leading-tight">
              Dental questions can be hard to act on
            </h2>
            <div className="space-y-3 mb-8">
              {[
                "A little sensitivity.",
                "Bleeding gums.",
                "A toothache that comes and goes.",
                "A treatment plan that feels too expensive.",
                "A dentist recommending a crown, root canal, implant, or extraction.",
              ].map((line, idx) => (
                <p key={idx} className="text-lg text-stone-700 font-light">{line}</p>
              ))}
            </div>
            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed mb-6">
              It can be hard to decide what to do when symptoms, treatment options, and costs are unclear.
            </p>
            <div className="bg-primary/5 rounded-2xl p-6 md:p-8 border border-primary/10 mb-6">
              <p className="text-lg md:text-xl text-black font-medium mb-4">
                See findings based on what you submit.
              </p>
              <p className="text-base text-stone-700 leading-relaxed">
                Depending on your service and available information, DentaSmart can explain image findings, assess risk, and outline treatment considerations with suggested timelines to discuss with your dentist.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <p className="text-stone-500 text-sm">ChatGPT can explain dental topics.</p>
              <p className="text-primary text-sm font-medium">DentaSmart helps you manage your oral health.</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          WHEN TO USE EACH
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-stone-50">
        <div className="container px-4 mx-auto max-w-6xl">
          <motion.div {...fadeUp} className="mb-8">
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-2">
              When to use each
            </h2>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* ChatGPT Card */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="bg-white rounded-2xl p-6 md:p-8 border border-stone-200"
            >
              <h3 className="text-xl font-medium text-stone-800 mb-4">Use ChatGPT for:</h3>
              <div className="space-y-3">
                {[
                  "General dental questions",
                  "Definitions of dental terms",
                  "Basic explanations of procedures",
                  "Preparing a list of questions for your dentist",
                  "Understanding broad oral-health concepts",
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <MinusCircle className="w-4 h-4 text-stone-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm md:text-base text-stone-600">{item}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* DentaSmart Card */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="bg-white rounded-2xl p-6 md:p-8 border border-primary/20 shadow-sm"
            >
              <h3 className="text-xl font-medium text-primary mb-4">Use DentaSmart for:</h3>
              <div className="space-y-3">
                {[
                  "Checking your own teeth and gums",
                  "Reviewing submitted mouth photos or supported dental X-rays",
                  "Getting your Oral Health Score and comparing its history",
                  "Comparing assessed findings over time",
                  "Understanding treatment considerations and suggested timelines where supported",
                  "Reviewing a treatment plan, if you have one",
                  "Saving dental visit history",
                  "Tracking family oral health",
                  "Asking Dr. Din about your reports, findings, score, and next questions",
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-sm md:text-base text-stone-800">{item}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          PRODUCT DIFFERENTIATION: REMEMBERS YOUR MOUTH
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-stone-900 text-white">
        <div className="container px-4 mx-auto max-w-4xl">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl md:text-4xl font-normal text-white mb-6 leading-tight">
              Keep your oral health history together
            </h2>
            <p className="text-base md:text-lg text-stone-300 font-light leading-relaxed mb-6">
              Supported DentaSmart services can help organize mouth images, X-rays, treatment plans, scores, visits, reports, and notes in one place.
            </p>
            <p className="text-base md:text-lg text-stone-300 font-light leading-relaxed mb-8">
              Compare earlier reports and scores with new findings to track the areas assessed over time.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { icon: <TrendingUp className="w-5 h-5" />, text: "Compare past and current scores" },
                { icon: <Shield className="w-5 h-5" />, text: "Review changes in assessed findings" },
                { icon: <Heart className="w-5 h-5" />, text: "Understand findings marked for attention" },
                { icon: <Clock className="w-5 h-5" />, text: "Discuss follow-up timing with your dentist" },
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="text-primary flex-shrink-0 mt-0.5">{item.icon}</div>
                  <p className="text-sm md:text-base text-stone-200">{item.text}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          LIFETIME COMPANION + PROACTIVE TIPS
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-white">
        <div className="container px-4 mx-auto max-w-6xl">
          <motion.div {...fadeUp} className="mb-8">
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-3 leading-tight">
              Your oral health over time
            </h2>
            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed max-w-3xl">
              Keep reports, scores, and dentist-visit records together so you can review changes in the areas assessed over time.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: <TrendingUp className="w-6 h-6 text-primary" />,
                title: "Tooth history",
                desc: "Review findings tied to assessed teeth and compare supported records over time. Discuss changes and follow-up with your dentist.",
              },
              {
                icon: <Clock className="w-6 h-6 text-primary" />,
                title: "Weekly tips and reminders",
                desc: "Get personalized weekly oral-health tips and reminders in the app to support follow-up. They do not guarantee prevention or detection of every issue.",
              },
              {
                icon: <Shield className="w-6 h-6 text-primary" />,
                title: "Risk Assessment",
                desc: "Review risk summaries when the assessment supports them, including findings to monitor and possible risks of delaying care. Missing evidence is not a normal finding.",
              },
            ].map((card, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1, duration: 0.5 }}
                className="bg-stone-50 rounded-2xl p-6 border border-stone-100"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                  {card.icon}
                </div>
                <h3 className="text-lg font-medium text-black mb-2">{card.title}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{card.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          COST CLARITY SECTION
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-stone-50">
        <div className="container px-4 mx-auto max-w-4xl">
          <motion.div {...fadeUp}>
            <div className="flex items-center gap-3 mb-4">
              <DollarSign className="w-6 h-6 text-primary" />
              <h2 className="text-3xl md:text-4xl font-normal text-black leading-tight">
                Understand the plan and its costs
              </h2>
            </div>
            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed mb-6">
              Dental costs become stressful when you do not know:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              {[
                "Do I really need this treatment?",
                "Can this tooth be saved?",
                "Is the cost reasonable?",
                "What happens if I wait?",
                "Is there another option?",
                "Which treatment should happen first?",
              ].map((q, idx) => (
                <div key={idx} className="flex items-start gap-3 bg-white rounded-xl p-4 border border-stone-100">
                  <span className="text-primary font-medium text-sm">?</span>
                  <p className="text-sm text-stone-700">{q}</p>
                </div>
              ))}
            </div>
            <p className="text-base text-stone-700 leading-relaxed mb-4">
              DentaSmart can explain submitted recommendations, possible options, timing, and cost context where the information supports them. It does not decide whether treatment is necessary or guarantee savings. Discuss treatment decisions and fees with your dentist.
            </p>
            <div className="bg-primary/5 rounded-xl p-5 border border-primary/10">
              <p className="text-sm text-stone-500 mb-1">ChatGPT can explain what a root canal is.</p>
              <p className="text-sm text-primary font-medium">DentaSmart helps you organize the recommendation and prepare questions to discuss with your dentist.</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          TREATMENT CONSIDERATIONS
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-white">
        <div className="container px-4 mx-auto max-w-6xl">
          <motion.div {...fadeUp} className="mb-8">
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-3 leading-tight">
              Treatment considerations based on your information
            </h2>
            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed max-w-3xl">
              Depending on the service and available information, your DentaSmart report can explain findings, risks, treatment considerations, and suggested timelines.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { icon: <Smartphone className="w-5 h-5 text-primary" />, title: "Based on your submitted images", desc: "DentaSmart analyzes valid mouth photos and supported X-rays you submit. Findings cover only the areas it could assess." },
              { icon: <Users className="w-5 h-5 text-primary" />, title: "Connected to your history", desc: "Saved reports, scores, and visits can add context to later assessments where supported." },
              { icon: <TrendingUp className="w-5 h-5 text-primary" />, title: "Compare records over time", desc: "Review earlier supported records alongside newer information and discuss changes with a dentist." },
              { icon: <DollarSign className="w-5 h-5 text-primary" />, title: "Cost context", desc: "Review submitted cost information and prepare questions about fees. This is not a provider quote or a savings guarantee." },
            ].map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1, duration: 0.5 }}
                className="flex items-start gap-4 bg-stone-50 rounded-xl p-5 border border-stone-100"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  {item.icon}
                </div>
                <div>
                  <h3 className="text-base font-medium text-black mb-1">{item.title}</h3>
                  <p className="text-sm text-stone-600 leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          FAQ SECTION
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-12 bg-stone-50">
        <div className="container px-4 mx-auto max-w-4xl">
          <motion.div {...fadeUp} className="mb-8">
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-2">
              Common questions about DentaSmart vs ChatGPT
            </h2>
          </motion.div>
          <div className="space-y-3 md:space-y-4">
            {faqs.map((faq, idx) => (
              <motion.details
                key={idx}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.05, duration: 0.4 }}
                className="group bg-white rounded-xl border border-stone-100 overflow-hidden"
              >
                <summary className="flex items-center justify-between p-4 md:p-5 cursor-pointer list-none">
                  <h3 className="text-sm md:text-base font-medium text-black pr-4">{faq.question}</h3>
                  <span className="text-primary text-xl flex-shrink-0 group-open:rotate-45 transition-transform duration-200">+</span>
                </summary>
                <div className="px-4 pb-4 pt-0 md:px-5 md:pb-5">
                  <p className="text-stone-600 font-light leading-relaxed text-xs md:text-sm">{faq.answer}</p>
                </div>
              </motion.details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          FINAL CTA
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-14 bg-teal-800 text-white">
        <div className="container px-4 mx-auto max-w-4xl text-center">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl md:text-4xl font-normal text-white mb-4 leading-tight">
              Review your oral health with DentaSmart
            </h2>
            <p className="text-base md:text-lg text-white/80 font-light leading-relaxed max-w-2xl mx-auto mb-4">
              Your Personal AI Dentist analyzes submitted mouth photos and supported X-rays. Reports explain findings, priorities, and treatment considerations based on the service and available information. Licensed dentists review and approve every AI-generated report before delivery. Use the report to prepare for care, not to replace an in-person examination.
            </p>
            <p className="text-white/90 font-medium mb-8">Start with unlimited Free Quick Checks or compare Full Quick Check, Treatment Plan Review, and Complete Care.</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button asChild size="lg" className="bg-white text-teal-700 hover:bg-stone-100 rounded-full px-8 py-6 text-base font-medium cursor-pointer transition-all hover:scale-105 shadow-lg w-full sm:w-auto">
                <Link href="/download/" onClick={() => trackConversionEvent("download_hub_open", {
                  cta_id: "vs_chatgpt_final_free_quick_check",
                  surface: "mid_content",
                  intent: "quick_check",
                  destination_type: "internal_route",
                  destination_path: "/download/",
                })}>
                  <Smartphone className="w-4 h-4 mr-2" /> Start with a Free Quick Check
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 rounded-full px-8 py-6 text-base font-medium cursor-pointer w-full sm:w-auto">
                <Link href="/pricing/#treatment-plan-review" onClick={() => trackConversionEvent("cta_click", {
                  cta_id: "vs_chatgpt_final_treatment_plan_review",
                  surface: "mid_content",
                  intent: "treatment_plan_review",
                  destination_type: "internal_route",
                  destination_path: "/pricing/",
                })}>
                  Review a Treatment Plan
                </Link>
              </Button>
            </div>
            <p className="mt-6 text-sm text-white/60">
              Available on{" "}
              <a href={getAppStoreUrl("vs_chatgpt_cta")} target="_blank" rel="noopener noreferrer" className="text-white/80 hover:text-white underline" onClick={() => trackAppDownload("ios", "vs_chatgpt_cta")}>iOS</a>
              {" "}and{" "}
              <a href={getPlayStoreUrl("vs_chatgpt_cta")} target="_blank" rel="noopener noreferrer" className="text-white/80 hover:text-white underline" onClick={() => trackAppDownload("android", "vs_chatgpt_cta")}>Android</a>.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          RELATED PAGES
      ═══════════════════════════════════════════════════════════════════ */}
      <section className="py-8 bg-white">
        <div className="container px-4 mx-auto max-w-6xl">
          <h2 className="text-lg font-medium text-black mb-4">Related Guides</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { name: "How DentaSmart Works", href: "/how-it-works/", tagline: "See the full process in 3 steps." },
              { name: "DentaSmart vs Teledentistry", href: "/compare/dentasmart-vs-teledentistry/", tagline: "AI analysis vs video calls." },
              { name: "DentaSmart Pricing", href: "/pricing/", tagline: "Plans for every need." },
              { name: "Free AI Teeth Scanner", href: "/free-ai-teeth-scanner/", tagline: "Learn how AI scanning works." },
            ].map((page, idx) => (
              <Link key={idx} href={page.href}>
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(idx * 0.05, 0.3), duration: 0.4 }}
                  className="bg-stone-50 rounded-xl p-4 border border-stone-100 hover:border-primary/30 hover:shadow-md transition-all cursor-pointer h-full"
                >
                  <h3 className="text-base font-medium text-black mb-1">{page.name}</h3>
                  <p className="text-stone-500 font-light text-xs leading-relaxed line-clamp-2 mb-2">{page.tagline}</p>
                  <span className="inline-flex items-center gap-1 text-primary text-xs font-medium">
                    Read more <ArrowRight className="w-3 h-3" />
                  </span>
                </motion.div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════
          DOWNLOAD SECTION (for scroll target)
      ═══════════════════════════════════════════════════════════════════ */}
      <section id="download-cta" className="py-12 bg-stone-50 border-t border-stone-100">
        <div className="container px-4 mx-auto max-w-4xl">
          <div className="text-center mb-8">
            <h2 className="text-3xl md:text-4xl font-normal text-black mb-3">
              Download DentaSmart
            </h2>
            <p className="text-lg text-stone-600 font-light">
              The app is free to download. Paid services have separate prices.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* iOS */}
            <div className="flex flex-col items-center space-y-4 p-6 rounded-2xl bg-white border border-stone-100">
              <div className="w-14 h-14 bg-black text-white rounded-full flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.21-1.96 1.07-3.11-1.05.05-2.31.74-3.03 1.59-.67.79-1.25 2.05-1.09 3.2 1.17.09 2.35-.84 3.05-1.68" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-black">iOS</h3>
              <a
                href={getAppStoreUrl("vs_chatgpt_download")}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
                onClick={() => trackAppDownload("ios", "vs_chatgpt_download")}
              >
                <Button className="w-full bg-black text-white hover:bg-stone-800 rounded-full py-5 text-base font-medium cursor-pointer">
                  Download on App Store
                </Button>
              </a>
              <p className="text-xs text-stone-500">Available now on the App Store.</p>
            </div>
            {/* Android */}
            <div className="flex flex-col items-center space-y-4 p-6 rounded-2xl bg-white border border-stone-100">
              <div className="w-14 h-14 bg-[#3DDC84] text-white rounded-full flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current">
                  <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 0 0-.83.22l-1.88 3.24a11.463 11.463 0 0 0-8.94 0L5.65 5.67a.643.643 0 0 0-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"/>
                </svg>
              </div>
              <h3 className="text-lg font-medium text-black">Android</h3>
              <a
                href={getPlayStoreUrl("vs_chatgpt_download")}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
                onClick={() => trackAppDownload("android", "vs_chatgpt_download")}
              >
                <Button className="w-full bg-[#3DDC84] text-black hover:bg-[#3DDC84]/90 rounded-full py-5 text-base font-medium cursor-pointer">
                  Get on Google Play
                </Button>
              </a>
              <p className="text-xs text-stone-500">Available now on Google Play.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-8 bg-white">
        <div className="container px-4 mx-auto max-w-4xl">
          <ExternalSources route="/compare/dentasmart-vs-chatgpt-dental/" heading="Provider information" />
        </div>
      </section>

      <Footer />
    </div>
  );
}
