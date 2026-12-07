import { buildSavingsBridge } from "@shared/dentalCalculator";
import {
  INSURANCE_PLANS,
  INSURANCE_RESEARCH,
  SOURCE_REGISTER,
  UNPRICED_INSURANCE_CANDIDATES,
} from "@shared/dentalCalculator/data";
import type {
  CalculatorView,
  ComparisonResult,
  ComparisonRow,
  Perspective,
  PlanYearResult,
  ScenarioInputs,
} from "@shared/dentalCalculator/types";
import {
  AIValue,
  Check,
  Disclosure,
  NumberField,
  SelectField,
  TableRegion,
  changeText,
  cost,
  count,
  delta,
  money,
  statusLabel,
  type Update,
} from "./common";
import { AmountBreakdown, MathDialog } from "./MathDialog";

const networkLabel = {
  unknown: "Not checked; participating fees assumed, not verified",
  participating: "Marked participating by you; confirm exact dentist and care",
  nonparticipating: "Not participating; network discounts do not apply",
};
function Status({ year }: { year: PlanYearResult }) {
  return (
    <span className={`dc-status ${year.priced ? "" : "dc-status-unpriced"}`}>
      {year.priced
        ? statusLabel(year.priceStatus)
        : year.availability === "ineligible"
          ? "Not eligible"
          : year.availability === "unmatched"
            ? "Unmatched example"
            : "Quote / review needed"}
    </span>
  );
}
function sumCost(row: ComparisonRow, perspective: Perspective) {
  const costs = row.years.map((year) => cost(year, perspective));
  return costs.some((value) => value == null)
    ? null
    : costs.reduce<number>((total, value) => total + value!, 0);
}

function Planning({
  scenario,
  baseline,
  selected,
  perspective,
  base,
  whatIf,
}: {
  scenario: ScenarioInputs;
  baseline: ComparisonRow;
  selected: ComparisonRow;
  perspective: Perspective;
  base: ComparisonResult;
  whatIf: ComparisonResult | null;
}) {
  const data = selected.years.map((year, index) => ({
    year: index + 1,
    before: cost(baseline.years[index], perspective),
    after: cost(year, perspective),
    saving: year.priced && year.availability === "eligible" && baseline.years[index]?.priced
      ? delta(cost(baseline.years[index], perspective), cost(year, perspective))
      : null,
  }));
  const max = Math.max(
    1,
    ...data.flatMap((item) => [item.before ?? 0, item.after ?? 0]),
  );
  return (
    <Disclosure title="Five-year planning">
      <p>
        Each year is priced independently. Perspective:{" "}
        {perspective === "member"
          ? scenario.audience === "employer"
            ? "employees and families"
            : "household"
          : perspective}
        . Premium / ASO growth {scenario.growth.premiumPercent}%, treatment
        growth {scenario.growth.treatmentPercent}%, membership growth{" "}
        {scenario.growth.membershipPercent}%, insurer payment-cap growth{" "}
        {scenario.growth.capPercent}% per year. These are assumptions, not price
        locks.
      </p>
      <TableRegion label="Five-year annual costs and savings">
        <table>
          <caption>
            Base case; each year covers a full 12 months. No AI care savings.
          </caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Starting point</th>
              <th scope="col">Selected option</th>
              <th scope="col">Annual change</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.year}>
                <th scope="row">{item.year}</th>
                <td>{money(item.before, true)}</td>
                <td>{money(item.after, true)}</td>
                <td>{changeText(item.saving, true)}</td>
              </tr>
            ))}
            <tr className="dc-total">
              <th scope="row">Five-year total</th>
              <td>{money(sumCost(baseline, perspective), true)}</td>
              <td>{money(sumCost(selected, perspective), true)}</td>
              <td>
                {changeText(
                  data.every((item) => item.saving != null) ? delta(
                    sumCost(baseline, perspective),
                    sumCost(selected, perspective),
                  ) : null,
                  true,
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </TableRegion>
      <figure className="dc-chart">
        <figcaption>
          Annual spending · starting point and selected option
        </figcaption>
        <div className="dc-chart-legend">
          <span>
            <i className="dc-key-before" />
            Starting point
          </span>
          <span>
            <i className="dc-key-after" />
            Selected option
          </span>
        </div>
        {data.map((item) => (
          <div className="dc-chart-year" key={item.year}>
            <strong>Year {item.year}</strong>
            <div>
              <div className="dc-chart-line">
                <span
                  className="dc-bar dc-before"
                  style={{ width: `${((item.before ?? 0) / max) * 100}%` }}
                />
                <span>{money(item.before)}</span>
              </div>
              <div className="dc-chart-line">
                <span
                  className="dc-bar dc-after"
                  style={{ width: `${((item.after ?? 0) / max) * 100}%` }}
                />
                <span>{money(item.after)}</span>
              </div>
            </div>
          </div>
        ))}
      </figure>
      <p className="dc-help">
        Household ages advance and use each person’s future care choices.
        Employer enrollment and care mix stay fixed as an aggregate planning
        scenario. Neither predicts future treatment. Frequency limits and
        repeat-work rules are not exhaustive.
      </p>
      {whatIf && (
        <p className="dc-note">
          Separate hypothetical AI five-year selected total:{" "}
          {money(
            sumCost(
              whatIf.rows.find((row) => row.id === selected.id) || selected,
              perspective,
            ),
            true,
          )}
          . Base totals above do not change.
        </p>
      )}
      <MathDialog
        scenario={scenario}
        base={base}
        whatIf={whatIf}
        rowId={selected.id}
        selectedId={baseline.id}
        sideBySide
        label="View five-year math by year"
      />
    </Disclosure>
  );
}

function Sources({
  base,
  scenario,
}: {
  base: ComparisonResult;
  scenario: ScenarioInputs;
}) {
  return (
    <Disclosure title="Insurance examples, fee sources and assumptions">
      <p>
        Data version: {base.dataVersion}. Ten priced illustrations include eight
        historical premium snapshots and two California starting-price examples.
        Research was checked December 6 Eastern / December 7 UTC, 2026. Each
        record carries its own date and scope. None establishes a live quote,
        local availability or a provider match.
      </p>
      <Disclosure title="Six additional insurance candidates need matching quotes">
        <p>These named plans are not priced comparisons or available-offer rankings. Unknown prices and benefits have not been turned into zero.</p>
        {UNPRICED_INSURANCE_CANDIDATES.map((candidate) => (
          <article key={candidate.id} className="dc-source-plan">
            <h4>{candidate.engineConfig.name}</h4>
            <p>{candidate.engineConfig.priceBasis}</p>
            <p className="dc-help">{candidate.unknownFields.join(" ")}</p>
          </article>
        ))}
      </Disclosure>
      <Disclosure title="Exact policy terms this model cannot fully apply">
        <p>Published day-based waits remain day-based evidence. A three-month budget input is not an exact conversion of 90 days. Only explicitly supported per-code wait exceptions are applied. Alternate-benefit amounts, per-tooth history, rolling service intervals and separate out-of-network preventive deductibles may need an exact policy calculation.</p>
        {INSURANCE_RESEARCH.curatedPlans.map((plan) => (
          <article key={plan.id} className="dc-source-plan">
            <h4>{plan.engineConfig.name}</h4>
            <ul className="dc-help">{plan.implementationCompatibility.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
          </article>
        ))}
      </Disclosure>
      <div className="dc-source-list">
        {SOURCE_REGISTER.map((source) => (
          <article key={source.id}>
            <h4>{source.title}</h4>
            <p className="dc-help">
              {source.publisher} · {statusLabel(source.status)} · checked{" "}
              {source.checkedDate}
            </p>
            <p>{source.scope}</p>
            <p className="dc-help">
              Supports: {source.fields.join(", ") || "See scope"}.
            </p>
            {source.assumptions.length > 0 && (
              <ul className="dc-help">
                {source.assumptions.map((assumption, i) => (
                  <li key={i}>{assumption}</li>
                ))}
              </ul>
            )}
            {source.url?.startsWith("https://") && (
              <a
                className="dc-text-link"
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read source
              </a>
            )}
          </article>
        ))}
      </div>
      <Disclosure title="Loaded insurance design details">
        {INSURANCE_PLANS.map((plan) => (
          <article className="dc-source-plan" key={plan.id}>
            <h4>{plan.name}</h4>
            <p>{plan.priceBasis}</p>
            <p className="dc-help">
              {statusLabel(plan.seedStatus)} · checked{" "}
              {plan.verificationDate || plan.seedVerifiedDate} ·{" "}
              {plan.market || "retail"} · reference{" "}
              {plan.referenceState || "location matching required"}. Family
              pricing:{" "}
              {plan.familyMonthly != null
                ? "loaded family price"
                : plan.familyEstimate
                  ? "estimated budget if no actual price entered"
                  : "unknown without quote"}
              . {plan.note}
            </p>
            {plan.sourceUrl.startsWith("https://") && (
              <a
                href={plan.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dc-text-link"
              >
                Insurance source
              </a>
            )}
          </article>
        ))}
      </Disclosure>
      <p className="dc-help">
        Selected fee schedule:{" "}
        {scenario.feeSchedule === "national"
          ? "national proposal example"
          : scenario.feeSchedule === "sample8"
            ? "provider sample 8"
            : "provider sample 3"}
        . Provider samples are not universal statewide prices. Allowed-fee
        percentages are editable assumptions unless exact fees are entered. Lab,
        materials, scans, sedation and other extras may be additional. No
        stacking of PPO payments with a separate discount-network fee is
        assumed.
      </p>
    </Disclosure>
  );
}

export function Results({
  scenario,
  base,
  whatIf,
  view,
  onView,
  update,
  manual,
  onAutomatic,
}: {
  scenario: ScenarioInputs;
  base: ComparisonResult;
  whatIf: ComparisonResult | null;
  view: CalculatorView;
  onView: (change: Partial<CalculatorView>) => void;
  update: Update;
  manual: boolean;
  onAutomatic: () => void;
}) {
  const employer = scenario.audience === "employer";
  const selected =
    base.rows.find((row) => row.id === view.selectedOptionId) ||
    base.rows.find((row) => row.id === base.recommendation.optionId) ||
    base.rows[0];
  const baseline =
    base.rows.find((row) => row.id === base.baselineId) || base.rows[0];
  const before = baseline.years[0];
  const after = selected.years[0];
  const saving = delta(
    cost(before, view.perspective),
    cost(after, view.perspective),
  );
  const validComparison =
    before.priced &&
    after.priced &&
    after.availability !== "ineligible" &&
    after.availability !== "unmatched";
  const knownSaving = validComparison ? saving : null;
  const bridge = validComparison ? buildSavingsBridge(before, after) : null;
  const employerSavings = validComparison ? delta(before.employerCost, after.employerCost) : null;
  const memberSavings = validComparison ? delta(before.memberCost, after.memberCost) : null;
  const costShift =
    employerSavings != null &&
    memberSavings != null &&
    employerSavings > 0.005 &&
    memberSavings < -0.005;
  const enrolled =
    base.cohorts.individualMemberships + base.cohorts.familyMemberships;
  const currentPerspective =
    view.perspective === "member"
      ? employer
        ? "Employees and families"
        : "Your household"
      : view.perspective === "employer"
        ? "Employer"
        : "Everyone together";
  const headline =
    knownSaving == null
      ? "Check inputs before comparing savings"
      : Math.abs(knownSaving) < 0.005
        ? "About the same cost"
        : knownSaving > 0
          ? "Estimated annual savings"
          : "Estimated added annual cost";
  const selectedWhatIf = whatIf?.rows.find((row) => row.id === selected.id);
  const whatIfBefore = whatIf?.rows.find((row) => row.id === baseline.id);
  const mathProps = { scenario, base, whatIf, selectedId: selected.id };
  return (
    <div className="dc-stack">
      <section
        className={`dc-result-hero ${knownSaving != null && knownSaving < -0.005 ? "dc-added" : ""}`}
        data-testid="calculator-results"
        aria-labelledby="dc-outcome"
      >
        <div className="dc-heading-row">
          <p className="dc-kicker">
            Year 1 · same dental work · base case: 0% AI care savings
          </p>
          <button
            type="button"
            className="dc-button dc-secondary dc-button-small"
            onClick={() => onView({ screen: "answers" })}
          >
            Edit answers
          </button>
        </div>
        <p>{currentPerspective}</p>
        <h3 id="dc-outcome">{headline}</h3>
        {knownSaving != null && Math.abs(knownSaving) >= 0.005 && (
          <p className="dc-savings" aria-live="polite" aria-atomic="true">
            {money(Math.abs(knownSaving))}
          </p>
        )}
        {knownSaving != null &&
          cost(before, view.perspective)! > 0 &&
          Math.abs(knownSaving) >= 0.005 && (
            <p>
              {(
                (Math.abs(knownSaving) / cost(before, view.perspective)!) *
                100
              ).toLocaleString("en-US", { maximumFractionDigits: 1 })}
              % {knownSaving > 0 ? "lower" : "higher"} than the starting point
            </p>
          )}
        <p>
          {baseline.name} → <strong>{selected.name}</strong>
        </p>
        <div className="dc-grid dc-grid-2">
          <SelectField
            label="Whose costs?"
            value={view.perspective}
            onChange={(value) => onView({ perspective: value as Perspective })}
          >
            <option value="member">
              {employer ? "Employees and families" : "My household"}
            </option>
            <option value="employer">Employer</option>
            <option value="combined">Everyone together</option>
          </SelectField>
          <SelectField
            label="Option to compare"
            value={selected.id}
            onChange={(value) => onView({ selectedOptionId: value })}
          >
            {base.rows
              .filter(
                (row) =>
                  scenario.country === "US" ||
                  !["benefit", "careBudget"].includes(row.kind),
              )
              .map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                  {row.years[0].priced ? "" : " · not priced"}
                </option>
              ))}
          </SelectField>
        </div>
        <p className="dc-help">
          {manual
            ? "Your manually selected option is shown. It has not been relabeled as the suggested route."
            : `Suggested DentaSmart route: ${base.recommendation.headline}`}
        </p>
        {manual && (
          <button
            type="button"
            className="dc-button dc-quiet dc-button-small"
            onClick={onAutomatic}
          >
            Use suggested option
          </button>
        )}
        {after.availability === "unmatched" && <p className="dc-warning">This insurance design is an unmatched illustration. Its example costs are shown, but matching local quote and policy details are needed before comparing available-offer savings.</p>}
        <p className="dc-help">
          Lowest estimated cost among usable examples:{" "}
          {base.rows.find((row) => row.id === base.recommendation.lowestCostId)
            ?.name || "No comparable priced offer"}
          . Historical alternatives are scenarios, not confirmed available
          quotes.
        </p>
      </section>
      {(scenario.country === "other" ||
        scenario.benefitNetwork === "unknown" ||
        (employer && !scenario.workforce.eligibilityConfirmed) ||
        !after.priced) && (
        <aside className="dc-note" aria-label="Comparison assumptions">
          <strong>Before using this estimate</strong>
          <ul>
            {scenario.country === "other" && (
              <li>
                App membership is shown in USD. U.S. care prices are not local
                estimates; total care and insurance costs remain unknown.
              </li>
            )}
            {scenario.country === "US" &&
              scenario.benefitNetwork === "unknown" && (
                <li>
                  Benefits participating fees are assumed. No dentist match or
                  exact local price has been verified.
                </li>
              )}
            {employer && !scenario.workforce.eligibilityConfirmed && (
              <li>
                Multi-state rollout eligibility is unconfirmed. Modeled Benefits
                costs assume everyone is eligible in the selected state.
              </li>
            )}
            {!after.priced && (
              <li>
                {after.notes.join(" ") ||
                  "This option needs a matching quote or eligibility review before savings can be calculated."}
              </li>
            )}
          </ul>
        </aside>
      )}
      <section className="dc-card">
        <h3>Who saves? Who pays?</h3>
        <TableRegion label="Starting and selected costs for both payers">
          <table>
            <caption>
              Annual base costs in USD. Employer help is a transfer, not an
              additional combined saving.
            </caption>
            <thead>
              <tr>
                <th scope="col">Who pays</th>
                <th scope="col">Starting point</th>
                <th scope="col">Selected option</th>
                <th scope="col">Annual change</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["employer", "Employer"],
                  [
                    "member",
                    employer ? "Employees and families" : "Your household",
                  ],
                  ["combined", "Together"],
                ] as const
              ).map(([perspective, label]) => (
                <tr
                  key={perspective}
                  className={perspective === "combined" ? "dc-total" : ""}
                >
                  <th scope="row">{label}</th>
                  <td>{money(cost(before, perspective), true)}</td>
                  <td>{money(cost(after, perspective), true)}</td>
                  <td>
                    {validComparison
                      ? changeText(
                          delta(
                            cost(before, perspective),
                            cost(after, perspective),
                          ),
                          true,
                        )
                      : "Cannot compare yet"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        {costShift && (
          <p className="dc-warning">
            <strong>
              The employer saves, but employees pay more. This is a cost shift.
            </strong>{" "}
            Compare the care-budget option and high-care family risks before
            considering replacement.
          </p>
        )}
        {employer && scenario.funding === "none" && (
          <p className="dc-note">
            Current employer dental spending is zero.{" "}
            {after.employerCost != null && after.employerCost > 0
              ? `${money(after.employerCost, true)} is new employer spending, not employer savings.`
              : "Any sponsored membership or care allowance adds employer spending."}
          </p>
        )}
        {employer && enrolled > 0 && knownSaving != null && (
          <p className="dc-help">
            Average {currentPerspective.toLowerCase()} change:{" "}
            {changeText(knownSaving / enrolled, true)} per enrolled membership.
            An average does not mean every family saves.
          </p>
        )}
        {memberSavings != null &&
          memberSavings > 0 &&
          employerSavings != null &&
          employerSavings < 0 && (
            <p className="dc-note">
              Members pay less partly because the employer pays more. The
              combined row separates total cost from this funding transfer.
            </p>
          )}
      </section>
      <div className="dc-two-cards">
        {[
          { row: baseline, year: before, title: "Your starting point" },
          { row: selected, year: after, title: "Your selected option" },
        ].map(({ row, year, title }, index) => (
          <section
            className={`dc-card ${index ? "dc-selected-card" : ""}`}
            key={title}
          >
            <p className="dc-kicker">{title}</p>
            <h3>{row.name}</h3>
            <Status year={year} />
            <dl className="dc-amounts">
              <div>
                <dt>Full annual insurance premium</dt>
                <dd>{money(year.fullInsurancePremium, true)}</dd>
              </div>
              <div>
                <dt>DentaSmart membership</dt>
                <dd>{money(year.membership, true)}</dd>
              </div>
              <div>
                <dt>Patient dentist bills</dt>
                <dd>{money(year.patientTreatment, true)}</dd>
              </div>
              <div>
                <dt>Employer premium help</dt>
                <dd>{money(year.employerPremiumSupport, true)}</dd>
              </div>
              <div>
                <dt>Employer membership help</dt>
                <dd>{money(year.employerMembershipSupport, true)}</dd>
              </div>
              <div>
                <dt>Used employer care help</dt>
                <dd>{money(year.careAllowanceUsed, true)}</dd>
              </div>
              <div className="dc-total">
                <dt>{currentPerspective}</dt>
                <dd>{money(cost(year, view.perspective), true)}</dd>
              </div>
            </dl>
            <p className="dc-help">{row.limitLabel}</p>
            <MathDialog {...mathProps} rowId={row.id} />
          </section>
        ))}
      </div>
      <section className="dc-card">
        <h3>Where does the cost change come from?</h3>
        {bridge ? (
          <>
            <TableRegion label="Sources of cost change">
              <table>
                <caption>
                  Base case · starting point minus selected option. This is an
                  accounting bridge, not an estimate of insurer profit.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Source of change</th>
                    <th scope="col">Before</th>
                    <th scope="col">After</th>
                    <th scope="col">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["financing", "Plan costs after insurance payments"],
                      ["care", "Price of the same dental work"],
                      ["membership", "DentaSmart membership"],
                    ] as const
                  ).map(([key, label]) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      <td>{money(bridge[key].before, true)}</td>
                      <td>{money(bridge[key].after, true)}</td>
                      <td>{changeText(bridge[key].change, true)}</td>
                    </tr>
                  ))}
                  <tr className="dc-total">
                    <th scope="row">Combined change</th>
                    <td>{money(before.combinedCost, true)}</td>
                    <td>{money(after.combinedCost, true)}</td>
                    <td>{changeText(bridge.combinedSavings, true)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Employer help (member costs only)</th>
                    <td>{money(bridge.employerHelp.before, true)}</td>
                    <td>{money(bridge.employerHelp.after, true)}</td>
                    <td>
                      {changeText(
                        bridge.memberSavings - bridge.combinedSavings,
                        true,
                      )}{" "}
                      for members
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Member change, including employer help</th>
                    <td>{money(before.memberCost, true)}</td>
                    <td>{money(after.memberCost, true)}</td>
                    <td>{changeText(bridge.memberSavings, true)}</td>
                  </tr>
                </tbody>
              </table>
            </TableRegion>
            <p className="dc-help">
              Lower plan fees, different provider prices and membership fees are
              separate. Paying the dentist directly does not by itself create
              savings. Employer allowances change who pays, not the combined
              bill.
            </p>
          </>
        ) : (
          <p>
            A savings-source bridge needs two fully priced rows. Missing prices
            are not zero.
          </p>
        )}
        <MathDialog
          {...mathProps}
          rowId={selected.id}
          selectedId={baseline.id}
          sideBySide
          label="See exact savings math · side by side"
        />
      </section>
      <section className="dc-card dc-payment">
        <h3>Paying for care and checking your dentist</h3>
        <p>
          {selected.kind === "benefit" || selected.kind === "careBudget"
            ? "You pay the participating dentist directly. Benefits membership pays no claims and treatment costs extra. Employer care help, if modeled, may arrive after you pay."
            : selected.kind === "app"
              ? "App-only has no discount network or treatment payment benefit. Dentist bills remain separate."
              : selected.kind === "currentApp"
                ? "Your current insurance still handles covered claims. The app does not change its policy, network or exclusions."
                : "Insurance payment depends on the actual policy, network, waiting periods and remaining limits. Confirm your estimate with the insurer and office."}
        </p>
        <dl className="dc-access">
          <div>
            <dt>Benefits network</dt>
            <dd>{networkLabel[scenario.benefitNetwork]}</dd>
          </div>
          <div>
            <dt>Insurance network</dt>
            <dd>{networkLabel[scenario.insuranceNetwork]}</dd>
          </div>
        </dl>
        <h4>Before you book or change a plan</h4>
        <ul className="dc-checklist">
          <li>
            Confirm the exact network and office participation for this plan,
            not only a clinic listing.
          </li>
          <li>
            Ask whether the dentist accepts new patients and offers the planned
            procedure.
          </li>
          <li>
            Get written fees, including lab work, scans, materials, sedation and
            other extras.
          </li>
          <li>
            Check coverage exclusions, waiting periods, referral rules and
            remaining benefits.
          </li>
          <li>
            Confirm when any employer care help is paid. Do not cancel coverage
            based on this estimate alone.
          </li>
        </ul>
        <a className="dc-text-link" href="/us/find-a-dentist/">
          Review the provider-check route
        </a>
      </section>
      <section className="dc-card">
        <h3>All options for this scenario</h3>
        <p className="dc-help">
          Benefits Plan is featured for visibility, not given a lower calculated
          price.{" "}
          {base.recommendation.comparableExamples > 0
            ? `It is lower cost than ${base.recommendation.lowerThanExamples} of ${base.recommendation.comparableExamples} comparable loaded insurance examples in the engine’s scenario comparison; this is not a success rate for people.`
            : "No matched insurance examples are eligible for a cost-ranking claim."}{" "}
          Rows marked unmatched or not eligible are excluded from
          available-offer ranking.
        </p>
        <TableRegion label="All plan comparison; scroll horizontally for more columns">
          <table className="dc-all-plans">
            <caption>
              Year 1 · base case. Unknown costs are “Not priced,” not $0.
              Insurance examples are not live local or group offers.
            </caption>
            <thead>
              <tr>
                <th scope="col">Option and source status</th>
                {employer ? (
                  <>
                    <th scope="col">Employer total</th>
                    <th scope="col">Employees total</th>
                    <th scope="col">Combined total</th>
                  </>
                ) : (
                  <>
                    <th scope="col">Member plan fees</th>
                    <th scope="col">Dentist bills after insurer</th>
                    <th scope="col">Member total</th>
                  </>
                )}
                {whatIf && (
                  <th scope="col">AI what-if · {currentPerspective}</th>
                )}
                <th scope="col">Limit / use rule</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {base.rows
                .filter(
                  (row) =>
                    scenario.country === "US" ||
                    !["benefit", "careBudget"].includes(row.kind),
                )
                .map((row) => {
                  const year = row.years[0];
                  const hypothetical = whatIf?.rows.find(
                    (item) => item.id === row.id,
                  )?.years[0];
                  const fee =
                    year.fullInsurancePremium == null ||
                    year.membership == null ||
                    year.employerPremiumSupport == null ||
                    year.employerMembershipSupport == null ||
                    year.employeePlanContribution == null
                      ? null
                      : year.fullInsurancePremium +
                        year.membership -
                        year.employerPremiumSupport -
                        year.employerMembershipSupport +
                        year.employeePlanContribution;
                  return (
                    <tr
                      key={row.id}
                      className={`${row.kind === "benefit" ? "dc-featured-row" : ""} ${row.id === selected.id ? "dc-chosen-row" : ""}`}
                    >
                      <th scope="row">
                        {row.kind === "benefit" && (
                          <span className="dc-featured-label">Featured</span>
                        )}
                        <span>{row.name}</span>
                        <Status year={year} />
                        <small>
                          {row.rankingEligible
                            ? "Eligible for modeled comparison"
                            : "Not an available-offer ranking"}{" "}
                          · {year.availability}
                        </small>
                        <small>{row.priceBasis}</small>
                      </th>
                      {employer ? (
                        <>
                          <td>{money(year.employerCost, true)}</td>
                          <td>{money(year.memberCost, true)}</td>
                          <td>{money(year.combinedCost, true)}</td>
                        </>
                      ) : (
                        <>
                          <td>{money(fee, true)}</td>
                          <td>{money(year.patientTreatment, true)}</td>
                          <td>{money(year.memberCost, true)}</td>
                        </>
                      )}
                      {whatIf && (
                        <td>
                          {money(cost(hypothetical, view.perspective), true)}
                        </td>
                      )}
                      <td>{row.limitLabel}</td>
                      <td>
                        <button
                          type="button"
                          className="dc-button dc-secondary dc-button-small"
                          aria-pressed={row.id === selected.id}
                          onClick={() => onView({ selectedOptionId: row.id })}
                        >
                          {row.id === selected.id ? "Selected" : "Compare"}
                        </button>
                        <MathDialog {...mathProps} rowId={row.id} />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </TableRegion>
      </section>
      <Disclosure title="Full selected cost breakdown and model cautions">
        <AmountBreakdown year={after} />
        <MathDialog
          {...mathProps}
          rowId={selected.id}
          label="Open procedure and claim ledgers"
        />
        {base.recommendation.reasons.length > 0 && (
          <>
            <h4>Why this route was suggested</h4>
            <ul>
              {base.recommendation.reasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
          </>
        )}
        {[...base.warnings, ...base.recommendation.cautions, ...after.notes]
          .length > 0 && (
          <>
            <h4>Check before deciding</h4>
            <ul>
              {Array.from(
                new Set([
                  ...base.warnings,
                  ...base.recommendation.cautions,
                  ...after.notes,
                ]),
              ).map((warning, index) => (
                <li key={index}>{warning}</li>
              ))}
            </ul>
          </>
        )}
        {employer && (
          <p className="dc-help">
            Actual weighted population:{" "}
            {count(base.cohorts.individualMemberships)} individual memberships,{" "}
            {count(base.cohorts.familyMemberships)} family memberships,{" "}
            {count(base.cohorts.coveredLives)} lives,{" "}
            {count(base.cohorts.representativeCount)} representative cohorts. No
            employee health records are used.
          </p>
        )}
      </Disclosure>
      <Disclosure title="Personal AI Dentist value">
        <AIValue compact />
        <p className="dc-help">
          At least one valid mouth photo or supported X-ray is needed for an
          assessment in the app. A treatment quote is optional supporting
          material and is not enough alone. Do not upload medical information to
          this calculator. Previously unlocked reports remain available in
          History after paid membership ends.
        </p>
      </Disclosure>
      <section className="dc-card">
        <h3>Separate AI savings what-if</h3>
        <Check
          label="Show an AI savings what-if"
          checked={scenario.aiWhatIf.enabled}
          onChange={(value) =>
            update((previous) => ({
              ...previous,
              aiWhatIf: { ...previous.aiWhatIf, enabled: value },
            }))
          }
        />
        <p className="dc-help">
          A sensitivity test, not measured DentaSmart performance, a provider
          discount, a guarantee or an actuarial forecast. The base headline and
          base savings bridge above always use 0% AI-driven care savings.
        </p>
        {scenario.aiWhatIf.enabled && (
          <>
            <NumberField
              label="Assumed reduction in repair and gum-care spending (%)"
              value={scenario.aiWhatIf.reductionPercent}
              max={20}
              step={1}
              onChange={(value) => {
                if (
                  value != null &&
                  Number.isInteger(value) &&
                  value >= 0 &&
                  value <= 20
                )
                  update((previous) => ({
                    ...previous,
                    aiWhatIf: { ...previous.aiWhatIf, reductionPercent: value },
                  }));
              }}
              help="Applied to eligible nonpreventive expense before claims and allowance calculations. Routine visits, premiums, ASO and membership fees do not change."
            />
            <TableRegion label="Separate hypothetical AI scenario">
              <table>
                <caption>
                  {currentPerspective} · year 1 · hypothetical only
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Measure</th>
                    <th scope="col">Base case</th>
                    <th scope="col">AI what-if</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Selected option cost</th>
                    <td>{money(cost(after, view.perspective), true)}</td>
                    <td>
                      {money(
                        cost(selectedWhatIf?.years[0], view.perspective),
                        true,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Change from starting point</th>
                    <td>{changeText(knownSaving, true)}</td>
                    <td>
                      {changeText(
                        selectedWhatIf?.years[0]?.availability === "eligible" ? delta(
                          cost(whatIfBefore?.years[0], view.perspective),
                          cost(selectedWhatIf?.years[0], view.perspective),
                        ) : null,
                        true,
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </TableRegion>
            <p className="dc-help">
              Same hypothesis for app-only, current + app and Benefits routes.
              Unit fees stay visible and unchanged; hypothetical expense is
              recalculated before deductibles, insurer shares, caps and employer
              care help. Earlier attention may also increase near-term care.
            </p>
            {whatIf && (
              <p className="dc-help">
                Conditional what-if suggestion: {whatIf.recommendation.headline}
                . This does not replace the base suggestion.
              </p>
            )}
          </>
        )}
      </section>
      <Planning
        scenario={scenario}
        baseline={baseline}
        selected={selected}
        perspective={view.perspective}
        base={base}
        whatIf={whatIf}
      />
      <Sources base={base} scenario={scenario} />
      <p className="dc-disclaimer">
        Estimates compare different benefit models, not equivalent coverage. No
        savings, clinical result, tax advantage, provider access or future fee
        is guaranteed. Confirm actual terms, eligibility and written dentist
        fees before choosing a plan.
      </p>
    </div>
  );
}
