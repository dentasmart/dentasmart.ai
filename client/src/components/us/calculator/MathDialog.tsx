import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  buildSavingsBridge,
  makeWeightedPopulation,
  resolveMembershipPrice,
} from "@shared/dentalCalculator";
import { SOURCE_REGISTER } from "@shared/dentalCalculator/data";
import type {
  ComparisonResult,
  ComparisonRow,
  PlanYearResult,
  ScenarioInputs,
} from "@shared/dentalCalculator/types";
import {
  Disclosure,
  SelectField,
  TableRegion,
  changeText,
  count,
  delta,
  money,
  statusLabel,
} from "./common";

export function AmountBreakdown({ year }: { year: PlanYearResult }) {
  const lines: [string, number | null][] = [
    ["Full insurance premium", year.fullInsurancePremium],
    ["DentaSmart membership", year.membership],
    ["Patient dentist bills after plan payments", year.patientTreatment],
    [
      "Insurer / self-funded plan paid claims (not added to insured premiums)",
      year.insurerOrPlanPaidClaims,
    ],
    ["ASO / claims administration", year.ASO],
    ["Employer premium help", year.employerPremiumSupport],
    ["Employer membership help", year.employerMembershipSupport],
    ["Employee plan contribution", year.employeePlanContribution],
    ["Care allowance available", year.careAllowanceAvailable],
    ["Care allowance used", year.careAllowanceUsed],
    ["Care allowance unused (not spending)", year.careAllowanceUnused],
    ["Member / employee total", year.memberCost],
    ["Employer total", year.employerCost],
    ["Combined total", year.combinedCost],
  ];
  return (
    <dl className="dc-amounts">
      {lines.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{money(value, true)}</dd>
        </div>
      ))}
    </dl>
  );
}

function YearMath({
  row,
  year,
  scenario,
}: {
  row: ComparisonRow;
  year: PlanYearResult;
  scenario: ScenarioInputs;
}) {
  const sourceIds = new Set([...row.sourceIds, ...year.sourceIds]);
  const product = ["benefit", "careBudget"].includes(row.kind)
    ? "benefit"
    : "app";
  const hasMembership = ["benefit", "careBudget", "app", "currentApp"].includes(
    row.kind,
  );
  const familySize =
    scenario.audience === "employer"
      ? scenario.workforce.familySize
      : scenario.household.members.length;
  const individualRate = hasMembership
    ? resolveMembershipPrice(product, "individual", 1, scenario.benefitBilling)
        .annual
    : 0;
  const familyRate = hasMembership
    ? resolveMembershipPrice(
        product,
        "family",
        familySize,
        scenario.benefitBilling,
        scenario.benefitFullFamilyQuote,
      ).annual
    : 0;
  const cohorts =
    scenario.audience === "employer"
      ? makeWeightedPopulation(scenario.workforce)
      : [];
  return (
    <section className="dc-math-plan">
      <h3>
        {row.name} · year {year.year}
      </h3>
      <p className="dc-note">
        {statusLabel(year.priceStatus)} · {year.availability} · {row.priceBasis}
      </p>
      <p>{row.limitLabel}</p>
      {!year.priced && (
        <p className="dc-error">
          This row is not fully priced. Unknown totals are not zero.
        </p>
      )}
      <AmountBreakdown year={year} />
      <Disclosure title="Memberships, premiums and employer funding" open>
        <p>
          {count(year.individualMemberships)} individual memberships +{" "}
          {count(year.familyMemberships)} family memberships;{" "}
          {count(year.coveredLives)} covered people. Full annual membership:{" "}
          {money(year.membership, true)}. Full annual insurance premium:{" "}
          {money(year.fullInsurancePremium, true)}.
        </p>
        <p className="dc-help">
          Membership is charged per membership, not per covered person. The
          annual premium includes 12 months for the actual weighted membership
          tiers. Billing:{" "}
          {scenario.benefitBilling === "annual"
            ? "annual payment"
            : "monthly billing; 12 months of use modeled, with no 12-month commitment"}
          .{" "}
          {scenario.audience === "employer"
            ? `Employer membership share: ${scenario.workforce.membershipContributionPercent}%. Premium support mode: ${scenario.workforce.insuranceSupportMode === "percent" ? `${scenario.workforce.insuranceContributionIndividualPercent}% individual / ${scenario.workforce.insuranceContributionFamilyPercent}% family` : `${money(scenario.workforce.insuranceIndividualMonthlyHelp, true)} individual / ${money(scenario.workforce.insuranceFamilyMonthlyHelp, true)} family per month`}. ASO input: ${money(scenario.workforce.asoMonthlyPerLife, true)} per covered life per month.`
            : `Workplace premium support: ${scenario.household.employerPremiumPercent}%; separate membership support: ${scenario.household.employerMembershipPercent}%. Workplace premium support does not carry to a new retail policy.`}
        </p>
        <p className="dc-help">
          Year-1 annual membership rates from the engine price resolver:
          individual {money(individualRate, true)}; family ({familySize} people){" "}
          {money(familyRate, true)}. Actual membership counts above use these
          tiers. Membership growth input is {scenario.growth.membershipPercent}%
          per year; the displayed year’s total is the engine output, not a
          rounded rate multiplied again.
        </p>
        <p className="dc-help">
          Funding totals above are the engine’s actual weighted outputs. No
          rounded per-tier rate is invented from a blended total.
        </p>
        {cohorts.length > 0 && (
          <Disclosure title="Exact representative cohort counts">
            <TableRegion label="Representative household weights">
              <table>
                <caption>
                  Actual deterministic population weights; no million-person
                  expansion or rounding to whole households.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Cohort</th>
                    <th scope="col">Tier</th>
                    <th scope="col">Expected memberships</th>
                    <th scope="col">People and care</th>
                  </tr>
                </thead>
                <tbody>
                  {cohorts.map((cohort) => (
                    <tr key={cohort.id}>
                      <th scope="row">{cohort.id}</th>
                      <td>{cohort.tier}</td>
                      <td>{cohort.weight.toPrecision(15)}</td>
                      <td>
                        {cohort.members
                          .map(
                            (person) =>
                              `${person.age + year.year - 1} years: ${person.care}`,
                          )
                          .join("; ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          </Disclosure>
        )}
      </Disclosure>
      <Disclosure title={`Procedure fee groups (${year.feeGroups.length})`}>
        <TableRegion label="Procedure quantities and fees">
          <table>
            <caption>
              Actual fee groups from the calculation. Expense factor is separate
              from the unchanged unit fee.
            </caption>
            <thead>
              <tr>
                <th scope="col">Procedure</th>
                <th scope="col">Expected quantity</th>
                <th scope="col">Normal unit</th>
                <th scope="col">Applied unit</th>
                <th scope="col">Growth factor</th>
                <th scope="col">Expense factor</th>
                <th scope="col">Normal total</th>
                <th scope="col">Charged total</th>
              </tr>
            </thead>
            <tbody>
              {year.feeGroups.map((group, index) => (
                <tr key={index}>
                  <th scope="row">
                    {group.code} · {group.name}
                  </th>
                  <td>{count(group.quantity)}</td>
                  <td>{money(group.normalUnitFee, true)}</td>
                  <td>{money(group.appliedUnitFee, true)}</td>
                  <td>{count(group.growthFactor)}</td>
                  <td>{count(group.expenseFactor)}</td>
                  <td>{money(group.normalTotal, true)}</td>
                  <td>{money(group.chargedTotal, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        {year.feeGroups.length === 0 && (
          <p className="dc-help">No procedure fee groups for this row.</p>
        )}
      </Disclosure>
      <Disclosure
        title={`Claim-level deductible, wait and limit audit (${year.claimAudit.length})`}
      >
        <p className="dc-help">
          These are representative model IDs, not patient or employee
          identities. Each cohort retains its own people and deductible/cap
          ledgers. Expected cohort weights are not rounded to whole memberships.
          Per-claim amounts and the cohort weight are shown separately.
        </p>
        <TableRegion label="Actual insurance claims audit">
          <table>
            <caption>Claims returned by the same engine as the totals.</caption>
            <thead>
              <tr>
                <th scope="col">Cohort / person</th>
                <th scope="col">Cohort weight</th>
                <th scope="col">Work / quantity</th>
                <th scope="col">Normal / allowed / charged</th>
                <th scope="col">Deductible applied</th>
                <th scope="col">Insurer share</th>
                <th scope="col">Wait / exclusion</th>
                <th scope="col">Before cap / room</th>
                <th scope="col">Plan paid / patient bill</th>
                <th scope="col">Deductible / cap left</th>
              </tr>
            </thead>
            <tbody>
              {year.claimAudit.map((claim, index) => (
                <tr key={index}>
                  <th scope="row">
                    {claim.cohortId}
                    <br />
                    {claim.personId}
                  </th>
                  <td>{count(claim.cohortWeight)}</td>
                  <td>
                    {claim.code} · {claim.name}
                    <br />
                    {count(claim.quantity)} · {claim.category}
                    <br />
                    Unit normal {money(claim.unitNormalFee, true)} / allowed{" "}
                    {money(claim.unitAllowedFee, true)}
                    <br />
                    Growth ×{count(claim.growthFactor)}; expense ×
                    {count(claim.expenseFactor)}
                  </td>
                  <td>
                    {money(claim.normal, true)} / {money(claim.allowed, true)} /{" "}
                    {money(claim.charged, true)}
                  </td>
                  <td>{money(claim.deductibleApplied, true)}</td>
                  <td>{count(claim.share * 100)}%</td>
                  <td>
                    {claim.waiting ? "Waiting" : "Wait not blocking"}
                    <br />
                    {claim.excluded
                      ? claim.excludedReason || "Excluded"
                      : "Not excluded by modeled rules"}
                  </td>
                  <td>
                    {money(claim.beforeCap, true)} /{" "}
                    {claim.capRoom == null
                      ? "No counted cap"
                      : money(claim.capRoom, true)}
                  </td>
                  <td>
                    {money(claim.insurerPaid, true)} /{" "}
                    {money(claim.patientBill, true)}
                  </td>
                  <td>
                    {money(claim.remainingDeductible, true)} /{" "}
                    {claim.remainingCap == null
                      ? "No counted cap"
                      : money(claim.remainingCap, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        {year.claimAudit.length === 0 && (
          <p>
            No insurance claim audit applies to this row. Benefits membership
            pays no claims.
          </p>
        )}
      </Disclosure>
      <p className="dc-help">
        Member total + employer total = combined total:{" "}
        {money(year.memberCost, true)} + {money(year.employerCost, true)} ={" "}
        {money(year.combinedCost, true)}. A deductible is already included in
        patient bills; it is not added again. Insurer payments explain care
        funding and are not added again to insured premiums.
      </p>
      {year.notes.length > 0 && (
        <ul className="dc-help">
          {year.notes.map((note, index) => (
            <li key={index}>{note}</li>
          ))}
        </ul>
      )}
      <Disclosure title="Sources and assumption IDs">
        <p className="dc-help">
          Assumption IDs: {year.assumptionIds.join(", ") || "None listed"}.
        </p>
        {SOURCE_REGISTER.filter((source) => sourceIds.has(source.id)).map(
          (source) => (
            <p key={source.id}>
              <strong>{source.title}</strong> · {source.publisher} ·{" "}
              {statusLabel(source.status)} · checked {source.checkedDate}.{" "}
              {source.scope}{" "}
              {source.url?.startsWith("https://") && (
                <a
                  className="dc-text-link"
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open source
                </a>
              )}
            </p>
          ),
        )}
        {sourceIds.size === 0 && (
          <p>
            Consult the complete source register below the comparison. This is
            not a live quote.
          </p>
        )}
      </Disclosure>
    </section>
  );
}

export function MathDialog({
  rowId,
  selectedId,
  scenario,
  base,
  whatIf,
  sideBySide = false,
  label = "View the math",
}: {
  rowId: string;
  selectedId?: string;
  scenario: ScenarioInputs;
  base: ComparisonResult;
  whatIf: ComparisonResult | null;
  sideBySide?: boolean;
  label?: string;
}) {
  const [yearIndex, setYearIndex] = useState(0);
  const [caseType, setCaseType] = useState("base");
  const [showBoth, setShowBoth] = useState(sideBySide);
  const result = caseType === "aiWhatIf" && whatIf ? whatIf : base;
  const row = result.rows.find((item) => item.id === rowId) || result.rows[0];
  const otherId =
    selectedId && selectedId !== row.id
      ? selectedId
      : result.baselineId !== row.id
        ? result.baselineId
        : result.recommendation.optionId;
  const other = result.rows.find((item) => item.id === otherId);
  const year = row.years[yearIndex];
  const otherYear = other?.years[yearIndex];
  const baseline = result.rows.find((item) => item.id === result.baselineId)
    ?.years[yearIndex];
  const comparable = !!(baseline?.priced && year?.priced && year.availability === "eligible");
  const bridge = comparable && baseline && year ? buildSavingsBridge(baseline, year) : null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="dc-button dc-quiet dc-button-small"
          data-testid={`calculator-math-${rowId}`}
        >
          {label}
        </button>
      </DialogTrigger>
      <DialogContent className="dc-math-dialog">
        <div className="dc-root">
          <DialogHeader>
            <DialogTitle>Exact comparison math</DialogTitle>
            <DialogDescription>
              Authoritative calculated results in USD. Escape closes this dialog
              and returns focus to the math button.
            </DialogDescription>
          </DialogHeader>
          <div className="dc-grid dc-grid-2">
            <SelectField
              label="Planning year"
              value={String(yearIndex)}
              onChange={(value) => setYearIndex(Number(value))}
            >
              {[0, 1, 2, 3, 4].map((index) => (
                <option value={index} key={index}>
                  Year {index + 1}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Calculation case"
              value={caseType === "aiWhatIf" && !whatIf ? "base" : caseType}
              onChange={setCaseType}
            >
              <option value="base">Base · 0% AI care savings</option>
              {whatIf && (
                <option value="aiWhatIf">
                  AI what-if · hypothetical {scenario.aiWhatIf.reductionPercent}
                  %
                </option>
              )}
            </SelectField>
          </div>
          <label className="dc-check">
            <input
              type="checkbox"
              checked={showBoth}
              onChange={(event) => setShowBoth(event.target.checked)}
            />
            <span>
              Show side-by-side with {other?.name || "starting point"}
            </span>
          </label>
          <div className={showBoth && other ? "dc-math-columns" : ""}>
            <YearMath row={row} year={year} scenario={scenario} />
            {showBoth && other && otherYear && (
              <YearMath row={other} year={otherYear} scenario={scenario} />
            )}
          </div>
          <section className="dc-card">
            <h3>Difference from starting point</h3>
            <p>
              Member:{" "}
              {changeText(comparable ? delta(baseline?.memberCost, year.memberCost) : null, true)} ·
              Employer:{" "}
              {changeText(
                comparable ? delta(baseline?.employerCost, year.employerCost) : null,
                true,
              )}{" "}
              · Combined:{" "}
              {changeText(
                comparable ? delta(baseline?.combinedCost, year.combinedCost) : null,
                true,
              )}
              .
            </p>
            {bridge ? (
              <TableRegion label="Exact savings source math">
                <table>
                  <caption>
                    Before minus after; employer help is a transfer, separate
                    from combined savings.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Term</th>
                      <th scope="col">Before</th>
                      <th scope="col">After</th>
                      <th scope="col">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        ["financing", "Plan costs after insurance payments"],
                        ["care", "Same dental work"],
                        ["membership", "DentaSmart membership"],
                        ["employerHelp", "Employer help (member bridge only)"],
                      ] as const
                    ).map(([key, name]) => (
                      <tr key={key}>
                        <th scope="row">{name}</th>
                        <td>{money(bridge[key].before, true)}</td>
                        <td>{money(bridge[key].after, true)}</td>
                        <td>{money(bridge[key].change, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableRegion>
            ) : (
              <p>
                A savings bridge requires a priced, eligible comparison.
                Unmatched illustrations are not available offers, and unknown
                amounts have not been replaced with zero.
              </p>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
