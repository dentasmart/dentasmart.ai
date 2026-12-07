import { useState } from "react";
import { Link } from "wouter";
import {
  calculateUsCostComparison,
  US_COST_COMPARISON_LIMITS,
  type UsCostComparisonErrors,
  type UsCostComparisonInput,
  type UsCostComparisonOutcome,
  type UsCostComparisonResult,
} from "@shared/usCostComparison";

const initialInput: UsCostComparisonInput = {
  mode: "",
  membershipSize: "",
  membershipBilling: "",
  geography: "unknown",
  sameCareAndParticipatingQuote: false,
  annualInsurancePremium: "",
  insurancePatientTreatment: "",
  participatingTreatmentQuote: "",
  individualMemberships: "",
  familyMemberships: "",
  employerPremiumContributionPercent: "",
  employerMembershipContributionPercent: "",
};

type NumericField = "annualInsurancePremium" | "insurancePatientTreatment" | "participatingTreatmentQuote"
  | "individualMemberships" | "familyMemberships"
  | "employerPremiumContributionPercent" | "employerMembershipContributionPercent";
const fieldId = (field: keyof UsCostComparisonInput) => `us-calc-${field}`;
const errorId = (field: keyof UsCostComparisonInput) => `${fieldId(field)}-error`;
const dollars = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

function FieldError({ field, errors }: { field: keyof UsCostComparisonInput; errors: UsCostComparisonErrors }) {
  return errors[field] ? <p id={errorId(field)} className="us-small us-calc-field-error">{errors[field]}</p> : null;
}

function Subtotals({ result }: { result: UsCostComparisonResult }) {
  const organization = result.mode === "organization";
  const insurance = result.insurance;
  const membership = result.membership;
  return <div className="us-card us-calc-results" aria-labelledby="us-calc-results-title">
    <h3 id="us-calc-results-title">One-year entered-input cost subtotals</h3>
    <p className="us-small us-spaced">{organization ? `${result.individualMemberships.toLocaleString("en-US")} Individual memberships and ${result.familyMemberships.toLocaleString("en-US")} Family memberships.` : `One ${result.familyMemberships === 1 ? "Family" : "Individual"} membership.`} {result.membershipBilling === "annual" ? "Annual membership payment." : "All 12 monthly membership installments included."} Family includes up to four total people per membership, including the primary member.</p>
    <div className="us-comparison us-calc-table">
      <table>
        <caption>Same entered people and proposed care, over one year. These routes have different benefits and terms.</caption>
        <thead><tr><th scope="col">Cost component</th><th scope="col">Dental insurance</th><th scope="col">DentaSmart Benefits Plan</th></tr></thead>
        <tbody>
          <tr><th scope="row">{organization ? "Full group annual premium / membership cost" : "Full annual premium / membership cost"}</th><td data-label="Dental insurance">{dollars(insurance.annualFixedCents)}</td><td data-label="DentaSmart Benefits Plan">{dollars(membership.annualFixedCents)}</td></tr>
          <tr><th scope="row">Entered patient treatment amount{organization ? " (member-paid)" : ""}</th><td data-label="Dental insurance">{dollars(insurance.memberTreatmentCents)}</td><td data-label="DentaSmart Benefits Plan">{dollars(membership.memberTreatmentCents)}</td></tr>
          {organization && <>
            <tr><th scope="row">Employer subtotal</th><td data-label="Dental insurance">{dollars(insurance.employerCents)}</td><td data-label="DentaSmart Benefits Plan">{dollars(membership.employerCents)}</td></tr>
            <tr><th scope="row">Member subtotal, including treatment</th><td data-label="Dental insurance">{dollars(insurance.memberCents)}</td><td data-label="DentaSmart Benefits Plan">{dollars(membership.memberCents)}</td></tr>
          </>}
          <tr className="us-calc-combined"><th scope="row">Combined cost subtotal{organization ? " (employer + members)" : ""}</th><td data-label="Dental insurance">{dollars(insurance.combinedCents)}</td><td data-label="DentaSmart Benefits Plan">{dollars(membership.combinedCents)}</td></tr>
        </tbody>
      </table>
    </div>
    {organization ? <p className="us-small us-spaced">Employer contributions apply separately to the full premium and membership cost. Treatment stays member-paid. Changing who pays does not change the combined subtotal. These membership prices are retail inputs, not a live group quote.</p> : <p className="us-small us-spaced">The insurance subtotal includes the full premium, including any sponsor contribution. It does not measure your personal savings or separate what a sponsor pays.</p>}
    <p className="us-small us-spaced">These are entered-input subtotals, not all-in charges, a coverage calculation or a prediction of future care. No route is recommended. An eligible-state declaration does not verify eligibility or office participation.</p>
  </div>;
}

/** Embedded in the shared U.S. page shell. No form, persistence, lookup or analytics. */
export default function UsCostComparison() {
  const [input, setInput] = useState<UsCostComparisonInput>(initialInput);
  const [outcome, setOutcome] = useState<UsCostComparisonOutcome | null>(null);
  const errors: UsCostComparisonErrors = outcome && !outcome.ok ? outcome.errors : {};

  function update<K extends keyof UsCostComparisonInput>(field: K, value: UsCostComparisonInput[K]) {
    setInput((previous) => ({ ...previous, [field]: value }));
    setOutcome(null);
  }

  function describedBy(field: keyof UsCostComparisonInput, helpId: string) {
    return `${helpId}${errors[field] ? ` ${errorId(field)}` : ""}`;
  }

  function numberField(field: NumericField, label: string, help: string, kind: "money" | "count" | "percent" = "money") {
    const helpId = `${fieldId(field)}-help`;
    const max = kind === "count" ? US_COST_COMPARISON_LIMITS.maxMembershipsPerType : kind === "percent" ? US_COST_COMPARISON_LIMITS.maxContributionPercent : US_COST_COMPARISON_LIMITS.maxAmountDollars;
    return <div className="us-field" key={field}>
      <label htmlFor={fieldId(field)}>{label}</label>
      <input id={fieldId(field)} type="number" inputMode={kind === "count" ? "numeric" : "decimal"} autoComplete="off" min="0" max={max} step={kind === "count" ? "1" : kind === "percent" ? "0.01" : "any"} value={input[field]} aria-invalid={Boolean(errors[field])} aria-describedby={describedBy(field, helpId)} onChange={(event) => update(field, event.target.value)} />
      <p id={helpId} className="us-small">{help}</p>
      <FieldError field={field} errors={errors} />
    </div>;
  }

  return <section id="cost-calculator" className="us-section us-wrap" aria-labelledby="us-calc-title">
    <div className="us-section-heading">
      <p className="us-eyebrow">Local one-year comparison</p>
      <h2 id="us-calc-title">Add up premiums or membership, plus the quoted care.</h2>
      <div className="us-section-intro"><p>Use confirmed estimates for the same people and proposed care. Enter the full yearly insurance premium and the insurer/office-estimated patient treatment amount. Compare that subtotal with one year of Benefits Plan membership plus the participating office’s confirmed treatment quote.</p><p className="us-disclosure">The DentaSmart Benefits Plan is a discount membership, not insurance. Members pay the office for treatment. Discounts cannot be assumed to combine with insurance.</p></div>
    </div>

    <div className="us-card us-calc-inputs">
      <p id="us-calc-input-note" className="us-small">Leave unknown costs blank and get the estimate first. Enter 0 only for a confirmed zero. Amounts use dollars, from $0 to $100,000,000, and round once to the nearest cent; exact half cents round up. Use plain numbers without currency signs or separators.</p>

      <fieldset id={fieldId("mode")} className="us-calc-fieldset" aria-describedby={describedBy("mode", "us-calc-mode-help")}>
        <legend>Who are you comparing?</legend>
        <div className="us-calc-options">
          <label className="us-calc-choice"><input type="radio" name="us-calc-mode" value="household" checked={input.mode === "household"} onChange={() => update("mode", "household")} /><span>My household</span></label>
          <label className="us-calc-choice"><input type="radio" name="us-calc-mode" value="organization" checked={input.mode === "organization"} onChange={() => update("mode", "organization")} /><span>Organization</span></label>
        </div>
        <p id="us-calc-mode-help" className="us-small">Household uses one membership. Organization uses entered membership counts and separate employer contribution percentages.</p>
        <FieldError field="mode" errors={errors} />
      </fieldset>

      <div className="us-field">
        <label htmlFor={fieldId("geography")}>Eligibility declaration for everyone included</label>
        <select id={fieldId("geography")} value={input.geography} aria-invalid={Boolean(errors.geography)} aria-describedby={describedBy("geography", "us-calc-geography-help")} onChange={(event) => update("geography", event.target.value as UsCostComparisonInput["geography"])}>
          <option value="unknown">Choose a declaration / not known yet</option>
          <option value="eligible-US-excludingVTUTWA">All are in the U.S., excluding Vermont, Utah and Washington</option>
          <option value="excludedstate">Includes Vermont, Utah or Washington</option>
          <option value="nonUS">Includes someone outside the U.S.</option>
        </select>
        <p id="us-calc-geography-help" className="us-small">The Benefits Plan is unavailable in VT, UT, WA and outside the United States. This local declaration does not independently verify eligibility. For a group, every included member must meet the declared geography.</p>
        <FieldError field="geography" errors={errors} />
      </div>

      {input.mode === "household" && <fieldset id={fieldId("membershipSize")} className="us-calc-fieldset" aria-describedby={describedBy("membershipSize", "us-calc-size-help")}>
        <legend>One household membership</legend>
        <div className="us-calc-options">
          <label className="us-calc-choice"><input type="radio" name="us-calc-size" value="individual" checked={input.membershipSize === "individual"} onChange={() => update("membershipSize", "individual")} /><span>Individual</span></label>
          <label className="us-calc-choice"><input type="radio" name="us-calc-size" value="family" checked={input.membershipSize === "family"} onChange={() => update("membershipSize", "family")} /><span>Family</span></label>
        </div>
        <p id="us-calc-size-help" className="us-small">Individual covers one member. Family includes up to four total people, including the primary member. No fifth-person Benefit add-on is modeled.</p>
        <FieldError field="membershipSize" errors={errors} />
      </fieldset>}

      {input.mode === "organization" && <fieldset className="us-calc-fieldset" aria-describedby="us-calc-group-help">
        <legend>Organization membership counts</legend>
        <p id="us-calc-group-help" className="us-small">Enter counts of memberships, not assumed adults or children. Each Family membership includes up to four total people, including its primary member. Use the same all-member group and total proposed care in both treatment inputs. At least one membership is required; either count may be 0. Each count is limited to 100,000.</p>
        <div className="us-form-row">
          {numberField("individualMemberships", "Individual membership count", "Whole memberships, each for one person. Enter 0 if none.", "count")}
          {numberField("familyMemberships", "Family membership count", "Whole memberships, each for up to four total people. Enter 0 if none.", "count")}
        </div>
      </fieldset>}

      <fieldset id={fieldId("membershipBilling")} className="us-calc-fieldset" aria-describedby={describedBy("membershipBilling", "us-calc-billing-help")}>
        <legend>Benefits Plan membership billing</legend>
        <div className="us-calc-options">
          <label className="us-calc-choice"><input type="radio" name="us-calc-billing" value="annual" checked={input.membershipBilling === "annual"} onChange={() => update("membershipBilling", "annual")} /><span>Annual payment: Individual $150/year; Family $300/year</span></label>
          <label className="us-calc-choice"><input type="radio" name="us-calc-billing" value="monthly" checked={input.membershipBilling === "monthly"} onChange={() => update("membershipBilling", "monthly")} /><span>12 monthly installments: Individual $15/month ($180/year); Family $30/month ($360/year)</span></label>
        </div>
        <p id="us-calc-billing-help" className="us-small">Both choices are annual commitments. The comparison includes the full year even with monthly billing. Family is capped at four total people per membership, including the primary member. Organization uses these retail prices, not a live or negotiated group rate.</p>
        <FieldError field="membershipBilling" errors={errors} />
      </fieldset>

      <fieldset className="us-calc-fieldset" aria-describedby="us-calc-policy-help">
        <legend>Insurance amounts for one year</legend>
        <p id="us-calc-policy-help" className="us-small">Ask the insurer and office for the estimated amount patients would owe for the same care after all policy terms. That estimate must already include the deductible (what you pay before applicable benefits), copays or coinsurance (your fixed or percentage share), waiting periods, benefit limits, exclusions and network rules. Enter that final patient-share amount once. This calculator does not apply or deduct any policy term again.</p>
        <div className="us-form-row">
          {numberField("annualInsurancePremium", input.mode === "organization" ? "Full group annual insurance premium ($)" : "Full annual insurance premium ($)", input.mode === "organization" ? "Total full premium for all included members, including employer and member portions. Use a yearly group total, not a per-person premium or self-funded claims." : "Total premium for everyone included for the full year. Include any employer or sponsor contribution; this is not only the amount deducted from your pay.")}
          {numberField("insurancePatientTreatment", input.mode === "organization" ? "Insurer/office-estimated group patient treatment amount ($)" : "Insurer/office-estimated patient treatment amount ($)", "One total for the same people and proposed care over one year, already reflecting all applicable policy terms. Do not include the premium here.")}
        </div>
      </fieldset>

      <fieldset className="us-calc-fieldset">
        <legend>Participating-office treatment quote</legend>
        {numberField("participatingTreatmentQuote", input.mode === "organization" ? "Confirmed participating-office group treatment quote ($)" : "Confirmed participating-office treatment quote ($)", "One confirmed total for the same people and proposed care under the Benefits Plan. Treatment is paid directly to the participating office. Do not include membership cost here.")}
      </fieldset>

      {input.mode === "organization" && <fieldset className="us-calc-fieldset" aria-describedby="us-calc-contribution-help">
        <legend>Separate employer contributions</legend>
        <p id="us-calc-contribution-help" className="us-small">Enter each employer contribution from 0% to 100%, with up to two decimal places. Treatment stays member-paid. The employer share rounds to the nearest cent; members pay the remaining premium or membership amount plus treatment.</p>
        <div className="us-form-row">
          {numberField("employerPremiumContributionPercent", "Employer contribution to insurance premium (%)", "Applies only to the full group annual insurance premium.", "percent")}
          {numberField("employerMembershipContributionPercent", "Employer contribution to Benefits Plan membership (%)", "Applies only to the annualized retail membership cost.", "percent")}
        </div>
      </fieldset>}

      <div className="us-calc-confirmation">
        <label className="us-calc-choice" htmlFor={fieldId("sameCareAndParticipatingQuote")}>
          <input id={fieldId("sameCareAndParticipatingQuote")} type="checkbox" checked={input.sameCareAndParticipatingQuote} aria-invalid={Boolean(errors.sameCareAndParticipatingQuote)} aria-describedby={describedBy("sameCareAndParticipatingQuote", "us-calc-confirm-help")} onChange={(event) => update("sameCareAndParticipatingQuote", event.target.checked)} />
          <span>I confirm both routes use the same people and proposed care, and the Benefit treatment total is a confirmed quote from an office participating in this plan for that care.</span>
        </label>
        <p id="us-calc-confirm-help" className="us-small">A nearby office, listing or eligibility declaration does not confirm participation or exact treatment fees. No patient names, symptoms, images or treatment details are needed here.</p>
        <FieldError field="sameCareAndParticipatingQuote" errors={errors} />
      </div>
      <div className="us-actions"><button type="button" className="us-button" onClick={() => setOutcome(calculateUsCostComparison(input))}>Calculate one-year subtotals</button></div>
      <p className="us-small us-calc-privacy">Values stay only in this component’s temporary state. This calculator makes no request, saves nothing, puts no values in the URL and sends no calculator input to analytics. Editing any input clears the result. There is no submission, purchase or enrollment.</p>
    </div>

    <div className="us-calc-feedback" aria-live="polite" aria-atomic="true">
      {outcome && !outcome.ok && <div className="us-card us-calc-errors">
        <h3>Check these inputs before calculating</h3>
        <ul>{Object.entries(outcome.errors).map(([field, message]) => <li key={field}><a className="us-inline-link" href={`#${fieldId(field as keyof UsCostComparisonInput)}`}>{message}</a></li>)}</ul>
      </div>}
      {outcome?.ok && <Subtotals result={outcome.result} />}
    </div>

    <div className="us-prose us-calc-method">
      <h3>What these subtotals leave out</h3>
      <p>Insurance subtotal = full yearly premium + the entered insurer/office-estimated patient treatment amount. Benefit subtotal = annualized membership cost + the confirmed participating-office quote. The two routes are compared separately; no discounts are stacked. The Benefits Plan membership does not pay claims or reimburse treatment.</p>
      <p>Only one year and the entered care are included. Employer care allowances, administrative charges, taxes, processing fees and other charges are outside these subtotals and must be confirmed separately. No inflation, future utilization or care reduction is assumed.</p>
      <p>Organizations must use the same all-member group and care total for both routes. Retail membership prices are not live group quotes. Self-funded or mixed groups need a scoped comparison separately; this premium-based calculator does not simulate claims or make actuarial predictions.</p>
      <p>A lower entered subtotal does not establish equivalent benefits or guarantee savings. Do not cancel insurance or choose care based on this calculator. Confirm coverage, office participation, exact fees, eligibility and agreement terms with the insurer and office.</p>
      <div className="us-actions"><Link href="/us/join/" className="us-button">Review Benefits Plan options</Link><Link href="/us/partners/" className="us-button us-button-outline">Discuss an organization comparison</Link></div>
      <p className="us-small">This comparison does not purchase a membership. Review Benefits Plan choices, then continue through DentaSmart login to review your account and payment details.</p>
    </div>
  </section>;
}
