import { useId, type ReactNode } from "react";
import type {
  Perspective,
  PlanYearResult,
  PriceStatus,
  ScenarioInputs,
} from "@shared/dentalCalculator/types";

export const money = (value: number | null | undefined, cents = false) =>
  value == null || !Number.isFinite(value)
    ? "Not priced"
    : value.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: cents ? 2 : 0,
        maximumFractionDigits: cents ? 2 : 0,
      });
export const count = (value: number) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 6 })
    : "Check value";
export const cost = (
  year: PlanYearResult | undefined,
  perspective: Perspective,
) =>
  !year
    ? null
    : perspective === "employer"
      ? year.employerCost
      : perspective === "combined"
        ? year.combinedCost
        : year.memberCost;
export const delta = (
  before: number | null | undefined,
  after: number | null | undefined,
) => (before == null || after == null ? null : before - after);
export const changeText = (value: number | null, cents = false) =>
  value == null
    ? "Cannot compare yet"
    : Math.abs(value) < 0.005
      ? "Same cost"
      : `${money(Math.abs(value), cents)} ${value > 0 ? "less" : "more"}`;
export const statusLabel = (status: PriceStatus) =>
  ({
    verifiedQuote: "User-entered verified quote",
    sourcedExample: "Sourced example",
    historicalExample: "Historical example",
    assumption: "Modeling assumption",
    missing: "Price missing",
  })[status];
export type Update = (
  updater: (previous: ScenarioInputs) => ScenarioInputs,
) => void;

export function Field({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="dc-field">
      <span className="dc-label">{label}</span>
      {children}
      {help && <p className="dc-help">{help}</p>}
    </div>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 100000000,
  step = 0.01,
  help,
  nullable = false,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
  nullable?: boolean;
}) {
  const id = useId();
  return (
    <div className="dc-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode={step === 1 ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={step}
        value={value == null || !Number.isFinite(value) ? "" : value}
        aria-describedby={help ? `${id}-help` : undefined}
        onChange={(event) =>
          onChange(
            event.target.value === ""
              ? nullable
                ? null
                : Number.NaN
              : event.target.valueAsNumber,
          )
        }
      />
      {help && (
        <p className="dc-help" id={`${id}-help`}>
          {help}
        </p>
      )}
    </div>
  );
}
export function SelectField({
  label,
  value,
  onChange,
  children,
  help,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  help?: string;
}) {
  const id = useId();
  return (
    <div className="dc-field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={help ? `${id}-help` : undefined}
      >
        {children}
      </select>
      {help && (
        <p id={`${id}-help`} className="dc-help">
          {help}
        </p>
      )}
    </div>
  );
}
export function Check({
  label,
  checked,
  onChange,
  help,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  help?: string;
}) {
  return (
    <div>
      <label className="dc-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{label}</span>
      </label>
      {help && <p className="dc-help">{help}</p>}
    </div>
  );
}
export function Disclosure({
  title,
  children,
  open = false,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="dc-details" open={open || undefined}>
      <summary>{title}</summary>
      <div className="dc-details-body">{children}</div>
    </details>
  );
}
export function Info({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="dc-info">
      <summary>{title}</summary>
      <p>{children}</p>
    </details>
  );
}
export function AIValue({ compact = false }: { compact?: boolean }) {
  return (
    <section
      className={`dc-ai ${compact ? "dc-ai-compact" : ""}`}
      aria-label="Personal AI Dentist value"
    >
      <div>
        <p className="dc-kicker">
          Included with annual app membership and the Benefits Plan
        </p>
        <h3>Add Your Personal AI Dentist</h3>
        <p>
          Check your oral health, understand your report and review proposed
          treatment before your next conversation with a dentist.
        </p>
      </div>
      <ul>
        <li>
          Unlimited Quick Checks, Complete Oral Health Checkups and Treatment
          Plan Reviews during active membership.
        </li>
        <li>
          Oral Health Score, progress tracking and separate portable family
          histories.
        </li>
        <li>
          Dr. Din, your Personal AI Dentist, available 24/7. Answers use dentistry
          knowledge and your available dental history, analysis and reports.
          Weekly tips and reminders are also included.
        </li>
      </ul>
      <p className="dc-help">
        A licensed dentist reviews assessment findings and reports before
        release. Individual Dr. Din chat replies are AI responses and are not
        individually dentist-reviewed. The app does not replace in-person care
        or pay dentist bills. Paid features need active membership.
      </p>
      <a className="dc-text-link" href="/us/download/">
        Available on iOS and Android
      </a>
    </section>
  );
}
export function TableRegion({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className="dc-table-region"
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
