import {
  CARE_OPTIONS,
  INSURANCE_PLANS,
  PRODUCT,
  US_STATES,
} from "@shared/dentalCalculator/data";
import { normalizeCareMix } from "@shared/dentalCalculator";
import type {
  Audience,
  CareLevel,
  ComparisonResult,
  ScenarioInputs,
  WorkforceInput,
} from "@shared/dentalCalculator/types";
import {
  AIValue,
  Check,
  Disclosure,
  Info,
  NumberField,
  SelectField,
  count,
  money,
  type Update,
} from "./common";
import { MemberCare } from "./CareEditor";
import { InsuranceSettings, PolicyEditor } from "./PolicyEditor";

const presets: Record<string, Record<CareLevel, number>> = {
  "Less care": { none: 45, routine: 35, light: 12, moderate: 7, extensive: 1 },
  "Balanced example": {
    none: 30,
    routine: 45,
    light: 15,
    moderate: 9,
    extensive: 1,
  },
  "More care": { none: 15, routine: 40, light: 22, moderate: 20, extensive: 3 },
};

function Workforce({
  scenario,
  update,
}: {
  scenario: ScenarioInputs;
  update: Update;
}) {
  const workforce = scenario.workforce;
  const set = <K extends keyof WorkforceInput>(
    key: K,
    value: WorkforceInput[K],
  ) =>
    update((previous) => ({
      ...previous,
      workforce: { ...previous.workforce, [key]: value },
    }));
  const mix = normalizeCareMix(workforce.careMix);
  const enrolled = (workforce.employees * workforce.enrollmentPercent) / 100;
  const familyCount = (enrolled * workforce.familyPercent) / 100;
  const lives = enrolled - familyCount + familyCount * workforce.familySize;
  return (
    <>
      <section className="dc-card">
        <h3>Employees, families and funding</h3>
        <p>
          Counts are memberships unless labeled people. The model uses weighted
          representative households, not employee records.
        </p>
        <div className="dc-grid dc-grid-2">
          <NumberField
            label="Eligible employees"
            value={workforce.employees}
            max={1000000}
            step={1}
            onChange={(value) => set("employees", value!)}
          />
          <NumberField
            label="Enrollment (%)"
            value={workforce.enrollmentPercent}
            max={100}
            step={1}
            onChange={(value) => set("enrollmentPercent", value!)}
          />
          <NumberField
            label="Family memberships (%)"
            value={workforce.familyPercent}
            max={100}
            step={1}
            onChange={(value) => set("familyPercent", value!)}
          />
          <NumberField
            label="People per family membership"
            value={workforce.familySize}
            min={2}
            max={20}
            step={1}
            onChange={(value) => {
              const size = value!;
              update((previous) => ({
                ...previous,
                workforce: {
                  ...previous.workforce,
                  familySize: size,
                  familyAges:
                    Number.isInteger(size) && size >= 2 && size <= 20
                      ? Array.from(
                          { length: size },
                          (_, i) =>
                            previous.workforce.familyAges[i] ??
                            (i < 2 ? 40 : 12),
                        )
                      : previous.workforce.familyAges,
                },
              }));
            }}
          />
        </div>
        <p className="dc-count-strip">
          {count(enrolled)} enrolled memberships · {count(familyCount)} family
          memberships · {count(lives)} covered people
        </p>
        <p className="dc-help">
          Fractional counts are expected planning weights, not partial
          enrollments. An average does not mean every family saves. Families
          over four need a verified full-family Benefits quote.
        </p>
        <Disclosure title="Family ages and rollout eligibility">
          <div className="dc-grid dc-grid-2">
            {workforce.familyAges.map((age, index) => (
              <NumberField
                key={index}
                label={`Family person ${index + 1} age`}
                value={age}
                max={120}
                step={1}
                onChange={(value) =>
                  set(
                    "familyAges",
                    workforce.familyAges.map((old, i) =>
                      i === index ? value! : old,
                    ),
                  )
                }
              />
            ))}
          </div>
          <Check
            label="I have confirmed rollout eligibility for everyone modeled"
            checked={workforce.eligibilityConfirmed}
            onChange={(value) => set("eligibilityConfirmed", value)}
            help="The selected state alone does not verify eligibility across a multi-state workforce. Benefits network membership excludes Utah, Vermont and Washington."
          />
        </Disclosure>
        <div className="dc-grid dc-grid-2">
          {scenario.funding === "insured" && (
            <>
              <NumberField
                label="Employer pays individual insurance premium (%)"
                value={workforce.insuranceContributionIndividualPercent}
                max={100}
                step={1}
                onChange={(value) =>
                  set("insuranceContributionIndividualPercent", value!)
                }
              />
              <NumberField
                label="Employer pays family insurance premium (%)"
                value={workforce.insuranceContributionFamilyPercent}
                max={100}
                step={1}
                onChange={(value) =>
                  set("insuranceContributionFamilyPercent", value!)
                }
              />
            </>
          )}
          <NumberField
            label="Employer pays DentaSmart membership (%)"
            value={workforce.membershipContributionPercent}
            max={100}
            step={1}
            onChange={(value) => set("membershipContributionPercent", value!)}
          />
        </div>
        <Info title="What does an employer contribution change?">
          Premium help pays part of the insurance bill; membership sponsorship
          pays part of the DentaSmart fee. These are separate settings.
          Transfers change who pays, not the combined bill.
        </Info>
        {scenario.funding === "selfInsured" && (
          <div className="dc-grid dc-grid-2">
            <NumberField
              label="ASO / claims administration ($ per covered person per month)"
              value={workforce.asoMonthlyPerLife}
              onChange={(value) => set("asoMonthlyPerLife", value!)}
              help="Administration is charged per covered life, including dependents, not per membership."
            />
            <NumberField
              label="Employee plan contribution ($ per membership per month)"
              value={workforce.employeeMonthlyContribution}
              onChange={(value) => set("employeeMonthlyContribution", value!)}
              help="The simplified model caps collected contributions at modeled claims plus ASO per membership. It does not forecast payroll reserves or surpluses."
            />
          </div>
        )}
        {scenario.funding === "insured" && (
          <Disclosure title="Advisor setting: actual dollar premium help">
            <SelectField
              label="Employer premium support mode"
              value={workforce.insuranceSupportMode}
              onChange={(value) =>
                set("insuranceSupportMode", value as "percent" | "dollars")
              }
            >
              <option value="percent">Percentage of full premium</option>
              <option value="dollars">Actual dollars per month</option>
            </SelectField>
            {workforce.insuranceSupportMode === "dollars" && (
              <div className="dc-grid dc-grid-2">
                <NumberField
                  label="Individual employer help ($/month)"
                  value={workforce.insuranceIndividualMonthlyHelp}
                  onChange={(value) =>
                    set("insuranceIndividualMonthlyHelp", value!)
                  }
                />
                <NumberField
                  label="Family employer help ($/month)"
                  value={workforce.insuranceFamilyMonthlyHelp}
                  onChange={(value) =>
                    set("insuranceFamilyMonthlyHelp", value!)
                  }
                />
              </div>
            )}
          </Disclosure>
        )}
      </section>
      <section className="dc-card">
        <h3>Care across the group</h3>
        <p>
          Choose an illustrative mix across all covered people. These are not
          national utilization statistics or a claims forecast.
        </p>
        <div className="dc-actions">
          {Object.entries(presets).map(([name, value]) => (
            <button
              key={name}
              className="dc-button dc-secondary"
              type="button"
              onClick={() => set("careMix", { ...value })}
            >
              {name}
            </button>
          ))}
        </div>
        <ul className="dc-mix-summary">
          {CARE_OPTIONS.map((option) => (
            <li key={option.id}>
              <span>{option.label}</span>
              <strong>{count(mix[option.id])}%</strong>
            </li>
          ))}
        </ul>
        <Disclosure title="Edit and normalize the care mix">
          <div className="dc-grid dc-grid-2">
            {CARE_OPTIONS.map((option) => (
              <NumberField
                key={option.id}
                label={`${option.label} (relative %)`}
                value={workforce.careMix[option.id]}
                max={100}
                step={1}
                onChange={(value) =>
                  set("careMix", { ...workforce.careMix, [option.id]: value! })
                }
              />
            ))}
          </div>
          <p className="dc-help">
            The engine normalizes the entered weights to 100%. All zero uses
            checkups. The same deterministic cohorts and family ages are used
            for each plan. The aggregate mix stays fixed over five years; it
            does not predict repeated treatment for an individual.
          </p>
        </Disclosure>
      </section>
      <section className="dc-card">
        <h3>Optional employer dental care budget</h3>
        <p>
          This separate comparison combines Benefits membership with employer
          help toward dentist bills. It is a funding idea, not an insurance or
          tax promise.
        </p>
        <SelectField
          label="Care allowance basis"
          value={workforce.allowanceMode}
          onChange={(value) =>
            set("allowanceMode", value as "equalBudget" | "custom")
          }
        >
          <option value="equalBudget" disabled={scenario.funding === "none"}>
            Use current employer tier budget after full membership
          </option>
          <option value="custom">
            Custom annual allowance per enrolled membership
          </option>
        </SelectField>
        {workforce.allowanceMode === "custom" && (
          <NumberField
            label="Annual care allowance per membership ($)"
            value={workforce.customAllowance}
            onChange={(value) => set("customAllowance", value!)}
          />
        )}
        <Disclosure title="Care budget growth and payment timing">
          <NumberField
            label="Annual care allowance growth (%)"
            value={workforce.allowanceGrowthPercent}
            max={100}
            step={1}
            onChange={(value) => set("allowanceGrowthPercent", value!)}
          />
          <p className="dc-help">
            A family shares one allowance. Only used care help counts as
            spending; unused budget is shown separately. Members may pay first
            and receive employer help later. This calculator does not operate a
            reimbursement service.
          </p>
        </Disclosure>
      </section>
    </>
  );
}

export function Answers({
  scenario,
  update,
  switchAudience,
  onCompare,
  errors,
  base,
}: {
  scenario: ScenarioInputs;
  update: Update;
  switchAudience: (audience: Audience) => void;
  onCompare: () => void;
  errors: string[];
  base: ComparisonResult | null;
}) {
  const household = scenario.audience === "household";
  const hasInsurance = household
    ? scenario.household.coverage !== "none"
    : scenario.funding !== "none";
  const setHousehold = (change: Partial<ScenarioInputs["household"]>) =>
    update((previous) => ({
      ...previous,
      household: { ...previous.household, ...change },
    }));
  const currentYear = base?.rows.find((row) => row.id === base.baselineId)
    ?.years[0];
  return (
    <div className="dc-stack">
      <p className="dc-intro">
        Compare the same people and dental work, see who pays, and check the
        assumptions. No names, medical records or uploads are needed. This
        calculator does not enroll anyone.
      </p>
      <div className="dc-top-cards">
        <section className="dc-card">
          <h3>Who are we helping?</h3>
          <div className="dc-choice-grid" role="group" aria-label="Audience">
            <button
              className={`dc-choice ${household ? "is-selected" : ""}`}
              type="button"
              aria-pressed={household}
              onClick={() => switchAudience("household")}
            >
              <strong>Individual / family</strong>
              <span>Your care and household budget</span>
            </button>
            <button
              className={`dc-choice ${!household ? "is-selected" : ""}`}
              type="button"
              aria-pressed={!household}
              onClick={() => switchAudience("employer")}
            >
              <strong>Employer</strong>
              <span>Employee and company costs</span>
            </button>
          </div>
          <div className="dc-grid dc-grid-2">
            <SelectField
              label="Country"
              value={scenario.country}
              onChange={(value) =>
                update((previous) => ({
                  ...previous,
                  country: value as "US" | "other",
                }))
              }
            >
              <option value="US">United States</option>
              <option value="other">Outside the United States</option>
            </SelectField>
            {scenario.country === "US" && (
              <SelectField
                label="State"
                value={scenario.state}
                onChange={(value) =>
                  update((previous) => ({ ...previous, state: value }))
                }
              >
                {US_STATES.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
          {household && (
            <SelectField
              label="Who is included?"
              value={scenario.household.family ? "family" : "individual"}
              onChange={(value) =>
                setHousehold({
                  family: value === "family",
                  members:
                    value === "family"
                      ? scenario.household.members.length > 1
                        ? scenario.household.members
                        : [
                            ...scenario.household.members,
                            {
                              id: "member-2",
                              age: 38,
                              care: "routine",
                              futureCare: [
                                "routine",
                                "routine",
                                "routine",
                                "routine",
                              ],
                            },
                          ]
                      : [scenario.household.members[0]],
                })
              }
            >
              <option value="individual">Just me</option>
              <option value="family">My family</option>
            </SelectField>
          )}
          <p className="dc-help">
            The app is available internationally in USD. U.S. care estimates do
            not establish local prices elsewhere. Benefits network membership is
            U.S. only, excluding UT, VT and WA.
          </p>
        </section>
        <section className="dc-card">
          <h3>What do you have today?</h3>
          {household ? (
            <>
              <SelectField
                label="Current dental situation"
                value={scenario.household.coverage}
                onChange={(value) =>
                  setHousehold({
                    coverage: value as ScenarioInputs["household"]["coverage"],
                  })
                }
              >
                <option value="none">No dental plan</option>
                <option value="workplace">Coverage through an employer</option>
                <option value="selfBought">A plan I buy myself</option>
              </SelectField>
              {scenario.household.coverage === "workplace" && (
                <>
                  <NumberField
                    label="Employer pays toward my premium (%)"
                    value={scenario.household.employerPremiumPercent}
                    max={100}
                    step={1}
                    onChange={(value) =>
                      setHousehold({ employerPremiumPercent: value! })
                    }
                    help="80% means your employer pays 80% and you pay 20% of the premium. Dentist bills are separate. Default 0 if unknown."
                  />
                  <p className="dc-help">
                    Current monthly employer help:{" "}
                    {currentYear?.employerPremiumSupport == null
                      ? "Not priced until current premium is established"
                      : money(currentYear.employerPremiumSupport / 12, true)}
                    . This support does not automatically transfer to a
                    replacement plan.{" "}
                    {currentYear?.fullInsurancePremium != null && (
                      <>
                        Full premium:{" "}
                        {money(currentYear.fullInsurancePremium / 12, true)} per
                        month; your premium share:{" "}
                        {money(
                          (currentYear.fullInsurancePremium -
                            (currentYear.employerPremiumSupport ?? 0)) /
                            12,
                          true,
                        )}{" "}
                        per month. Family premiums may be labeled estimates.
                      </>
                    )}
                  </p>
                  <Disclosure title="Separate employer help for DentaSmart membership">
                    <NumberField
                      label="Employer pays DentaSmart membership (%)"
                      value={scenario.household.employerMembershipPercent}
                      max={100}
                      step={1}
                      onChange={(value) =>
                        setHousehold({ employerMembershipPercent: value! })
                      }
                    />
                  </Disclosure>
                </>
              )}
            </>
          ) : (
            <>
              <SelectField
                label="Current company dental funding"
                value={scenario.funding}
                onChange={(value) =>
                  update((previous) => ({
                    ...previous,
                    funding: value as ScenarioInputs["funding"],
                    workforce: {
                      ...previous.workforce,
                      allowanceMode:
                        value === "none"
                          ? "custom"
                          : previous.workforce.allowanceMode,
                    },
                  }))
                }
              >
                <option value="none">No dental benefit</option>
                <option value="insured">We buy insurance</option>
                <option value="selfInsured">
                  We pay claims (self-insured)
                </option>
              </SelectField>
              <p className="dc-help">
                {scenario.funding === "none"
                  ? "Current company dental spending starts at zero. A new sponsored membership is new employer spending."
                  : scenario.funding === "selfInsured"
                    ? "Model plan-paid claims plus administration, less employee contributions. Keep your current benefit and add the app as one option."
                    : "Compare full insurance premiums, employee dentist bills and employer funding separately."}
              </p>
            </>
          )}
          {hasInsurance && (
            <SelectField
              label="Loaded current plan example"
              value={scenario.currentPlanId}
              onChange={(value) =>
                update((previous) => ({ ...previous, currentPlanId: value }))
              }
            >
              {INSURANCE_PLANS.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </SelectField>
          )}
          <p className="dc-note">
            DentaSmart Benefits Plan is a discount membership, not dental
            insurance. Members pay dentists directly; membership does not pay
            claims.
          </p>
        </section>
      </div>
      <AIValue />
      {household ? (
        <section className="dc-card">
          <h3>What dental care are you budgeting for?</h3>
          <p>
            Choose one of five examples for each person. Fees and care needs may
            differ. No planned visits does not mean you should skip checkups.
          </p>
          {scenario.household.members.map((member, index) => (
            <MemberCare
              key={member.id}
              member={member}
              index={index}
              neededMonth={scenario.neededMonth}
              onChange={(next) =>
                setHousehold({
                  members: scenario.household.members.map((old, i) =>
                    i === index ? next : old,
                  ),
                })
              }
              onRemove={
                index > 0
                  ? () =>
                      setHousehold({
                        members: scenario.household.members.filter(
                          (_, i) => i !== index,
                        ),
                      })
                  : undefined
              }
            />
          ))}
          {scenario.household.family && (
            <button
              type="button"
              disabled={scenario.household.members.length >= 20}
              className="dc-button dc-secondary"
              onClick={() => {
                let id = 1;
                while (
                  scenario.household.members.some(
                    (member) => member.id === `member-${id}`,
                  )
                )
                  id++;
                setHousehold({
                  members: [
                    ...scenario.household.members,
                    {
                      id: `member-${id}`,
                      age: 12,
                      care: "routine",
                      futureCare: ["routine", "routine", "routine", "routine"],
                    },
                  ],
                });
              }}
            >
              Add family member
            </button>
          )}
        </section>
      ) : (
        <Workforce scenario={scenario} update={update} />
      )}
      <section className="dc-card">
        <h3>When is care planned?</h3>
        <NumberField
          label="Planned care month after enrollment"
          value={scenario.neededMonth}
          min={1}
          max={12}
          step={1}
          onChange={(value) =>
            update((previous) => ({ ...previous, neededMonth: value! }))
          }
          help="Default month 3. The same timing applies to every option unless a visible per-procedure month is entered. New-policy waiting periods can affect payments."
        />
      </section>
      {hasInsurance && (
        <InsuranceSettings scenario={scenario} update={update} />
      )}
      <section className="dc-card">
        <h3>Dentist access and membership billing</h3>
        <p>
          These questions are optional. “Not checked” uses an assumed
          participating-fee scenario; it does not verify a dentist or a local
          fee.
        </p>
        <div className="dc-grid dc-grid-2">
          <SelectField
            label="Benefits Plan dentist participation"
            value={scenario.benefitNetwork}
            onChange={(value) =>
              update((previous) => ({
                ...previous,
                benefitNetwork: value as ScenarioInputs["benefitNetwork"],
              }))
            }
          >
            <option value="unknown">Not checked</option>
            <option value="participating">Confirmed participating</option>
            <option value="nonparticipating">Not participating</option>
          </SelectField>
          {hasInsurance && (
            <SelectField
              label="Insurance dentist participation (separate network)"
              value={scenario.insuranceNetwork}
              onChange={(value) =>
                update((previous) => ({
                  ...previous,
                  insuranceNetwork: value as ScenarioInputs["insuranceNetwork"],
                }))
              }
            >
              <option value="unknown">Not checked</option>
              <option value="participating">Confirmed participating</option>
              <option value="nonparticipating">Not participating</option>
            </SelectField>
          )}
          <SelectField
            label="Benefits Plan billing"
            value={scenario.benefitBilling}
            onChange={(value) =>
              update((previous) => ({
                ...previous,
                benefitBilling: value as "annual" | "monthly",
              }))
            }
          >
            <option value="annual">
              Annual: individual {money(PRODUCT.benefitIndividualAnnual)} /
              family {money(PRODUCT.benefitFamilyAnnual)}
            </option>
            <option value="monthly">
              Monthly: individual {money(PRODUCT.benefitIndividualMonthly)} /
              family {money(PRODUCT.benefitFamilyMonthly)} · 12 months
            </option>
          </SelectField>
          <SelectField
            label="Illustrative participating-fee schedule"
            value={scenario.feeSchedule}
            onChange={(value) =>
              update((previous) => ({
                ...previous,
                feeSchedule: value as ScenarioInputs["feeSchedule"],
              }))
            }
          >
            <option value="national">
              National proposal example (default)
            </option>
            <option value="sample8">Provider sample 8</option>
            <option value="sample3">Provider sample 3</option>
          </SelectField>
        </div>
        <p className="dc-help">
          Samples are not statewide prices. The provider’s applicable schedule
          or written quote takes precedence. Annual membership and dentist bills
          are separate. Monthly totals assume 12 months of use, with no 12-month commitment.
        </p>
        <a className="dc-text-link" href="/us/find-a-dentist/">
          How to check a participating dentist
        </a>
      </section>
      <Disclosure title="Advisor assumptions, growth and full-family quote">
        <div className="dc-grid dc-grid-2">
          {(
            [
              ["premiumPercent", "Annual insurance premium / ASO growth (%)"],
              ["treatmentPercent", "Annual treatment fee growth (%)"],
              ["membershipPercent", "Annual DentaSmart membership growth (%)"],
              ["capPercent", "Annual insurer payment cap growth (%)"],
            ] as const
          ).map(([key, label]) => (
            <NumberField
              key={key}
              label={label}
              value={scenario.growth[key]}
              max={100}
              step={1}
              onChange={(value) =>
                update((previous) => ({
                  ...previous,
                  growth: { ...previous.growth, [key]: value! },
                }))
              }
            />
          ))}
          {hasInsurance && (
            <>
              <NumberField
                label="Current annual deductible already met per person ($)"
                value={scenario.deductibleAlreadyMet}
                onChange={(value) =>
                  update((previous) => ({
                    ...previous,
                    deductibleAlreadyMet: value!,
                  }))
                }
              />
              <NumberField
                label="Current lifetime deductible already met per person ($)"
                value={scenario.lifetimeDeductibleAlreadyMet}
                onChange={(value) =>
                  update((previous) => ({
                    ...previous,
                    lifetimeDeductibleAlreadyMet: value!,
                  }))
                }
              />
            </>
          )}
        </div>
        <p className="dc-help">
          Growth is a planning assumption, not a price lock. Each comparison
          covers a full 12-month year, not a prorated calendar year.
          Repeat-treatment and policy frequency rules are not exhaustive.
        </p>
        <Disclosure title="Verified Benefits quote for families larger than four">
          <Check
            label="Use a verified full-family annual quote"
            checked={!!scenario.benefitFullFamilyQuote}
            onChange={(value) =>
              update((previous) => ({
                ...previous,
                benefitFullFamilyQuote: value
                  ? { annual: 0, sourceUrl: "", sourceDate: "" }
                  : null,
              }))
            }
          />
          {scenario.benefitFullFamilyQuote && (
            <div className="dc-grid dc-grid-2">
              <NumberField
                label="Verified full-family annual membership ($)"
                value={scenario.benefitFullFamilyQuote.annual}
                onChange={(value) =>
                  update((previous) => ({
                    ...previous,
                    benefitFullFamilyQuote: {
                      ...previous.benefitFullFamilyQuote!,
                      annual: value!,
                    },
                  }))
                }
              />
              <label className="dc-field">
                Quote source URL (HTTPS)
                <input
                  type="url"
                  value={scenario.benefitFullFamilyQuote.sourceUrl}
                  onChange={(event) =>
                    update((previous) => ({
                      ...previous,
                      benefitFullFamilyQuote: {
                        ...previous.benefitFullFamilyQuote!,
                        sourceUrl: event.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="dc-field">
                Quote source date
                <input
                  type="date"
                  value={scenario.benefitFullFamilyQuote.sourceDate}
                  onChange={(event) =>
                    update((previous) => ({
                      ...previous,
                      benefitFullFamilyQuote: {
                        ...previous.benefitFullFamilyQuote!,
                        sourceDate: event.target.value,
                      },
                    }))
                  }
                />
              </label>
            </div>
          )}
          <p className="dc-help">
            There is no established fifth-member Benefits add-on. Do not use the
            separate app-only add-on as a Benefits quote.
          </p>
        </Disclosure>
        {!hasInsurance && (
          <Disclosure title="Edit optional insurance comparison examples">
            {INSURANCE_PLANS.map((plan) => (
              <Disclosure title={plan.name} key={plan.id}>
                <PolicyEditor scenario={scenario} update={update} plan={plan} />
              </Disclosure>
            ))}
          </Disclosure>
        )}
      </Disclosure>
      {errors.length > 0 && (
        <div className="dc-error" role="alert">
          <h3>Check your answers</h3>
          <ul>
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="dc-compare-action">
        <button
          type="button"
          className="dc-button dc-primary"
          data-testid="calculator-compare"
          onClick={onCompare}
        >
          See my comparison <span aria-hidden="true">→</span>
        </button>
        <p className="dc-help">
          Base case assumes no AI-driven reduction in care costs. No scenario
          inputs are sent to analytics.
        </p>
      </div>
    </div>
  );
}
