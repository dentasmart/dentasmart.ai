const slugs = ["dental-crown-cost", "root-canal-cost", "dental-cleaning-cost"] as const;
export function isPilotCostPath(path: string): boolean {
  return slugs.some(slug => path.split(/[?#]/)[0].replace(/\/+$/, "") === `/dental-costs/${slug}`);
}

const links = [
  { href: "/us/dental-care/", title: "Local dental-care guides by state and metro" },
  { href: "/us/dental-care/houston-tx/", title: "Houston dental care without insurance" },
  { href: "/us/dental-care/dallas-tx/", title: "Dallas dental care without insurance" },
];
const scenarios = [
  { route: "No dental insurance", check: "The office’s itemized cash quote for the full proposed care, including separately billed services." },
  { route: "With dental insurance", check: "The expected patient share under your actual policy, with network status, deductible, limits and excluded services checked. A pre-treatment estimate is not a payment guarantee." },
  { route: "With a discount membership", check: "The confirmed participating-office fee plus the cost of any new membership for the period you compare. Treatment is separate and paid directly to the dentist. Discounts may not combine with insurance." },
];
const method = "Our pricing page shows national examples in U.S. dollars: a FAIR Health national 80th-percentile benchmark from 2025 and a national average of assigned network fees in the July 6, 2026 sample schedule. These have different methods and are not matched Houston or Dallas quotes. Their difference does not predict your savings. Your local office’s written quote, the proposed services and the applicable payment terms determine the useful comparison.";
const next: Record<string, string> = {
  "dental-crown-cost": "For a crown, match the same tooth and material. Confirm whether temporary work, laboratory work, placement, any proposed buildup and follow-up are included. Keep any additional treatment separate when comparing totals.",
  "root-canal-cost": "For a root canal, match the same tooth and treating provider. Separate examination, imaging, root canal treatment and the final filling or crown. Ask about any specialist, temporary work, post or buildup that is proposed and billed separately.",
  "dental-cleaning-cost": "For a cleaning, match the full service name, area and visits. Ask whether examination, X-rays and follow-up are separate. A routine cleaning and scaling and root planing describe different services; ask your dentist which service is proposed before comparing quotes.",
};
export function getPilotPriceInfo(slug: string) {
  if (!(slugs as readonly string[]).includes(slug)) return undefined;
  return { heading: "Compare national examples with your own written quote", method, scenarios, next: next[slug], links };
}
function escape(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
export function renderPilotPriceInfo(slug: string): string {
  const info = getPilotPriceInfo(slug);
  if (!info) return "";
  return `<section id="price-method"><p>Prepared by DentaSmart. Price and resource information checked <time datetime="2026-12-30">December 30, 2026</time>. This is not a clinician review date.</p><h2>${info.heading}</h2><p>${escape(info.method)}</p><div class="pilot-table-wrap"><table><caption>Conditional payment comparisons, not price predictions</caption><thead><tr><th scope="col">Payment route</th><th scope="col">Amount to obtain and compare</th></tr></thead><tbody>${info.scenarios.map(row => `<tr><th scope="row">${escape(row.route)}</th><td>${escape(row.check)}</td></tr>`).join("")}</tbody></table></div><p>${escape(info.next)}</p><a href="/downloads/DentaSmart_Compare_Two_Dental_Quotes.pdf" download="DentaSmart_Compare_Two_Dental_Quotes.pdf">Download the free two-quote worksheet (fillable PDF)</a><p>Keep your filled worksheet private.</p><a href="/us/pricing/#sample-dental-fees">See national sample fees and their method</a></section>`;
}

// Visible no-JS fallback only for the initial three canonical cost guides.
// The client replaces #root normally; selectors cannot alter other page owners.
export const PILOT_COST_STATIC_STYLE = `<style>.pilot-cost-static{max-width:70rem;margin:2rem auto;padding:1.25rem;color:#232020;background:#fff;font:1rem/1.65 Arial,sans-serif}.pilot-cost-static h1{font-size:clamp(2rem,5vw,3.5rem);line-height:1.15}.pilot-cost-static h2{font-size:1.6rem;margin-top:2rem}.pilot-cost-static h3{font-size:1.2rem}.pilot-cost-static a{color:#086d74;text-decoration:underline;overflow-wrap:anywhere}.pilot-cost-static section{margin:1.5rem 0}.pilot-cost-static table{width:100%;border-collapse:collapse}.pilot-cost-static th,.pilot-cost-static td{text-align:left;vertical-align:top;padding:.65rem;border-bottom:1px solid #d2d9d9}.pilot-cost-static [id]{scroll-margin-top:2rem}.pilot-cost-static a:focus-visible{outline:3px solid #086d74;outline-offset:3px}.pilot-cost-static .pilot-table-wrap{overflow-x:auto}</style>`;
