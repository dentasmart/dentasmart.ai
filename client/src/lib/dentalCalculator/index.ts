/** Browser-local state and frozen-snapshot exports. No analytics, backend or external services. */
export {
  normalizeScenario, parseScenarioDocument, createDocument, makeSnapshot, exportScenarioJson,
  saveInBrowser, restoreFromBrowser, saveAutosave, restoreAutosave, clearBrowserScenario,
  createShareLink, readShareFragment, downloadBlob,
  MAX_JSON_BYTES, MAX_SHARE_CHARACTERS, BROWSER_SAVE_KEY, AUTOSAVE_KEY, SHARE_PRIVACY_CAUTION,
} from "./state";
export { exportCsv } from "./exports";
export { exportPdf } from "./pdf";
