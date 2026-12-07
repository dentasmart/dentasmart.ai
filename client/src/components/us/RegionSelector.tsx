import { useId } from "react";
import { getExplicitRegionOverride, getGlobalRootView, getJourneyHomeHref, getRegionSelectionHref, isSiteRegionOverride } from "@/lib/usSiteContext";

/** The URL selects the page; the session remembers the visitor's return site, not eligibility. */
export function RegionSelector({ className = "" }: { className?: string }) {
  const id = useId();
  const path = typeof window === "undefined" ? "/" : window.location.pathname;
  const isUs = path === "/us" || path.startsWith("/us/");
  const hasUsJourney = isUs || getJourneyHomeHref() === "/us/";
  const manualGlobal = typeof window !== "undefined" && path === "/" && getGlobalRootView(window.location.search) === "global";
  const selectedRegion = isUs ? "US" : manualGlobal ? "GLOBAL" : getExplicitRegionOverride() ?? (hasUsJourney ? "US" : "GLOBAL");

  return (
    <div className={`us-region-selector ${className}`} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, maxWidth: "100%" }}>
      <label htmlFor={id} style={{ fontSize: 12, lineHeight: 1.5, fontWeight: 500, color: "#48575c" }}>Country / region</label>
      <select
        id={id}
        value={selectedRegion}
        aria-describedby={hasUsJourney && !isUs ? `${id}-context` : undefined}
        style={{ font: "inherit", fontSize: 14, lineHeight: 1.5, color: "#17333b", backgroundColor: "#fff", border: "1px solid #b8cbce", borderRadius: 8, minHeight: 44, maxWidth: "100%", padding: "8px 30px 8px 12px", cursor: "pointer" }}
        onChange={(event) => {
          const region = event.target.value;
          if (isSiteRegionOverride(region)) window.location.assign(getRegionSelectionHref(region));
        }}
      >
        <option value="US">United States</option>
        <option value="GLOBAL">Global</option>
        <option value="CA">Canada</option>
        <option value="GB">United Kingdom</option>
      </select>
      {hasUsJourney && !isUs && (
        <p id={`${id}-context`} style={{ fontSize: 12, lineHeight: 1.5, color: "#48575c", margin: 0 }}>
          Exploring the global app. Home returns to the U.S. site. Choose Global to switch sites.
        </p>
      )}
    </div>
  );
}

export default RegionSelector;
