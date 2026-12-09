import { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";

const benefits = [
  {
    id: 1,
    tag: "Oral Health Score",
    title: "Oral Health Score and Priorities",
    desc: "See a score and priorities for the areas assessed.",
    detail: "Review your 0–100 Oral Health Score, based only on areas DentaSmart could assess from submitted photos and supported X-rays. Use the findings and priorities to discuss care with your dentist.",
    image: "/manus-storage/dentasmart-app-oral-health-score_ef84a3c3.webp"
  },
  {
    id: 2,
    tag: "Photo & X-Ray Analysis",
    title: "Detailed Mouth Photo and X-Ray Analysis",
    desc: "See image-linked findings for the areas assessed.",
    detail: "Upload mouth photos or supported dental X-rays for image-linked findings, treatment considerations and risk assessments, depending on your service and submitted information. Every AI-generated report is reviewed and approved by licensed dentists before delivery.",
    image: "/manus-storage/public/dentasmart-app-xray-analysis_f7d36a9f.webp"
  },
  {
    id: 3,
    tag: "Treatment Plan Review",
    title: "Treatment Plan Review Before You Say Yes",
    desc: "Understand treatment options before you commit.",
    detail: "Add at least one valid mouth photo or supported X-ray, plus a treatment plan or quote if you have one. Review treatment considerations, possible alternatives, priorities and suggested timelines based on the available information. Licensed dentists review and approve the report before delivery.",
    image: "/manus-storage/public/dentasmart-app-treatment-review-images_1c2cfc71.webp"
  },
  {
    id: 4,
    tag: "Treatment Considerations",
    title: "Options and Suggested Timelines",
    desc: "Review possible approaches and what each involves.",
    detail: "Depending on your assessment and available information, reports can explain treatment considerations, possible alternatives, suggested timelines and cost estimates. The example shown is not a treatment recommendation or price quote for you. You and your treating dentist decide your care.",
    image: "/manus-storage/public/dentasmart-app-treatment-considerations_7fcd96e2.webp"
  },
  {
    id: 5,
    tag: "Track Changes",
    title: "Track Changes Over Time",
    desc: "Keep your scores, reports and visit records together.",
    detail: "Quick Check, Complete Oral Health Checkup and Treatment Plan Review share one chronological Oral Health Score history. Each completed report keeps its own score. Compare your records over time; a score change does not confirm a treatment outcome.",
    image: "/manus-storage/dentasmart-app-history_155206e4.webp"
  },
  {
    id: 6,
    tag: "Talk to Dr. Din",
    title: "Talk to Dr. Din About Your Reports",
    desc: "Ask about findings, treatment considerations and saved history.",
    detail: "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to answer oral-health questions, within your plan's access limits. Chat answers are AI-generated and are not individually reviewed by dentists. Shown: an example conversation in the app.",
    image: "/manus-storage/public/dentasmart-app-dr-din-report_3021ed15.webp"
  }
];

export function BenefitsCarousel() {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const checkScroll = () => {
      setCanScrollLeft(container.scrollLeft > 0);
      setCanScrollRight(container.scrollLeft < container.scrollWidth - container.clientWidth - 10);
    };
    container.addEventListener("scroll", checkScroll);
    window.addEventListener("resize", checkScroll);
    checkScroll();
    return () => {
      container.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, []);

  const scroll = (direction: "left" | "right") => {
    const container = scrollContainerRef.current;
    if (container) container.scrollTo({ left: container.scrollLeft + (direction === "left" ? -344 : 344), behavior: "smooth" });
  };

  return (
    <section className="py-16 bg-white overflow-hidden">
      <div className="container px-4 mx-auto mb-10 flex justify-between items-end gap-4">
        <div>
          <h2 className="text-4xl md:text-5xl font-normal text-black mb-4">What you get</h2>
          <p className="text-xl text-stone-700 font-light max-w-2xl">Detailed analysis, treatment insights and an oral health history you can build on.</p>
        </div>
        <div className="hidden md:flex gap-3">
          <button type="button" onClick={() => scroll("left")} disabled={!canScrollLeft} className="p-4 rounded-full border border-stone-200 disabled:opacity-30 hover:bg-stone-100" aria-label="Scroll left"><ChevronLeft className="w-6 h-6 text-stone-800" /></button>
          <button type="button" onClick={() => scroll("right")} disabled={!canScrollRight} className="p-4 rounded-full border border-stone-200 disabled:opacity-30 hover:bg-stone-100" aria-label="Scroll right"><ChevronRight className="w-6 h-6 text-stone-800" /></button>
        </div>
      </div>
      <div ref={scrollContainerRef} className="flex items-start overflow-x-auto gap-6 px-4 md:px-8 pb-8 snap-x snap-mandatory" aria-label="DentaSmart features">
        {benefits.map((item) => {
          const expanded = expandedId === item.id;
          return (
            <article key={item.id} className="w-[280px] md:w-[320px] flex-shrink-0 snap-center overflow-hidden rounded-3xl bg-stone-900 text-white border border-stone-200">
              <figure className="bg-stone-50 px-4 pt-5 pb-3">
                <a href={item.image} target="_blank" rel="noopener noreferrer" className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" aria-label={`Open ${item.title} example screen at full size (new tab)`}>
                  <img loading="lazy" src={item.image} alt={`Example DentaSmart app screen: ${item.title}`} className="w-full h-[300px] object-contain" />
                </a>
                <figcaption className="text-center text-xs text-stone-600 mt-3">Example app screen. Open image for full size.</figcaption>
              </figure>
              <div className="p-6">
                <span className="text-xs text-stone-300">{item.tag}</span>
                <h3 className="text-xl font-medium leading-snug text-white mt-2 mb-3">{item.title}</h3>
                <p className="text-sm text-stone-200 leading-relaxed">{item.desc}</p>
                <button type="button" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-white hover:underline" aria-expanded={expanded} aria-controls={`benefit-detail-${item.id}`} onClick={() => setExpandedId(expanded ? null : item.id)}>
                  {expanded ? "Close details" : "Read details"}{expanded ? <X size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                </button>
                <p id={`benefit-detail-${item.id}`} hidden={!expanded} className="mt-3 border-t border-white/20 pt-4 text-sm text-stone-200 leading-relaxed">{item.detail}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
