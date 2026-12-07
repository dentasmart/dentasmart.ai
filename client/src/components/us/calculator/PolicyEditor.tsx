import { useState } from "react";
import { INSURANCE_PLANS, PROCEDURES } from "@shared/dentalCalculator/data";
import type {
  InsurancePlan,
  PolicyOverrides,
  PolicyStage,
  ScenarioInputs,
} from "@shared/dentalCalculator/types";
import {
  Check,
  Disclosure,
  NumberField,
  SelectField,
  TableRegion,
  money,
  statusLabel,
  type Update,
} from "./common";

type NumericPolicyKey =
  | "monthly"
  | "familyMonthly"
  | "deductible"
  | "familyDeductible"
  | "cap"
  | "waitBasic"
  | "waitMajor";
type ShareKey =
  | "preventive"
  | "basic"
  | "major"
  | "outPreventive"
  | "outBasic"
  | "outMajor"
  | "allowed";
const shares: [ShareKey, string][] = [
  ["preventive", "Preventive insurer share (%)"],
  ["basic", "Basic insurer share (%)"],
  ["major", "Major insurer share (%)"],
  ["outPreventive", "Out-of-network preventive share (%)"],
  ["outBasic", "Out-of-network basic share (%)"],
  ["outMajor", "Out-of-network major share (%)"],
  ["allowed", "Assumed PPO allowed fee (% of normal fee)"],
];

export function PolicyEditor({
  scenario,
  update,
  plan,
  current = false,
}: {
  scenario: ScenarioInputs;
  update: Update;
  plan: InsurancePlan;
  current?: boolean;
}) {
  const override = scenario.policyOverrides[plan.id] || {};
  const statePlan = { ...plan, ...plan.byState?.[scenario.state] };
  const stages = override.stages ?? statePlan.stages;
  const activeStage =
    stages?.[
      Math.min(
        (current ? scenario.currentPolicyYear : 1) - 1,
        stages.length - 1,
      )
    ];
  const policy = {
    ...statePlan,
    ...activeStage,
    ...override,
    waitBasic:
      override.waitBasic ??
      (!current && scenario.audience === "employer" ? 0 : statePlan.waitBasic),
    waitMajor:
      override.waitMajor ??
      (!current && scenario.audience === "employer" ? 0 : statePlan.waitMajor),
  };
  const [code, setCode] = useState(PROCEDURES[0]?.id || "D0120");
  const set = <K extends keyof PolicyOverrides>(
    key: K,
    value: PolicyOverrides[K],
  ) =>
    update((previous) => ({
      ...previous,
      policyOverrides: {
        ...previous.policyOverrides,
        [plan.id]: { ...previous.policyOverrides[plan.id], [key]: value },
      },
    }));
  const amount = (
    key: NumericPolicyKey,
    label: string,
    nullable = false,
    step = 0.01,
    max = 100000000,
  ) => (
    <NumberField
      key={key}
      label={label}
      value={policy[key] ?? null}
      nullable={nullable}
      step={step}
      max={max}
      onChange={(value) => set(key, value as never)}
    />
  );
  const initialStages = (): PolicyStage[] =>
    (statePlan.stages?.length
      ? statePlan.stages.slice(0, 5)
      : [{
          cap: statePlan.cap,
          basic: statePlan.basic,
          major: statePlan.major,
          ...(statePlan.outBasic === undefined ? {} : { outBasic: statePlan.outBasic }),
          ...(statePlan.outMajor === undefined ? {} : { outMajor: statePlan.outMajor }),
        }]
    ).map((stage) => ({ ...stage }));
  const setStage = (index: number, key: keyof PolicyStage, value: number | null) =>
    set("stages", override.stages!.map((stage, i) => {
      if (i !== index) return stage;
      const next = { ...stage };
      if (value === null && (key === "outBasic" || key === "outMajor")) delete next[key];
      else next[key] = value ?? Number.NaN;
      return next;
    }));
  return (
    <div className="dc-policy">
      <p className="dc-note">
        {current
          ? "Current policy"
          : scenario.audience === "employer"
            ? "New/group comparison settings"
            : "New individual alternative"}
        : {plan.name}. {statusLabel(plan.seedStatus)} checked{" "}
        {plan.verificationDate || plan.seedVerifiedDate}.{" "}
        {plan.referenceState ? `Reference state: ${plan.referenceState}. ` : ""}
        These examples are not live quotes or confirmed local/group offers.
      </p>
      <p className="dc-help">
        {plan.priceBasis} {plan.note}
      </p>
      <div className="dc-grid dc-grid-2">
        {amount("monthly", "Individual premium ($/month)", true)}
        {amount("familyMonthly", "Actual full-family premium ($/month)", true)}
        <Check
          label="Allow estimated family premium when actual price is blank"
          checked={policy.familyEstimate}
          onChange={(value) => set("familyEstimate", value)}
          help="Budget rule: one adult unit per member 19+, half a unit below 19; primary member always one adult. This is not a carrier quote."
        />
        {amount("deductible", "Deductible per person ($)")}
        {amount("familyDeductible", "Shared family deductible ($)", true)}
        <Check
          label="No shared family deductible cap"
          checked={!!policy.noFamilyDeductibleCap}
          onChange={(value) => set("noFamilyDeductibleCap", value)}
        />
        {amount("cap", "Annual insurer payment limit per person ($)")}
        <Check
          label="No annual insurer payment cap"
          checked={!!policy.noAnnualCap}
          onChange={(value) => set("noAnnualCap", value)}
          help="This does not remove coverage exclusions or make dentist bills unlimited benefits."
        />
        {shares.map(([key, label]) => (
          <NumberField
            key={key}
            label={label}
            value={
              (policy[key] ??
                (key === "outPreventive"
                  ? policy.preventive
                  : key === "outBasic"
                    ? policy.basic
                    : key === "outMajor"
                      ? policy.major
                      : 0)) * 100
            }
            max={100}
            step={1}
            onChange={(value) => set(key, (value ?? 0) / 100)}
          />
        ))}
        {amount(
          "waitBasic",
          "Basic-care waiting period (months)",
          false,
          1,
          120,
        )}
        {amount(
          "waitMajor",
          "Major-care waiting period (months)",
          false,
          1,
          120,
        )}
      </div>
      <p className="dc-help">
        An insurer share of 80% means the insurer pays 80% of eligible allowed
        fees after applicable rules. A payment limit caps insurer payments, not
        what a patient can owe. Current waits and current policy year are set
        separately; new alternatives begin in policy year 1. Setting an explicit
        share or cap here overrides the corresponding loaded stage value in
        every year, including custom stages. Employer comparisons use group-wait assumptions unless an
        exact-policy override is entered.
      </p>
      <div className="dc-grid dc-grid-2">
        <Check
          label="Preventive payments count toward annual limit"
          checked={policy.preventiveCounts}
          onChange={(value) => set("preventiveCounts", value)}
        />
        <Check
          label="Deductible applies to preventive care"
          checked={!!policy.preventiveDeductible}
          onChange={(value) => set("preventiveDeductible", value)}
        />
        <Check
          label="Lifetime rather than annual deductible"
          checked={!!policy.lifetimeDeductible}
          onChange={(value) => set("lifetimeDeductible", value)}
        />
        <SelectField
          label="Implant coverage evidence"
          value={policy.implantCoverageStatus}
          onChange={(value) =>
            set(
              "implantCoverageStatus",
              value as InsurancePlan["implantCoverageStatus"],
            )
          }
        >
          <option value="unverified">Unverified</option>
          <option value="verifiedIncluded">Verified included</option>
          <option value="verifiedExcluded">Verified excluded</option>
          <option value="verifiedExcludedInHistoricalDesign">
            Excluded in historical design
          </option>
        </SelectField>
        <SelectField
          label="Fee rule for excluded work"
          value={policy.excludedFeeRule || "normal"}
          onChange={(value) =>
            set("excludedFeeRule", value as "normal" | "allowed")
          }
        >
          <option value="normal">Normal billed fee</option>
          <option value="allowed">Allowed fee (confirm contract)</option>
        </SelectField>
      </div>
      <Disclosure title="Staged benefits by policy year (optional)">
        {statePlan.stages && (
          <TableRegion label="Staged policy benefits">
            <table>
              <caption>
                Loaded policy stages. Current policy year changes which stage
                applies; new alternatives start at year 1.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Policy year</th>
                  <th scope="col">Insurer limit</th>
                  <th scope="col">Basic share</th>
                  <th scope="col">Major share</th>
                  <th scope="col">Out-of-network basic</th>
                  <th scope="col">Out-of-network major</th>
                </tr>
              </thead>
              <tbody>
                {statePlan.stages.map((stage, index) => (
                  <tr key={index}>
                    <th scope="row">
                      {index + 1}
                      {index === statePlan.stages!.length - 1 ? "+" : ""}
                    </th>
                    <td>{money(stage.cap, true)}</td>
                    <td>{stage.basic * 100}%</td>
                    <td>{stage.major * 100}%</td>
                    <td>{stage.outBasic === undefined ? "Policy default" : `${stage.outBasic * 100}%`}</td>
                    <td>{stage.outMajor === undefined ? "Policy default" : `${stage.outMajor * 100}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
        )}
        <p className="dc-help">
          {statePlan.stages ? "The table keeps the loaded policy stages for reference. " : "This example has no loaded stages. "}
          Active first comparison year: policy year {current ? scenario.currentPolicyYear : 1}.
          Enter 1–5 custom stages only from matching policy terms; the final stage repeats in later years.
          Explicit cap or share overrides above apply across all years and take precedence over stages.
          A blank stage out-of-network share uses the policy default, or the stage’s in-network share if none is loaded.
        </p>
        {override.stages ? (
          <>
            {override.stages.map((stage, index) => (
              <fieldset className="dc-procedure" key={index}>
                <legend>Custom policy year {index + 1}{index === override.stages!.length - 1 ? "+" : ""}</legend>
                <div className="dc-grid dc-grid-2">
                  <NumberField
                    label={`Stage ${index + 1} insurer payment cap ($)`}
                    value={stage.cap}
                    max={10000000}
                    onChange={(value) => setStage(index, "cap", value)}
                  />
                  {(["basic", "major", "outBasic", "outMajor"] as const).map((key) => (
                    <NumberField
                      key={key}
                      label={`Stage ${index + 1} ${key === "outBasic" ? "out-of-network basic" : key === "outMajor" ? "out-of-network major" : key} insurer share (%)`}
                      value={stage[key] === undefined ? null : stage[key]! * 100}
                      nullable={key === "outBasic" || key === "outMajor"}
                      max={100}
                      step={1}
                      onChange={(value) => setStage(index, key, value === null ? null : value / 100)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="dc-button dc-quiet dc-button-small"
                  disabled={override.stages!.length <= 1}
                  onClick={() => set("stages", override.stages!.filter((_, i) => i !== index))}
                >
                  Remove stage {index + 1}
                </button>
              </fieldset>
            ))}
            <div className="dc-actions">
              <button
                type="button"
                className="dc-button dc-secondary dc-button-small"
                disabled={override.stages.length >= 5}
                onClick={() => set("stages", [...override.stages!, { ...override.stages![override.stages!.length - 1] }])}
              >
                Add policy-year stage
              </button>
              <button
                type="button"
                className="dc-button dc-quiet dc-button-small"
                onClick={() => update((previous) => {
                  const next = { ...previous.policyOverrides[plan.id] };
                  delete next.stages;
                  return { ...previous, policyOverrides: { ...previous.policyOverrides, [plan.id]: next } };
                })}
              >
                Reset stages to loaded policy
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="dc-button dc-secondary dc-button-small"
            onClick={() => set("stages", initialStages())}
          >
            Customize policy-year stages
          </button>
        )}
        {["cap", "basic", "major", "outBasic", "outMajor"].some((key) => Object.hasOwn(override, key)) && (
          <p className="dc-help">
            Explicit cap/basic/major overrides are active across all years.{" "}
            <button
              type="button"
              className="dc-button dc-quiet dc-button-small"
              onClick={() => update((previous) => {
                const next = { ...previous.policyOverrides[plan.id] };
                for (const key of ["cap", "basic", "major", "outBasic", "outMajor"] as const) delete next[key];
                return { ...previous, policyOverrides: { ...previous.policyOverrides, [plan.id]: next } };
              })}
            >
              Clear those scalar overrides and use stage values
            </button>
          </p>
        )}
      </Disclosure>
      <Disclosure title="Exact allowed fees and procedure coverage rules">
        <p className="dc-help">
          Overrides below belong only to {plan.name}. Blank allowed fee uses
          this plan’s percentage assumption. Frequency and lifetime quantities
          are explicit scenario limits, not a full reading of a policy.
        </p>
        <SelectField label="Procedure to edit" value={code} onChange={setCode}>
          {PROCEDURES.map((procedure) => (
            <option key={procedure.id} value={procedure.id}>
              {procedure.id} · {procedure.name}
            </option>
          ))}
        </SelectField>
        <div className="dc-grid dc-grid-2">
          <NumberField
            label={`Exact allowed unit fee for ${code} ($)`}
            nullable
            value={scenario.allowedFeeOverrides[plan.id]?.[code] ?? null}
            onChange={(value) =>
              update((previous) => {
                const fees = { ...previous.allowedFeeOverrides[plan.id] };
                if (value == null) delete fees[code];
                else fees[code] = value;
                return {
                  ...previous,
                  allowedFeeOverrides: {
                    ...previous.allowedFeeOverrides,
                    [plan.id]: fees,
                  },
                };
              })
            }
          />
          <SelectField
            label="Procedure coverage category"
            value={
              policy.categories?.[code] ||
              PROCEDURES.find((procedure) => procedure.id === code)?.category ||
              "basic"
            }
            onChange={(value) =>
              set("categories", {
                ...policy.categories,
                [code]: value as "preventive" | "basic" | "major",
              })
            }
          >
            <option value="preventive">Preventive</option>
            <option value="basic">Basic</option>
            <option value="major">Major</option>
          </SelectField>
          <NumberField
            label="Annual frequency limit (blank = unspecified)"
            nullable
            step={1}
            max={100}
            value={policy.frequencyLimits?.[code] ?? null}
            onChange={(value) => {
              const limits = { ...policy.frequencyLimits };
              if (value == null) delete limits[code];
              else limits[code] = value;
              set("frequencyLimits", limits);
            }}
          />
          <NumberField
            label="Lifetime quantity limit (blank = unspecified)"
            nullable
            step={1}
            max={1000}
            value={policy.lifetimeLimits?.[code] ?? null}
            onChange={(value) => {
              const limits = { ...policy.lifetimeLimits };
              if (value == null) delete limits[code];
              else limits[code] = value;
              set("lifetimeLimits", limits);
            }}
          />
        </div>
        <p className="dc-help">
          Other exclusions:{" "}
          {plan.excludedCodes?.join(", ") ||
            "No additional code exclusions loaded; this does not prove coverage."}
        </p>
      </Disclosure>
      <Disclosure title="Actual policy source and verification">
        <div className="dc-grid dc-grid-2">
          <label className="dc-field">
            Policy name
            <input
              value={override.name ?? ""}
              maxLength={200}
              onChange={(event) => set("name", event.target.value)}
              placeholder={plan.name}
            />
          </label>
          <label className="dc-field">
            Source URL (HTTPS)
            <input
              type="url"
              value={override.sourceUrl ?? ""}
              onChange={(event) => {
                if (event.target.value) set("sourceUrl", event.target.value);
                else
                  update((previous) => {
                    const next = { ...previous.policyOverrides[plan.id] };
                    delete next.sourceUrl;
                    return {
                      ...previous,
                      policyOverrides: {
                        ...previous.policyOverrides,
                        [plan.id]: next,
                      },
                    };
                  });
              }}
              placeholder="https://"
            />
          </label>
          <label className="dc-field">
            Source date
            <input
              type="date"
              value={override.sourceDate ?? ""}
              onChange={(event) => {
                if (event.target.value) set("sourceDate", event.target.value);
                else
                  update((previous) => {
                    const next = { ...previous.policyOverrides[plan.id] };
                    delete next.sourceDate;
                    return {
                      ...previous,
                      policyOverrides: {
                        ...previous.policyOverrides,
                        [plan.id]: next,
                      },
                    };
                  });
              }}
            />
          </label>
          <Check
            label="I have verified these terms against my actual policy or matching quote"
            checked={!!override.verified}
            onChange={(value) => set("verified", value)}
          />
        </div>
        <p className="dc-help">
          Do not enter names, member IDs or private policy records. Only a
          matching policy or quote establishes actual terms and availability.
        </p>
      </Disclosure>
      <button
        type="button"
        className="dc-button dc-button-small dc-secondary"
        onClick={() =>
          update((previous) => {
            const overrides = { ...previous.policyOverrides };
            const fees = { ...previous.allowedFeeOverrides };
            delete overrides[plan.id];
            delete fees[plan.id];
            return {
              ...previous,
              policyOverrides: overrides,
              allowedFeeOverrides: fees,
            };
          })
        }
      >
        Reset this plan to its loaded example
      </button>
    </div>
  );
}

export function InsuranceSettings({
  scenario,
  update,
}: {
  scenario: ScenarioInputs;
  update: Update;
}) {
  const plan = INSURANCE_PLANS.find(
    (item) => item.id === scenario.currentPlanId,
  );
  return (
    <section className="dc-card">
      <h3>Insurance example and current policy</h3>
      <p>
        Start with a loaded example or enter your actual policy. You can compare
        without researching every detail first.
      </p>
      <SelectField
        label="Current policy example"
        value={scenario.currentPlanId}
        onChange={(value) =>
          update((previous) => ({ ...previous, currentPlanId: value }))
        }
      >
        {INSURANCE_PLANS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </SelectField>
      <div className="dc-grid dc-grid-2">
        <NumberField
          label="Current policy year"
          value={scenario.currentPolicyYear}
          min={1}
          max={100}
          step={1}
          onChange={(value) =>
            update((previous) => ({ ...previous, currentPolicyYear: value! }))
          }
          help="Default year 2 for current stepped benefits. New alternatives start in year 1."
        />
        <Check
          label="Current policy waiting periods are finished"
          checked={scenario.waitingPeriodsFinished}
          onChange={(value) =>
            update((previous) => ({
              ...previous,
              waitingPeriodsFinished: value,
            }))
          }
          help="This setting applies to your current policy, not every new individual policy."
        />
      </div>
      {plan && (
        <Disclosure title="See or edit current plan details">
          <PolicyEditor
            scenario={scenario}
            update={update}
            plan={plan}
            current
          />
        </Disclosure>
      )}
      <Disclosure title="Review or edit other insurance examples">
        <p className="dc-help">
          These are historical retail examples, including retail designs used
          for group budgeting. They are not confirmed group offers. Each plan
          keeps its own premiums, benefits and allowed fees.
        </p>
        {INSURANCE_PLANS.filter(
          (item) => item.id !== scenario.currentPlanId,
        ).map((item) => (
          <Disclosure key={item.id} title={item.name}>
            <PolicyEditor scenario={scenario} update={update} plan={item} />
          </Disclosure>
        ))}
      </Disclosure>
    </section>
  );
}
