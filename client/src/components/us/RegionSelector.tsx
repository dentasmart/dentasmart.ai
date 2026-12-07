import { useId } from "react";

/** The URL selects the experience. This control never establishes eligibility. */
export function RegionSelector({ className = "" }: { className?: string }) {
  const id = useId();
  const path = typeof window === "undefined" ? "/" : window.location.pathname;
  const isUs = path === "/us" || path.startsWith("/us/");

  return (
    <div className={`us-region-selector ${className}`} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, maxWidth: "100%" }}>
      <label htmlFor={id} style={{ fontSize: 12, lineHeight: 1.5, fontWeight: 500, color: "#48575c" }}>Country / region</label>
      <select
        id={id}
        value={isUs ? "US" : "GLOBAL"}
        style={{ font: "inherit", fontSize: 14, lineHeight: 1.5, color: "#17333b", backgroundColor: "#fff", border: "1px solid #b8cbce", borderRadius: 8, minHeight: 44, maxWidth: "100%", padding: "8px 30px 8px 12px", cursor: "pointer" }}
        onChange={(event) => {
          window.location.assign(event.target.value === "US" ? "/us/" : "/");
        }}
      >
        <option value="US">United States</option>
        <option value="GLOBAL">Global</option>
        <option value="CA">Canada</option>
        <option value="GB">United Kingdom</option>
      </select>
    </div>
  );
}

export default RegionSelector;
