import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ResourceEmailDrafts from "./ResourceEmailDrafts";
import { RESOURCE_SIGNUP_SOURCE, RESOURCE_LABELS, CALCULATOR_SIGNUP_SOURCE } from "@shared/calculatorOptIn";

export default function CalculatorSignups({ onBack, resourceMode = false }: { onBack: () => void; resourceMode?: boolean }) {
  const signupSource = resourceMode ? RESOURCE_SIGNUP_SOURCE : CALCULATOR_SIGNUP_SOURCE;
  const [status, setStatus] = useState<"all" | "pending" | "confirmed" | "suppressed">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [exportError, setExportError] = useState("");
  const [reconcileEmail, setReconcileEmail] = useState("");
  const [confirmedAt, setConfirmedAt] = useState("");
  const [evidenceReference, setEvidenceReference] = useState("");
  const [providerConfirmed, setProviderConfirmed] = useState(false);
  const [providerNotSuppressed, setProviderNotSuppressed] = useState(false);
  const [reconcileError, setReconcileError] = useState("");
  const list = trpc.leads.calculatorList.useMutation();
  const reload = () => list.mutate({ source: signupSource, status: status === "all" ? undefined : status, search: search || undefined, page, limit: 50 });
  useEffect(() => { reload(); }, [status, search, page, signupSource]);
  const exportQuery = trpc.leads.calculatorExport.useQuery(undefined, { enabled: false });
  const reconciliation = trpc.leads.calculatorReconcile.useMutation({
    onSuccess: () => { setReconcileEmail(""); setReconcileError(""); reload(); },
    onError: () => setReconcileError("Reconciliation was not completed. Check the existing consent, eligible state, confirmation date and Zoho suppression evidence."),
  });
  async function download() {
    setExportError("");
    try {
      const result = await exportQuery.refetch();
      if (!result.data || result.error) throw new Error();
      const url = URL.createObjectURL(new Blob(["\uFEFF" + result.data.csv], { type: "text/csv;charset=utf-8;" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "dentasmart-calculator-confirmed.csv";
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch { setExportError("Export unavailable. No contacts were sent."); }
  }
  function selectReconciliation(email: string) {
    setReconcileEmail(email); setConfirmedAt(""); setEvidenceReference("");
    setProviderConfirmed(false); setProviderNotSuppressed(false); setReconcileError("");
  }
  return <AdminLayout activeId="leads">
    <div className="flex flex-col gap-3 mb-6">
      <h1 className="text-2xl font-semibold text-stone-900">Leads Management</h1>
      <h2 className="text-xl font-medium">{signupSource}</h2>
      <p className="text-sm text-stone-600">Explicit {resourceMode ? "resource" : "calculator"} email consent only. Pending contacts and unverified suppression remain out of marketing. No emails are sent from this screen.</p>
      {resourceMode ? <p className="text-sm text-stone-600">Resource signups remain pending. Zoho resource consent/list mapping, delivery and suppression synchronization are not connected. The calculator-specific Zoho form does not confirm resource consent.</p> : <p className="text-sm text-stone-600">Match confirmation and suppression against the Zoho Campaigns list DentaSmart US Calculator Opt-ins before reconciling. Automatic synchronization is not connected.</p>}
      <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={onBack}>All lead sources</Button>{!resourceMode && <Button onClick={download} disabled={exportQuery.isFetching}>Export confirmed eligible contacts</Button>}</div>
      <p className="text-sm text-stone-600">Export includes only verified confirmation, cleared suppression and an eligible state. Utah, Vermont and Washington are excluded from Benefits Plan marketing. An empty export means there are no eligible confirmed contacts.</p>
      {exportError && <p role="alert">{exportError}</p>}
    </div>
    <div className="flex flex-col sm:flex-row gap-3 mb-4">
      <label className="flex-1">Search email<Input value={search} maxLength={100} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>
      <label>Confirmation status<select className="block border rounded p-2 bg-white" value={status} onChange={e => { setStatus(e.target.value as typeof status); setPage(1); }}><option value="all">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="suppressed">Suppressed</option></select></label>
    </div>
    {list.isPending && <p role="status">Loading signups…</p>}
    {list.error && <p role="alert">Signups unavailable. Please try again.</p>}
    {!list.isPending && !list.error && list.data?.leads.length === 0 && <p>No {resourceMode ? "resource" : "calculator"} signups match these filters.</p>}
    <div className="overflow-x-auto border rounded-lg bg-white">
      <table className="w-full text-sm"><caption className="text-left p-3">{signupSource}: {list.data?.total ?? 0} records</caption>
        <thead><tr className="bg-stone-50">{["Email", "Signup state", "Consent time (UTC)", "Confirmation", "Suppression", "Consent details"].map(x => <th key={x} scope="col" className="p-3 text-left">{x}</th>)}</tr></thead>
        <tbody>{list.data?.leads.map(lead => <tr key={lead.id} className="border-t">
          <td className="p-3 break-all">{lead.email}</td><td className="p-3">{lead.consent.state}</td><td className="p-3 whitespace-nowrap">{lead.consent.consentAt}</td>
          <td className="p-3">{lead.consent.confirmationStatus}{lead.consent.confirmedAt && <p>{lead.consent.confirmedAt}</p>}{!resourceMode && lead.consent.confirmationStatus === "pending" && lead.consent.suppressionStatus !== "suppressed" && lead.consent.benefitsMarketingEligible && <Button variant="outline" size="sm" onClick={() => selectReconciliation(lead.email)}>Reconcile verified Zoho confirmation</Button>}</td><td className="p-3">{lead.consent.suppressionStatus}</td>
          <td className="p-3"><details><summary className="cursor-pointer">View consent</summary><p>{lead.consent.consentWording}</p><p>Version: {lead.consent.consentVersion}</p><p>Source: {lead.consent.source}</p>{lead.consent.resource && <p>Resource requested: {RESOURCE_LABELS[lead.consent.resource]}</p>}<p>Benefits marketing: {lead.consent.benefitsMarketingEligible ? "Eligible state, subject to confirmation and suppression checks" : "Excluded state"}</p><p>Attribution: {JSON.stringify(lead.consent.attribution)}</p>{lead.reconciliationAudit && <p>Reconciliation audit: {JSON.stringify(lead.reconciliationAudit)}</p>}</details></td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="flex flex-wrap items-center gap-3 mt-4"><Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page}</span><Button variant="outline" disabled={!list.data || page * 50 >= list.data.total} onClick={() => setPage(page + 1)}>Next</Button></div>
    {resourceMode && <ResourceEmailDrafts />}
    {reconcileEmail && <section className="mt-6 border rounded-lg p-4 bg-white" aria-labelledby="reconcile-title">
      <h3 id="reconcile-title" className="font-semibold text-lg">Reconcile verified Zoho confirmation</h3>
      <p className="text-sm my-3">Use the verified Zoho list record, not a signup, thank-you page or return URL. Preserve unsubscribed and suppressed contacts. This action records an audit and does not create contacts or send email.</p>
      <form className="space-y-3" onSubmit={event => {
        event.preventDefault();
        if (!providerConfirmed || !providerNotSuppressed) return;
        reconciliation.mutate({ email: reconcileEmail, confirmedAt, evidenceReference, providerConfirmed: true, providerNotSuppressed: true });
      }}>
        <label className="block">Existing signup email<Input value={reconcileEmail} readOnly /></label>
        <label className="block">Zoho confirmation time (UTC)<Input placeholder="2026-12-19T16:00:00.000Z" value={confirmedAt} required onChange={e => setConfirmedAt(e.target.value)} /></label>
        <label className="block">Zoho record or export evidence reference<Input value={evidenceReference} maxLength={160} required onChange={e => setEvidenceReference(e.target.value)} /><span className="text-sm">Use an internal record/export reference only. No health details or additional contact information.</span></label>
        <label className="flex items-start gap-2"><input type="checkbox" checked={providerConfirmed} onChange={e => setProviderConfirmed(e.target.checked)} required />I verified double opt-in confirmation in DentaSmart US Calculator Opt-ins.</label>
        <label className="flex items-start gap-2"><input type="checkbox" checked={providerNotSuppressed} onChange={e => setProviderNotSuppressed(e.target.checked)} required />I verified the contact is not unsubscribed or suppressed in Zoho and prior opt-out records.</label>
        {reconcileError && <p role="alert">{reconcileError}</p>}
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={reconciliation.isPending || !providerConfirmed || !providerNotSuppressed}>Save verified confirmation</Button><Button variant="outline" type="button" onClick={() => setReconcileEmail("")}>Cancel</Button></div>
      </form>
    </section>}
  </AdminLayout>;
}
