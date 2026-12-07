import { useState } from "react";
import { buildCareBasket } from "@shared/dentalCalculator";
import { CARE_OPTIONS, PROCEDURES } from "@shared/dentalCalculator/data";
import type {
  CareLevel,
  MemberInput,
  ProcedureUse,
} from "@shared/dentalCalculator/types";
import { Disclosure, NumberField, SelectField, money } from "./common";

export function CareSelector({
  value,
  onChange,
  label = "Care this year",
}: {
  value: CareLevel;
  onChange: (value: CareLevel) => void;
  label?: string;
}) {
  return (
    <SelectField
      label={label}
      value={value}
      onChange={(value) => onChange(value as CareLevel)}
    >
      {CARE_OPTIONS.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}

function ProcedureEditor({
  member,
  onChange,
  neededMonth,
}: {
  member: MemberInput;
  onChange: (member: MemberInput) => void;
  neededMonth: number;
}) {
  const [newCode, setNewCode] = useState(PROCEDURES[0]?.id || "D0120");
  const basket =
    member.customProcedures ?? buildCareBasket(member.care, member.age);
  const setBasket = (items: ProcedureUse[]) =>
    onChange({ ...member, customProcedures: items });
  const setUse = (index: number, change: Partial<ProcedureUse>) =>
    setBasket(
      basket.map((item, i) => (i === index ? { ...item, ...change } : item)),
    );
  return (
    <div>
      <p className="dc-help">
        These are budgeting examples, not a diagnosis. Fees are illustrative
        unless you enter a matching written provider quote. Blank fee fields use
        the selected schedule. Procedure months apply consistently across
        options.
      </p>
      {basket.length === 0 && (
        <p>No procedures planned. This is not advice to skip regular care.</p>
      )}
      <div className="dc-procedures">
        {basket.map((item, index) => {
          const procedure = PROCEDURES.find(
            (procedure) => procedure.id === item.code,
          );
          return (
            <fieldset className="dc-procedure" key={`${index}-${item.code}`}>
              <legend>
                {item.code} · {procedure?.name || "Procedure"}
              </legend>
              <div className="dc-grid dc-grid-2">
                <NumberField
                  label="Quantity"
                  value={item.quantity}
                  step={1}
                  max={100}
                  onChange={(value) => setUse(index, { quantity: value! })}
                />
                <NumberField
                  label="Planned month after enrollment"
                  value={item.month ?? neededMonth}
                  min={1}
                  max={12}
                  step={1}
                  onChange={(value) => setUse(index, { month: value! })}
                />
                <NumberField
                  label="Normal billed unit fee ($)"
                  nullable
                  value={item.normalFee ?? null}
                  help={`Loaded normal benchmark: ${money(procedure?.cash, true)}.`}
                  onChange={(value) => {
                    const edited = { ...item };
                    if (value == null) delete edited.normalFee;
                    else edited.normalFee = value;
                    setBasket(
                      basket.map((old, i) => (i === index ? edited : old)),
                    );
                  }}
                />
                <NumberField
                  label="Benefits participating unit fee ($)"
                  nullable
                  value={item.benefitFee ?? null}
                  help="Used only when the Benefits dentist participates. It is not an extra percentage discount."
                  onChange={(value) => {
                    const edited = { ...item };
                    if (value == null) delete edited.benefitFee;
                    else edited.benefitFee = value;
                    setBasket(
                      basket.map((old, i) => (i === index ? edited : old)),
                    );
                  }}
                />
                <SelectField
                  label="Care category"
                  value={item.category || procedure?.category || "basic"}
                  onChange={(value) =>
                    setUse(index, {
                      category: value as ProcedureUse["category"],
                    })
                  }
                >
                  <option value="preventive">Preventive</option>
                  <option value="basic">Basic</option>
                  <option value="major">Major</option>
                </SelectField>
                <label className="dc-field">
                  Visit ID (optional)
                  <input
                    value={item.visitId ?? ""}
                    maxLength={40}
                    placeholder="e.g. visit-1"
                    onChange={(event) => {
                      const edited = { ...item };
                      if (event.target.value)
                        edited.visitId = event.target.value;
                      else delete edited.visitId;
                      setBasket(
                        basket.map((old, i) => (i === index ? edited : old)),
                      );
                    }}
                  />
                </label>
              </div>
              <button
                type="button"
                className="dc-button dc-secondary dc-button-small"
                onClick={() => setBasket(basket.filter((_, i) => i !== index))}
              >
                Remove {item.code}
              </button>
            </fieldset>
          );
        })}
      </div>
      <div className="dc-add-procedure">
        <SelectField
          label="Add dental work"
          value={newCode}
          onChange={setNewCode}
        >
          {PROCEDURES.map((procedure) => (
            <option key={procedure.id} value={procedure.id}>
              {procedure.id} · {procedure.name}
            </option>
          ))}
        </SelectField>
        <button
          type="button"
          className="dc-button dc-secondary"
          onClick={() =>
            setBasket([
              ...basket,
              { code: newCode, quantity: 1, month: neededMonth },
            ])
          }
        >
          Add procedure
        </button>
      </div>
      <div className="dc-actions">
        <button
          type="button"
          className="dc-button dc-secondary"
          onClick={() =>
            setBasket([
              ...basket,
              ...["D6010", "D6065"].map((code) => ({
                code,
                quantity: 1,
                month: neededMonth,
              })),
            ])
          }
        >
          Add implant-supported crown example (D6010 + D6065)
        </button>
        <button
          type="button"
          className="dc-button dc-quiet"
          onClick={() => {
            const next = { ...member };
            delete next.customProcedures;
            onChange(next);
          }}
        >
          Use care-level basket again
        </button>
      </div>
      <p className="dc-help">
        The example adds D6010 implant placement and D6065 implant-supported
        ceramic crown for discussion with your dentist. D6065 attaches without a
        separate D6056 abutment. D6056 remains available as an independent
        prefabricated-abutment entry; it needs a matching abutment-supported crown
        and a written office quote. D6058 is an abutment-supported crown code,
        but no verified fee is loaded, so D6065’s price is not transferred to it.
        These independent entries have no tooth identity; the calculator does not
        validate a billable combination. Implant fees are illustrative. Extraction,
        grafts, scans, sedation, laboratory charges and other extras remain unknown;
        this example is not a complete treatment quote.
      </p>
      {member.customProcedures && (
        <p className="dc-note">
          Custom work is active for year 1. Future years use the care choices
          below; custom procedures do not silently repeat.
        </p>
      )}
    </div>
  );
}

export function MemberCare({
  member,
  index,
  onChange,
  onRemove,
  neededMonth,
}: {
  member: MemberInput;
  index: number;
  onChange: (member: MemberInput) => void;
  onRemove?: () => void;
  neededMonth: number;
}) {
  return (
    <section className="dc-member">
      <div className="dc-heading-row">
        <h4>
          {index === 0 ? "You / primary member" : `Family member ${index + 1}`}
        </h4>
        {onRemove && (
          <button
            type="button"
            className="dc-button dc-quiet dc-button-small"
            onClick={onRemove}
          >
            Remove member {index + 1}
          </button>
        )}
      </div>
      <div className="dc-grid dc-grid-2">
        <NumberField
          label="Age in year 1"
          value={member.age}
          max={120}
          step={1}
          onChange={(value) => onChange({ ...member, age: value! })}
        />
        <CareSelector
          value={member.care}
          onChange={(value) => {
            const next = { ...member, care: value };
            delete next.customProcedures;
            onChange(next);
          }}
        />
      </div>
      <p className="dc-help">
        {CARE_OPTIONS.find((option) => option.id === member.care)?.description}
      </p>
      <Disclosure title="See or change the dental work">
        <ProcedureEditor
          member={member}
          onChange={onChange}
          neededMonth={neededMonth}
        />
      </Disclosure>
      <Disclosure title="Care in years 2–5">
        <p className="dc-help">
          Ages advance each year. Future repair care does not repeat
          automatically. Family premiums can hold the initial age mix for
          budgeting; that is not a carrier rating rule.
        </p>
        <div className="dc-grid dc-grid-2">
          {[0, 1, 2, 3].map((year) => (
            <CareSelector
              key={year}
              label={`Year ${year + 2} care`}
              value={
                member.futureCare?.[year] ??
                (["light", "moderate", "extensive"].includes(member.care)
                  ? "routine"
                  : member.care)
              }
              onChange={(value) => {
                const futureCare = Array.from(
                  { length: 4 },
                  (_, i) =>
                    member.futureCare?.[i] ??
                    (["light", "moderate", "extensive"].includes(member.care)
                      ? "routine"
                      : member.care),
                ) as CareLevel[];
                futureCare[year] = value;
                onChange({ ...member, futureCare });
              }}
            />
          ))}
        </div>
      </Disclosure>
    </section>
  );
}
