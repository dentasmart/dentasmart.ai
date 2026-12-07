import { useEffect, useMemo, useRef, useState } from "react";
import {
  calculateScenario,
  createDefaultScenario,
} from "@shared/dentalCalculator";
import type {
  Audience,
  CalculatorDocument,
  CalculatorView,
  ComparisonResult,
  ScenarioInputs,
} from "@shared/dentalCalculator/types";
import {
  clearBrowserScenario,
  createDocument,
  createShareLink,
  downloadBlob,
  exportCsv,
  exportPdf,
  exportScenarioJson,
  makeSnapshot,
  normalizeScenario,
  parseScenarioDocument,
  readShareFragment,
  restoreAutosave,
  restoreFromBrowser,
  saveAutosave,
  saveInBrowser,
} from "@/lib/dentalCalculator";
import { Answers } from "@/components/us/calculator/Answers";
import { Results } from "@/components/us/calculator/Results";
import { Disclosure } from "@/components/us/calculator/common";
import "@/components/us/calculator/calculator.css";

type RestoreChoice = {
  title: string;
  document: CalculatorDocument;
  notes: string[];
};
type Download = { url: string; name: string };
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const defaultView: CalculatorView = {
  screen: "answers",
  selectedOptionId: "",
  perspective: "member",
};

/** Runs inside the existing official U.S. shell. Inputs never leave the calculator. */
export default function UsCostComparison() {
  const [scenario, setScenario] = useState<ScenarioInputs>(() =>
    createDefaultScenario("household"),
  );
  const [view, setView] = useState<CalculatorView>(defaultView);
  const [manual, setManual] = useState(false);
  const drafts = useRef<Partial<Record<Audience, ScenarioInputs>>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [restoreChoices, setRestoreChoices] = useState<RestoreChoice[]>([]);
  const [autosaveEnabled, setAutosaveEnabled] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [download, setDownload] = useState<Download | null>(null);
  const [shareUrl, setShareUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const objectUrls = useRef<string[]>([]);

  const calculated = useMemo<{
    base: ComparisonResult | null;
    whatIf: ComparisonResult | null;
    errors: string[];
  }>(() => {
    const checked = normalizeScenario(scenario);
    if (!checked.ok || !checked.scenario)
      return { base: null, whatIf: null, errors: checked.errors };
    try {
      return {
        base: calculateScenario(checked.scenario, "base"),
        whatIf: scenario.aiWhatIf.enabled
          ? calculateScenario(checked.scenario, "aiWhatIf")
          : null,
        errors: [],
      };
    } catch (error) {
      return {
        base: null,
        whatIf: null,
        errors: [
          error instanceof Error
            ? error.message
            : "This scenario could not be calculated. Check your answers.",
        ],
      };
    }
  }, [scenario]);
  const suggestedId =
    scenario.country === "other"
      ? "app"
      : calculated.base?.recommendation.optionId || "benefit";
  const manuallyValid = !!calculated.base?.rows.some(
    (row) =>
      row.id === view.selectedOptionId &&
      (scenario.country === "US" ||
        !["benefit", "careBudget"].includes(row.kind)),
  );
  const effectiveView: CalculatorView = {
    ...view,
    selectedOptionId:
      manual && manuallyValid ? view.selectedOptionId : suggestedId,
  };

  useEffect(() => {
    const choices: RestoreChoice[] = [];
    try {
      const fragment =
        (window as Window & { __DENTASMART_CALCULATOR_FRAGMENT__?: string })
          .__DENTASMART_CALCULATOR_FRAGMENT__ || window.location.hash;
      if (
        fragment &&
        !["#cost-calculator", "#dc-calculator-title"].includes(fragment)
      ) {
        const shared = readShareFragment(fragment);
        if (shared.ok)
          choices.push({
            title: "Shared comparison from this link",
            document: shared.document,
            notes: shared.migrationNotes,
          });
        else if (
          fragment.length > 80 ||
          fragment.includes("scenario") ||
          fragment.includes("calc")
        )
          setErrors(shared.errors);
      }
      const autosaved = restoreAutosave();
      if (autosaved.ok)
        choices.push({
          title: "Autosaved answers from this browser",
          document: autosaved.document,
          notes: autosaved.migrationNotes,
        });
    } catch {
      setNotice(
        "Browser recovery is unavailable. You can still calculate and use JSON files.",
      );
    }
    setRestoreChoices(choices);
    setInitialized(true);
    return () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (
      !initialized ||
      !autosaveEnabled ||
      restoreChoices.length ||
      !calculated.base
    )
      return;
    const timer = setTimeout(() => {
      try {
        const saved = saveAutosave(createDocument(scenario, effectiveView));
        if (!saved.ok)
          setNotice(
            saved.error ||
              "Autosave could not be written. Use JSON download or explicit save.",
          );
      } catch {
        setNotice(
          "Autosave could not be written. Use JSON download or explicit save.",
        );
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [
    scenario,
    view,
    manual,
    suggestedId,
    autosaveEnabled,
    initialized,
    restoreChoices.length,
    calculated.base,
  ]);

  function update(updater: (previous: ScenarioInputs) => ScenarioInputs) {
    setScenario((previous) => updater(previous));
    setErrors([]);
    setShareUrl("");
  }
  function switchAudience(audience: Audience) {
    if (audience === scenario.audience) return;
    drafts.current[scenario.audience] = scenario;
    setScenario(drafts.current[audience] || createDefaultScenario(audience));
    setView({
      ...defaultView,
      perspective: audience === "employer" ? "employer" : "member",
    });
    setManual(false);
    setErrors([]);
    setShareUrl("");
  }
  function focusScreen() {
    window.setTimeout(() => {
      headingRef.current?.focus();
      headingRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    }, 0);
  }
  function onView(change: Partial<CalculatorView>) {
    if (change.selectedOptionId !== undefined) setManual(true);
    setView((previous) => ({ ...previous, ...change }));
    if (change.screen) focusScreen();
  }
  function compare() {
    if (calculated.errors.length || !calculated.base) {
      setErrors(
        calculated.errors.length
          ? calculated.errors
          : ["Check the scenario before comparing."],
      );
      return;
    }
    setErrors([]);
    setView((previous) => ({ ...previous, screen: "comparison" }));
    focusScreen();
  }
  function applyDocument(document: CalculatorDocument, notes: string[] = []) {
    drafts.current = {};
    setScenario(document.scenario);
    setView(document.view);
    setManual(!!document.view.selectedOptionId);
    setErrors([]);
    setShareUrl("");
    setDownload(null);
    setRestoreChoices([]);
    setNotice(
      notes.length
        ? `Opened scenario. ${notes.join(" ")}`
        : "Opened scenario. Review its assumptions before deciding.",
    );
    focusScreen();
  }
  function documentNow() {
    const checked = normalizeScenario(scenario);
    if (!checked.ok || !checked.scenario) {
      setErrors(checked.errors);
      throw new Error("Check your answers before saving or exporting.");
    }
    return createDocument(checked.scenario, effectiveView);
  }
  async function exportFile(kind: "pdf" | "csv" | "json") {
    setErrors([]);
    setBusy(kind);
    setNotice("");
    try {
      // Freeze the active document and authoritative results before the first await.
      const snapshot = makeSnapshot(documentNow());
      const content =
        kind === "pdf"
          ? await exportPdf(snapshot)
          : kind === "csv"
            ? exportCsv(snapshot)
            : exportScenarioJson(snapshot.document);
      const blob = new Blob(
        [typeof content === "string" ? content : new Uint8Array(content)],
        {
          type:
            kind === "pdf"
              ? "application/pdf"
              : kind === "csv"
                ? "text/csv;charset=utf-8"
                : "application/json;charset=utf-8",
        },
      );
      const name = `dentasmart-comparison-${snapshot.createdAt.slice(0, 10)}.${kind}`;
      const result = downloadBlob(blob, name);
      objectUrls.current.push(result.url);
      setDownload({ url: result.url, name });
      setNotice(
        `${kind.toUpperCase()} is ready. If the automatic download was blocked, use the links below. The file uses the answers at the moment you clicked.`,
      );
    } catch (error) {
      setNotice(
        `${kind.toUpperCase()} could not be prepared. ${error instanceof Error ? error.message : "Please try again or save JSON instead."}`,
      );
    } finally {
      setBusy(null);
    }
  }
  function explicitSave() {
    try {
      const result = saveInBrowser(documentNow());
      setNotice(
        result.ok
          ? "Saved explicitly in this browser. Autosave uses a separate backup and will not replace it."
          : result.error ||
              "Could not save in this browser. Download JSON instead.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Browser save failed. Download JSON instead.",
      );
    }
  }
  function restoreSaved() {
    try {
      const result = restoreFromBrowser();
      if (result.ok)
        setRestoreChoices([
          {
            title: "Explicitly saved browser scenario",
            document: result.document,
            notes: result.migrationNotes,
          },
        ]);
      else setErrors(result.errors);
    } catch {
      setNotice(
        "Browser restore is unavailable. Open a saved JSON file instead.",
      );
    }
  }
  async function importFile(file?: File) {
    if (!file) return;
    setErrors([]);
    setBusy("import");
    try {
      if (file.size > MAX_JSON_BYTES) {
        setErrors([
          "This JSON file exceeds the 2 MB limit. Choose a smaller scenario file.",
        ]);
        return;
      }
      const result = parseScenarioDocument(await file.text());
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      applyDocument(result.document, result.migrationNotes);
    } catch {
      setErrors([
        "The file could not be read. Choose a valid scenario JSON file under 2 MB.",
      ]);
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function share() {
    setBusy("share");
    setNotice("");
    try {
      const result = createShareLink(
        documentNow(),
        `${window.location.origin}${window.location.pathname}`,
      );
      if (!result.ok) {
        setNotice(result.error);
        return;
      }
      setShareUrl(result.url);
      try {
        await navigator.clipboard.writeText(result.url);
        setNotice(
          "Comparison link copied. Anyone with it can read the care and budget assumptions in the link.",
        );
      } catch {
        setNotice(
          "Clipboard access was blocked. Select and copy the link in the field below.",
        );
      }
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not create a comparison link. Download JSON instead.",
      );
    } finally {
      setBusy(null);
    }
  }
  function reset() {
    drafts.current = {};
    setScenario(createDefaultScenario(scenario.audience));
    setView({
      ...defaultView,
      perspective: scenario.audience === "employer" ? "employer" : "member",
    });
    setManual(false);
    setRestoreChoices([]);
    setErrors([]);
    setShareUrl("");
    setDownload(null);
    setAutosaveEnabled(false);
    try {
      clearBrowserScenario();
      setNotice(
        "Started over and cleared browser calculator backups. Audience drafts were cleared.",
      );
    } catch {
      setNotice(
        "Started over and cleared audience drafts. Browser storage could not be cleared; use browser settings if needed.",
      );
    }
    focusScreen();
  }

  return (
    <section
      id="cost-calculator"
      className="us-section us-wrap dc-root"
      data-testid="dental-calculator"
      data-screen={view.screen}
      aria-labelledby="dc-calculator-title"
    >
      <div className="dc-title-row">
        <div>
          <p className="dc-kicker">Better Teeth. Lower Costs</p>
          <h2 ref={headingRef} tabIndex={-1} id="dc-calculator-title">
            {view.screen === "answers" ? "Your answers" : "Your comparison"}
          </h2>
        </div>
        <nav className="dc-steps" aria-label="Calculator steps">
          <button
            type="button"
            aria-current={view.screen === "answers" ? "step" : undefined}
            onClick={() => onView({ screen: "answers" })}
          >
            <span>1</span> Your answers
          </button>
          <button
            type="button"
            aria-current={view.screen === "comparison" ? "step" : undefined}
            onClick={compare}
          >
            <span>2</span> Your comparison
          </button>
        </nav>
      </div>
      {restoreChoices.length > 0 && (
        <section
          className="dc-restore dc-card"
          aria-label="Choose whether to restore saved answers"
        >
          <h3>Continue a saved comparison?</h3>
          <p>
            Your current answers have not been replaced. Choose a backup to
            open, or keep working here.
          </p>
          {restoreChoices.map((choice, index) => (
            <div className="dc-restore-choice" key={index}>
              <strong>{choice.title}</strong>
              <p className="dc-help">
                {choice.document.scenario.audience === "employer"
                  ? "Employer"
                  : "Individual / family"}{" "}
                · {choice.document.scenario.country} /{" "}
                {choice.document.scenario.state} ·{" "}
                {choice.notes.join(" ") ||
                  "Review saved care and funding assumptions."}
              </p>
              <button
                type="button"
                className="dc-button dc-secondary"
                onClick={() => applyDocument(choice.document, choice.notes)}
              >
                Open this comparison
              </button>
            </div>
          ))}
          <button
            type="button"
            className="dc-button dc-quiet"
            onClick={() => {
              setRestoreChoices([]);
              setNotice(
                "Kept your current answers. Existing explicit browser save was not replaced.",
              );
            }}
          >
            Keep current answers
          </button>
        </section>
      )}
      {view.screen === "comparison" && calculated.base ? (
        <Results
          scenario={scenario}
          base={calculated.base}
          whatIf={calculated.whatIf}
          view={effectiveView}
          onView={onView}
          update={update}
          manual={manual && manuallyValid}
          onAutomatic={() => {
            setManual(false);
            setView((previous) => ({
              ...previous,
              selectedOptionId: suggestedId,
            }));
          }}
        />
      ) : (
        <Answers
          scenario={scenario}
          update={update}
          switchAudience={switchAudience}
          onCompare={compare}
          base={calculated.base}
          errors={errors.length ? errors : calculated.errors}
        />
      )}
      {view.screen === "comparison" && errors.length > 0 && (
        <div className="dc-error" role="alert">
          <h3>Check your scenario or file</h3>
          <ul>
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}
      <section className="dc-card dc-files">
        <h3>Save, share or download</h3>
        <p className="dc-help">
          Files and links include care and budget assumptions, not medical
          records. Avoid private employer details. Links are not encrypted.
          Browser saves stay on this device; no account is created.
        </p>
        <div className="dc-actions">
          <button
            type="button"
            data-testid="calculator-export-pdf"
            className="dc-button dc-primary"
            disabled={!!busy || !calculated.base}
            onClick={() => void exportFile("pdf")}
          >
            {busy === "pdf" ? "Preparing PDF…" : "Download branded PDF"}
          </button>
          <button
            type="button"
            data-testid="calculator-export-csv"
            className="dc-button dc-secondary"
            disabled={!!busy || !calculated.base}
            onClick={() => void exportFile("csv")}
          >
            {busy === "csv" ? "Preparing CSV…" : "Download comparison CSV"}
          </button>
          <button
            type="button"
            className="dc-button dc-secondary"
            disabled={!!busy || !calculated.base}
            onClick={() => void exportFile("json")}
          >
            Save scenario JSON
          </button>
          <button
            type="button"
            className="dc-button dc-secondary"
            disabled={!!busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy === "import" ? "Reading JSON…" : "Open saved JSON"}
          </button>
          <button
            type="button"
            className="dc-button dc-secondary"
            disabled={!!busy || !calculated.base}
            data-testid="calculator-save-browser"
            onClick={explicitSave}
          >
            Save in this browser
          </button>
          <button
            type="button"
            className="dc-button dc-secondary"
            disabled={!!busy}
            data-testid="calculator-restore-browser"
            onClick={restoreSaved}
          >
            Restore saved browser scenario
          </button>
          <button
            type="button"
            className="dc-button dc-secondary"
            disabled={!!busy || !calculated.base}
            data-testid="calculator-share"
            onClick={() => void share()}
          >
            {busy === "share" ? "Preparing link…" : "Copy comparison link"}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          data-testid="calculator-import-json"
          accept=".json,application/json"
          className="dc-file-input"
          aria-label="Open calculator scenario JSON, maximum 2 MB"
          onChange={(event) => void importFile(event.target.files?.[0])}
        />
        <p className="dc-help">
          Only scenario JSON files up to 2 MB are accepted. Validation errors
          are shown without replacing your current answers. PDF/CSV downloads
          use a frozen click-time snapshot even if you keep editing.
        </p>
        <div
          className="dc-file-feedback"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {busy && (
            <p>
              Working on{" "}
              {busy === "import" ? "your imported file" : busy.toUpperCase()}…
            </p>
          )}
          {notice && <p>{notice}</p>}
        </div>
        {download && (
          <div className="dc-download-links">
            <a
              className="dc-text-link"
              href={download.url}
              download={download.name}
            >
              Download {download.name}
            </a>
            <a
              className="dc-text-link"
              href={download.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open file in a new tab
            </a>
          </div>
        )}
        {shareUrl && (
          <label className="dc-field">
            Comparison link · select and copy manually if needed
            <textarea
              readOnly
              rows={3}
              value={shareUrl}
              onFocus={(event) => event.target.select()}
            />
          </label>
        )}
        <Disclosure title="Autosave and reset">
          <label className="dc-check">
            <input
              type="checkbox"
              checked={autosaveEnabled}
              onChange={(event) => {
                setAutosaveEnabled(event.target.checked);
                setNotice(
                  event.target.checked
                    ? "Autosave enabled. It uses a separate browser key from your explicit save."
                    : "Autosave paused. Existing browser backups remain until you start over.",
                );
              }}
            />
            <span>Autosave my valid answers in this browser</span>
          </label>
          <p className="dc-help">
            Autosave is optional and separate from Save in this browser. On
            return, you choose whether to restore it; it never silently replaces
            your answers.
          </p>
          <button
            type="button"
            className="dc-button dc-secondary"
            disabled={!!busy}
            data-testid="calculator-reset"
            onClick={reset}
          >
            Start over and clear browser backups
          </button>
        </Disclosure>
      </section>
      <p className="dc-help dc-privacy">
        This calculator does not upload records, submit a quote request, search
        a provider feed or send scenario inputs to tracking APIs.
        Save/share/export runs from the active scenario. Official app or
        purchase links are separate from this local comparison.
      </p>
    </section>
  );
}
