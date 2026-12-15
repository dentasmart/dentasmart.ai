import { RESOURCE_REVIEW_STEPS } from "@shared/existingEstimateGuides";

/** Shared only by the refreshed existing cost and quote guides. */
export default function ResourceReviewSteps() {
  return (
    <section className="py-10 bg-white" aria-label="Three steps for Treatment Plan Review">
      <div className="container px-4 mx-auto max-w-6xl">
        <h2 className="text-2xl md:text-3xl font-normal mb-6">Three steps to review your options</h2>
        <ol className="grid md:grid-cols-3 gap-6 list-none p-0">
          {RESOURCE_REVIEW_STEPS.map((step, index) => (
            <li key={step.title} className="rounded-2xl border border-stone-200 bg-stone-50 p-5">
              <span className="inline-flex items-center justify-center rounded-full bg-primary/10 text-action w-9 h-9 font-medium">{index + 1}</span>
              <h3 className="text-lg font-medium mt-4 mb-3">{step.title}</h3>
              <p className="text-stone-700 leading-relaxed mb-5">{step.text}</p>
              <img src={step.image} alt={step.alt} loading="lazy" width="240" height="480" className="w-full max-w-[240px] h-[340px] object-contain mx-auto" />
            </li>
          ))}
        </ol>
        <p className="text-sm text-stone-600 mt-5">These are DentaSmart app screens, not one patient's results. Submit images and records only through your signed-in profile.</p>
      </div>
    </section>
  );
}
