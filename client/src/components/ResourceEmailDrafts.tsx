import drafts from "./resourceEmailDrafts.json";

export default function ResourceEmailDrafts() {
  return <section className="my-6 rounded-lg border bg-white p-4" aria-labelledby="resource-drafts-heading">
    <h3 id="resource-drafts-heading" className="text-lg font-semibold">Resource follow-up drafts</h3>
    <p className="my-3 text-sm">Drafts only: three resource sequences, four emails each. No sender, schedule, campaign or automatic enrollment is active.</p>
    <p className="my-3 text-sm">Before sending, verify the requested resource, confirmed address, exact resource consent and current suppression. Benefits Plan offers also require eligible geography, excluding Utah, Vermont and Washington. A pending signup is not permission to send.</p>
    <p className="my-3 text-sm">Zoho resource-list mapping and confirmation/suppression synchronization are not connected. Approved sender identity, postal address and a tested unsubscribe destination are also required. Never send filled worksheets, dental records, images or payment information to marketing systems.</p>
    {drafts.map(sequence => <details key={sequence.title} className="my-3 border-t pt-3">
      <summary className="cursor-pointer font-medium">{sequence.title}: {sequence.emails.length} drafts</summary>
      {sequence.emails.map((email, index) => <article key={email.subject} className="my-4 rounded border p-3">
        <h4 className="font-semibold">{index + 1}. {email.heading}</h4>
        <p className="my-2 text-sm"><strong>Sending gate:</strong> {email.gate}</p>
        <p className="my-2"><strong>Subject:</strong> {email.subject}</p>
        <p className="my-2 text-sm"><strong>Preview:</strong> {email.preview}</p>
        <div className="my-3 whitespace-pre-wrap break-words text-sm">{email.body}</div>
        {index > 0 && <p className="text-sm">Add the approved sender/postal footer and verified unsubscribe link before any authorized marketing send. No working unsubscribe URL is configured here.</p>}
      </article>)}
    </details>)}
  </section>;
}
