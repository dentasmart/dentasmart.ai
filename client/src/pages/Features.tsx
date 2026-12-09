import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { DownloadSection } from "@/components/DownloadSection";
import ExternalSources from "@/components/ExternalSources";
import { BenefitsCarousel } from "@/components/BenefitsCarousel";
import { Lock, Check } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";

export default function Features() {
  const features: { title: string; description: string; points: string[]; image: string; isPhone?: boolean }[] = [
    {
      title: "Start with a Free Quick Check",
      description: "Each DentaSmart assessment requires at least one valid mouth photo or supported X-ray. You can add both; mouth photos do not require an X-ray.\n\nFree Quick Check is unlimited. If you add supported X-rays, the free report shows a reduced subset of eligible findings. The paid Full Quick Check unlocks full eligible X-ray findings for one case.",
      points: [
        "Unlimited Free Checks: Start again whenever you have new information.",
        "Flexible Inputs: Use mouth photos, supported X-rays, or both.",
        "Clear Upgrade: Full Quick Check unlocks full eligible X-ray insights for one case."
      ],
      image: "/manus-storage/dentasmart-app-free-quick-check_303190e3.webp",
      isPhone: true
    },
    {
      title: "Guided Self-Examination",
      description: "Symptoms and observations can add useful context to an image.\n\nWhen offered in Complete Oral Health Checkup, optional guided self-examination helps you record what you notice alongside your images. Follow the safe in-app instructions; these observations do not replace an in-person examination.",
      points: [
        "Symptoms: Record tenderness and pain patterns you notice.",
        "Sensitivity: Describe where and when sensitivity occurs.",
        "Visual observations: Describe the area of concern with the available prompts."
      ],
      image: "/manus-storage/public/dentasmart-app-guided-examination_e7cce448.webp",
      isPhone: true
    },
    {
      title: "Reports for You and Your Dentist",
      description: "Every AI-generated report is reviewed and approved by licensed dentists before delivery.\n\nRead detailed findings linked to your submitted mouth photos and supported X-rays, with plain-language explanations and an Oral Health Score. Depending on the service and available information, reports can include treatment considerations, suggested timelines, priorities, and risk assessment to discuss with your dentist. Reports do not replace an in-person examination. Report formats and actions depend on the selected service.",
      points: [
        "For You: Understand findings, score context, and what to watch for.",
        "For Dentist: More technical detail when that report format is included.",
        "Report Sections: Move between score, findings, images, and next steps."
      ],
      image: "/manus-storage/public/dentasmart-app-xray-analysis_f7d36a9f.webp",
      isPhone: true
    },
    {
      title: "Detailed X-Ray Analysis",
      description: "DentaSmart analyzes supported dental X-rays and links findings to the submitted view. Color-coded overlays and detailed explanations help you review areas that may need attention, what findings mean, and what to watch for.",
      points: [
        "Visual Context: See color-coded overlays that make areas easier to discuss.",
        "Plain English: Read explanations alongside dental terms.",
        "Visit Preparation: Use findings to prepare questions for your dentist."
      ],
      image: "/manus-storage/public/dentasmart-app-xray-analysis_f7d36a9f.webp"
    },
    {
      title: "Track Changes Between Visits",
      description: "A photo history can help you notice when something looks different.\n\nWith each new check, you can add mouth photos and compare findings with earlier reports. If you notice pain, swelling, bleeding, or another urgent or worsening change, seek prompt dental or medical care. Do not wait for an app report.",
      points: [
        "New Photos: Add mouth images when you have a change to record.",
        "Change Tracking: Compare visible changes across your saved records.",
        "Between Visits: Keep photo-based findings and records together."
      ],
      image: "/manus-storage/dentasmart-app-history_155206e4.webp",
      isPhone: true
    },
    {
      title: "Treatment Considerations and Suggested Timelines",
      description: "DentaSmart reports can explain treatment considerations, possible alternatives and suggested timelines, depending on the service and information you submit. Review what each option involves, then discuss your care with your treating dentist.",
      points: [
        "Assessment Context: Guidance based on the information you submit.",
        "Possible Alternatives: Review other approaches where included.",
        "Suggested Timing: Keep proposed next steps with your report."
      ],
      image: "/manus-storage/public/dentasmart-app-treatment-considerations_7fcd96e2.webp"
    },
    {
      title: "Your Oral Health History",
      description: "Compare scores, reports, findings, and dental-visit history over time. Your history keeps earlier information available between visits so you can see what changed in the areas assessed.",
      points: [
        "Visual Record: Compare available scores and findings over time.",
        "History View: Keep reports and dental-visit records together.",
        "Visit Context: Refer to earlier findings in a dental conversation."
      ],
      image: "/manus-storage/dentasmart-app-history_155206e4.webp"
    },
    {
      title: "Review Your Risk Assessment",
      description: "Depending on your assessment and the information available, reports can summarize risk factors and considerations if care is delayed. Keep recurring findings and relevant habits in view, then discuss them with your dentist.",
      points: [
        "Risk Summary: Review factors supported by your assessment.",
        "Follow-Up Prompts: Keep track of areas you plan to revisit.",
        "Professional Boundary: Bring persistent or urgent concerns to a dentist."
      ],
      image: "/manus-storage/public/dentasmart-app-risk-assessment_2facea9c.webp"
    },
    {
      title: "Your Oral Health Score Over Time",
      description: "Your Oral Health Score is a 0-100 summary of the areas DentaSmart could assess from your submitted information. Areas that could not be assessed are not counted as healthy. Quick Check, Complete Oral Health Checkup, and Treatment Plan Review share one score history. Each report keeps its own score.",
      points: [
        "At-a-Glance Summary: Review your score and its assessed coverage.",
        "History View: Compare your score with your earlier records.",
        "Conversation Starter: Use changes to prepare questions for your dentist."
      ],
      image: "/manus-storage/dentasmart-app-oral-health-score_ef84a3c3.webp",
      isPhone: true
    },
    {
      title: "Talk to Dr. Din",
      description: "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to explain findings, your Oral Health Score, treatment considerations and suggested timing. Ask everyday oral-health questions too, within your plan's message allowance. Individual chat replies are AI-generated and are not individually reviewed by a dentist. Dr. Din cannot examine you or provide hands-on care.",
      points: [
        "Plain-Language Help: Review report language and common dental terms.",
        "Question Preparation: Organize what to discuss with a dentist.",
        "Oral-Health Conversations: Ask follow-up questions about your reports and dental topics."
      ],
      image: "/manus-storage/public/dentasmart-app-dr-din-report_3021ed15.webp",
      isPhone: true
    },
    {
      title: "Reminders and Report Updates",
      description: "Use notifications to keep track of report readiness and oral-health reminders.\n\nDentaSmart can show in-app reminders and device notifications when a report is ready or when an oral-health task is due. The notification controls available depend on the app and device settings.",
      points: [
        "Report Ready: See when a completed report is available.",
        "Oral-Health Tasks: Keep scheduled reminders in view.",
        "Device Controls: Manage notification access through supported settings."
      ],
      image: "/manus-storage/dentasmart-app-notifications_8daaeb1e.webp",
      isPhone: true
    },
    {
      title: "Cost Context Before You Commit",
      description: "Depending on your service and available information, reports can include estimated treatment costs. Treatment Plan Review helps you consider options, suggested timing, and questions for your dentist. It requires at least one valid mouth photo or supported X-ray; a treatment plan or quote is optional and is not enough on its own. Cost estimates are not provider quotes and may vary by location, case, and dentist. You and your treating dentist decide your care.",
      points: [
        "Cost Estimates: Review available estimates for treatment options.",
        "Plan Questions: Identify what to clarify before accepting treatment.",
        "Budget Planning: Use estimates to prepare for a cost discussion."
      ],
      image: "/manus-storage/public/dentasmart-app-treatment-review-images_1c2cfc71.webp",
      isPhone: true
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 font-sans text-stone-900 selection:bg-stone-200">
      <SEO
        title="DentaSmart Features | Oral Health Reports and Tracking"
        description="Explore your Personal AI Dentist: dentist-reviewed photo and supported X-ray analysis, treatment considerations, timelines, risk, scores, and Dr. Din AI."
        canonical="https://dentasmart.ai/features"
      />
      <Navigation />

      {/* Hero Section - Full Background Image with Overlay */}
      <section className="relative min-h-[85vh] md:min-h-screen flex items-center overflow-hidden">
        {/* Background Image */}
        <div className="absolute inset-0 z-0">
          <picture>
                    <source
                      type="image/webp"
                      srcSet="/images/optimized/ZwswpLjHnfyByaVR-400.webp 400w, /images/optimized/ZwswpLjHnfyByaVR-800.webp 800w, /images/optimized/ZwswpLjHnfyByaVR-1600.webp 1600w"
                      sizes="(max-width: 600px) 400px, (max-width: 1200px) 800px, 1600px"
                    />
                    <img
                      src="/images/optimized/ZwswpLjHnfyByaVR-800.webp"
                      alt="Woman smiling while checking dental health on phone" 
            className="w-full h-full object-cover object-[50%_30%] md:object-center"
                      loading="eager"
                      fetchPriority="high"
                      width="1600"
                      height="893"
                    />
                  </picture>
          {/* Gradient Overlay for Text Readability */}
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/30" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/60 via-white/30 to-white/60 md:hidden" />
        </div>

        <div className="container relative z-10 px-4 mx-auto max-w-7xl pt-40 md:pt-32">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Column: Text Content */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
              className="text-left max-w-2xl lg:col-span-7 xl:col-span-6"
            >
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-normal tracking-tight text-black mb-6 leading-[1.1]">
                Your Personal AI Dentist <br />
                <span className="font-normal italic text-primary">between dental visits</span>.
              </h1>
              
              <p className="text-lg md:text-xl text-stone-700 mb-8 font-normal leading-relaxed text-balance">
                Get detailed analysis of submitted mouth photos or supported X-rays, dentist-reviewed reports, and answers from Dr. Din AI.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-start">
                <Link
                  href="/download/"
                  className="inline-flex min-h-12 items-center justify-center rounded-full border-0 bg-action px-8 text-lg font-medium text-action-foreground shadow-lg transition-all duration-300 hover:scale-105 hover:bg-action-hover"
                >
                  Start with a Free Quick Check
                </Link>
                
              </div>
            </motion.div>

            {/* Right Column: Empty to let image show through */}
            <div className="hidden lg:block lg:col-span-5 xl:col-span-6"></div>

          </div>
        </div>
      </section>

      {/* Feature Deep Dives - Alternating Layout */}
      <section id="feature-deep-dives" className="pt-12 pb-12 bg-white">
        <div className="container px-4 mx-auto max-w-6xl space-y-12">
          
          {features.map((feature, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-2 gap-20 items-center">
              <motion.div 
                initial={{ opacity: 0, x: idx % 2 === 0 ? -30 : 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8 }}
                className={`order-2 ${idx % 2 === 0 ? 'md:order-1' : 'md:order-2'}`}
              >
                <h2 className="text-4xl md:text-5xl font-light text-stone-900 mb-6">
                  {feature.title}
                </h2>
                <div className="text-xl text-stone-600 font-light leading-relaxed mb-8 whitespace-pre-line">
                  {feature.description}
                </div>
                <ul className="space-y-4">
                  {feature.points.map((point, pIdx) => (
                    <li key={pIdx} className="flex items-start text-black font-light">
                      <Check className="w-5 h-5 text-stone-900 mr-3 mt-1 flex-shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
              <motion.div 
                initial={{ opacity: 0, x: idx % 2 === 0 ? 30 : -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8 }}
                className={`order-1 ${idx % 2 === 0 ? 'md:order-2' : 'md:order-1'} flex items-center justify-center py-6`}
              >
                <figure className="w-full max-w-[300px]">
                  <a href={feature.image} target="_blank" rel="noopener noreferrer" className="block rounded-2xl border border-stone-200 bg-stone-50 p-3 shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" aria-label={`Open ${feature.title} example screen at full size (new tab)`}>
                    <img loading="lazy" src={feature.image} alt={`Example DentaSmart app screen: ${feature.title}`} className="w-full h-auto max-h-[620px] object-contain rounded-xl" />
                  </a>
                  <figcaption className="text-center text-sm text-stone-600 mt-4">Example app screen. Open image for full size.{feature.title.includes("Treatment Considerations") || feature.title.includes("Risk Assessment") ? " Illustrative report, not a finding, treatment recommendation or price quote for you." : ""}</figcaption>
                </figure>
              </motion.div>
            </div>
          ))}

        </div>
      </section>

      {/* Benefits Carousel */}
      <section className="py-12 bg-stone-50 overflow-hidden">
        <BenefitsCarousel />
      </section>


      {/* Security Section - Clean & Trustworthy */}
      <section className="py-12 bg-white">
        <div className="container px-4 mx-auto max-w-4xl text-center">
          <div className="w-20 h-20 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-8">
            <Lock className="w-8 h-8 text-stone-900" strokeWidth={1.5} />
          </div>
          <h2 className="text-4xl md:text-5xl font-light text-stone-900 mb-8">
            Your Privacy is Our Priority
          </h2>
          <p className="text-xl text-stone-600 font-light leading-relaxed mb-12">
            We use safeguards designed to protect the health information you share with DentaSmart.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
            {[
              { title: "Privacy & Security", desc: "We take the privacy and security of your health information seriously." },
              { title: "Data Protection", desc: "We use safeguards designed to protect your information." },
              { title: "Your Data, Your Choices", desc: "Download your reports and request account deletion at any time." }
            ].map((item, idx) => (
              <motion.div 
                key={idx} 
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1, duration: 0.5 }}
                className="bg-stone-50 p-6 rounded-2xl border border-stone-100"
              >
                <h3 className="font-medium text-stone-900 mb-2">{item.title}</h3>
                <p className="text-stone-600 font-light text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-8 bg-white">
        <div className="container px-4 mx-auto max-w-4xl">
          <ExternalSources route="/features/" heading="Product fact verification" />
        </div>
      </section>

      {/* Final CTA */}
      <DownloadSection />

      <Footer />
    </div>
  );
}
