import { isDentalCalculatorPath, isPrivateResourcePath } from "@shared/privacyRoutes";

export function needsPrivateDocumentBoundary(from: string, to: string): boolean {
  return from !== to && [from, to].some(path => isPrivateResourcePath(path) || isDentalCalculatorPath(path));
}

/** Full documents isolate optional private choices from previously installed SDK listeners.
 * Capture runs before Wouter/React click handlers; history guards run before URL mutation.
 * No destination parameters are added and no selections are read or retained here.
 */
export function installPrivateResourceNavigation(view: Window = window, doc: Document = document): () => void {
  const originalPush = view.history.pushState;
  const originalReplace = view.history.replaceState;
  const navigate = (url: string | URL | null | undefined, replace = false): boolean => {
    if (url == null) return false;
    const target = new URL(String(url), view.location.href);
    if (target.origin !== view.location.origin || !needsPrivateDocumentBoundary(view.location.pathname, target.pathname)) return false;
    if (replace) view.location.replace(target.href);
    else view.location.assign(target.href);
    return true;
  };
  const push: History["pushState"] = function (data, unused, url) {
    if (!navigate(url)) originalPush.call(view.history, data, unused, url);
  };
  const replace: History["replaceState"] = function (data, unused, url) {
    if (!navigate(url, true)) originalReplace.call(view.history, data, unused, url);
  };
  view.history.pushState = push;
  view.history.replaceState = replace;
  const capture = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as Element | null;
    const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
    const url = new URL(anchor.href, view.location.href);
    if (url.origin !== view.location.origin || !needsPrivateDocumentBoundary(view.location.pathname, url.pathname)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    view.location.assign(url.href);
  };
  doc.addEventListener("click", capture, true);
  return () => {
    doc.removeEventListener("click", capture, true);
    if (view.history.pushState === push) view.history.pushState = originalPush;
    if (view.history.replaceState === replace) view.history.replaceState = originalReplace;
  };
}
