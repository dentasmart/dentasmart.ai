import { useLayoutEffect, useRef } from "react";
import { useLocation } from "wouter";
import { getUsRedesignPage, US_REDESIGN_REDIRECTS } from "@shared/usRedesign";
import { rememberUsJourney } from "@/lib/usSiteContext";
import RegionSelector from "@/components/us/RegionSelector";
import SEO from "@/components/SEO";
import { openConsentPreferences, trackAppDownload } from "@/lib/analytics";
import { initializeRedesign } from "./redesignRuntime.js";
import { installAgeControls } from "./calculatorAgeControls";
import { installResourceNavigator } from "./resourceNavigator";
import { installCalculatorOptIn } from "./calculatorOptIn";
import { installResourceOptIn } from "./resourceOptIn";
import "./us-redesign.css";
import "./resource-navigator.css";
import "./calculator-opt-in.css";
import "./resource-funnel.css";

export default function UsRedesignExperience() {
  const [location] = useLocation();
  const path = location.replace(/\/+$/, "");
  const page = getUsRedesignPage(path);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const redirect = US_REDESIGN_REDIRECTS[path];
    if (redirect) {
      window.location.replace(redirect + window.location.search + window.location.hash);
      return;
    }
    if (!page || !root.current) return;
    rememberUsJourney();
    const element = root.current;
    document.body.classList.add("ds-us-active");
    const disposeAges = installAgeControls(element);
    const dispose = initializeRedesign(element);
    const disposeNavigator = installResourceNavigator(element);
    const disposeOptIn = installCalculatorOptIn(element);
    const disposeResourceOptIn = installResourceOptIn(element);
    const trackStore = (event: MouseEvent) => {
      const link = (event.target as Element)?.closest("a");
      if (link?.href.startsWith("https://apps.apple.com/")) trackAppDownload("ios", "download_section");
      if (link?.href.startsWith("https://play.google.com/")) trackAppDownload("android", "download_section");
    };
    element.addEventListener("click", trackStore);
    return () => {
      disposeResourceOptIn();
      disposeOptIn();
      dispose();
      disposeAges();
      disposeNavigator();
      element.removeEventListener("click", trackStore);
      document.body.classList.remove("ds-us-active");
    };
  }, [path, page]);
  if (!page) return null;
  return <>
    <SEO title={page.title} description={page.description} canonical={page.canonical} ogImage={page.ogImage} textMetadataOwner="us" />
    <div ref={root} className="ds-us-redesign" {...page.attrs} dangerouslySetInnerHTML={{ __html: page.html }} />
    <div className="ds-us-redesign ds-region-mount"><div className="wrap"><RegionSelector /><button type="button" onClick={openConsentPreferences}>Tracking preferences</button></div></div>
  </>;
}
