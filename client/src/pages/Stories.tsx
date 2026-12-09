import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Link } from "wouter";
import { ArrowRight, Camera, FileSearch, History } from "lucide-react";

const pathways = [
  {
    icon: Camera,
    title: "Start with a Quick Check",
    description: "Submit at least one valid mouth photo or supported dental X-ray for analysis and an Oral Health Score based on the areas assessed. Free Quick Check is unlimited, with limited X-ray findings. Full eligible X-ray findings require a paid plan.",
    link: "/pricing/#quick-check",
    label: "Explore Quick Check",
  },
  {
    icon: FileSearch,
    title: "Choose Treatment Plan Review",
    description: "Explore treatment considerations, suggested timelines, and risk assessment based on the information you submit. At least one valid mouth photo or supported X-ray is required. A dentist's plan or quote is optional and is not enough on its own. Discuss the report with your treating dentist.",
    link: "/pricing/#treatment-plan-review",
    label: "Explore Treatment Plan Review",
  },
  {
    icon: History,
    title: "Keep Records Together",
    description: "With an active Complete Care membership, track Oral Health Scores and reports from your submitted assessments, keep your dental history, and get reminders. Dr. Din, your 24/7 Personal AI Dentist, uses dentistry knowledge and your available dental history, analysis and reports for explanations. Its AI answers are not individually dentist-reviewed. Complete Care Family keeps each person's records separate.",
    link: "/pricing/#complete-care",
    label: "Explore Complete Care",
  },
];

export default function Stories() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans text-black selection:bg-primary/20">
      <SEO
        title="Ways to Use DentaSmart"
        description="Find the right DentaSmart Personal AI Dentist service: Quick Check, Treatment Plan Review, or Complete Care."
        canonical="https://dentasmart.ai/stories"
      />
      <Navigation />

      <main>
        <section className="bg-stone-50 pb-16 pt-32 md:pb-24 md:pt-48">
          <div className="container mx-auto max-w-4xl px-4 text-center">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-action">Choose by situation</p>
            <h1 className="mb-6 text-4xl font-normal tracking-tight text-black md:text-6xl">
              Find the DentaSmart service for you
            </h1>
            <p className="mx-auto max-w-2xl text-lg leading-relaxed text-stone-700 md:text-xl">
              DentaSmart is your Personal AI Dentist for mouth concerns, treatment questions, and ongoing care. These are product-use examples, not customer testimonials. Every AI-generated report is reviewed and approved by licensed dentists before delivery. Reports do not replace an in-person dental examination; your treating dentist determines your care. For urgent or worsening symptoms, seek prompt in-person care, or emergency care for severe symptoms. Do not wait for an app report.
            </p>
          </div>
        </section>

        <section className="bg-white py-16 md:py-24">
          <div className="container mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 md:grid-cols-3">
            {pathways.map(({ icon: Icon, title, description, link, label }) => (
              <article key={title} className="flex flex-col rounded-3xl border border-stone-200 bg-stone-50 p-7">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mb-3 text-2xl font-medium text-black">{title}</h2>
                <p className="mb-6 flex-1 leading-relaxed text-stone-600">{description}</p>
                <Link href={link} className="inline-flex min-h-11 items-center font-medium text-action hover:underline">
                  {label} <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
