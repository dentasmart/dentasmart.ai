import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { US_BENEFITS_LOGIN_URL } from "@shared/usBenefits";
import { US_CUSTOMER_GROUPS, US_PARTNER_GROUPS } from "@shared/usPartnerPages";
import { US_GLOBAL_APP_HREF } from "@/lib/usSiteContext";
import { RegionSelector } from "./RegionSelector";
import "./UsPartnerNavigation.css";

const links = [
  { href: "/us/pricing/", label: "Pricing" },
  { href: "/us/compare-dental-costs/", label: "Calculator" },
  { href: US_GLOBAL_APP_HREF, label: "Personal AI Dentist" },
];
const benefitLinks = [
  { href: "/us/how-it-works/", label: "How it works" },
  { href: "/us/faqs/", label: "FAQs" },
  { href: "/us/download/", label: "Download app" },
];
const audienceLabels: Record<string, string> = {
  "/us/partners/businesses-organizations/employers/": "Employers",
  "/us/partners/dentists-dsos/dental-clinics/": "Dental clinics",
  "/us/partners/dentists-dsos/dsos/": "DSOs",
};

type Surface = "desktop" | "mobile";
type DisclosureKind = "benefits" | "customer" | "partner";
type DisclosureKey = `${DisclosureKind}-${Surface}`;
const disclosureSettings = {
  benefits: { href: "/us/benefit-plan/", label: "Benefits Plan", pages: "Benefits Plan pages" },
  customer: { href: "/us/partners/businesses-organizations/", label: "For businesses", pages: "business and organization pages" },
  partner: { href: "/us/partners/", label: "Partners", pages: "partner pages" },
} as const;
const disclosureKeys: DisclosureKey[] = ["benefits-desktop", "benefits-mobile", "customer-desktop", "customer-mobile", "partner-desktop", "partner-mobile"];

export default function UsNavigation() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [disclosureOpen, setDisclosureOpen] = useState<DisclosureKey | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const disclosures = useRef(Object.fromEntries(disclosureKeys.map(key => [key, {
    container: { current: null as HTMLDivElement | null },
    toggle: { current: null as HTMLButtonElement | null },
  }])) as Record<DisclosureKey, { container: { current: HTMLDivElement | null }; toggle: { current: HTMLButtonElement | null } }>);
  const cleanPath = location.replace(/\/+$/, "");
  const isCurrent = (href: string) => cleanPath === href.replace(/\/+$/, "");
  const closeNavigation = () => {
    setDisclosureOpen(null);
    setOpen(false);
  };

  useEffect(() => {
    setOpen(false);
    setDisclosureOpen(null);
  }, [location]);

  useEffect(() => {
    if (!open && !disclosureOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (disclosureOpen) {
        setDisclosureOpen(null);
        disclosures.current[disclosureOpen].toggle.current?.focus();
      } else {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, disclosureOpen]);

  useEffect(() => {
    if (!disclosureOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!disclosures.current[disclosureOpen].container.current?.contains(event.target as Node)) setDisclosureOpen(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [disclosureOpen]);

  // Ordinary disclosures keep native Tab / Shift+Tab order, without menu roles or a focus trap.
  const disclosureNavigation = (kind: DisclosureKind, surface: Surface) => {
    const key: DisclosureKey = `${kind}-${surface}`;
    const expanded = disclosureOpen === key;
    const panelId = `us-${kind}-pages-${surface}`;
    const settings = disclosureSettings[kind];
    const groups = kind === "customer" ? US_CUSTOMER_GROUPS : US_PARTNER_GROUPS;
    return (
      <div
        className={`us-partner-navigation us-partner-navigation-${surface} us-disclosure-${kind}`}
        ref={disclosures.current[key].container}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDisclosureOpen(null);
        }}
      >
        <div className="us-partner-navigation-row">
          <Link href={settings.href} aria-current={isCurrent(settings.href) ? "page" : undefined} onClick={closeNavigation}>{settings.label}</Link>
          <button
            ref={disclosures.current[key].toggle}
            type="button"
            className="us-partner-toggle"
            aria-expanded={expanded}
            aria-controls={panelId}
            aria-label={`${expanded ? "Close" : "Open"} ${settings.pages}`}
            onClick={() => {
              setDisclosureOpen(expanded ? null : key);
              if (surface === "desktop") setOpen(false);
            }}
          ><ChevronDown size={17} aria-hidden="true" /></button>
        </div>
        <div className="us-partner-panel" id={panelId} hidden={!expanded}>
          {kind === "benefits" ? benefitLinks.map(link => <Link key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} onClick={closeNavigation}>{link.label}</Link>) : groups.map((group, index) => (
            <section className="us-partner-group" key={group.href} aria-labelledby={`${panelId}-group-${index}`}>
              <h2 id={`${panelId}-group-${index}`}>{kind === "customer" ? group.title : <Link href={group.href} aria-current={isCurrent(group.href) ? "page" : undefined} onClick={closeNavigation}>{group.title}</Link>}</h2>
              <ul>{group.items.map(item => <li key={item.href}><Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined} onClick={closeNavigation}>{audienceLabels[item.href] ?? item.title}</Link></li>)}</ul>
            </section>
          ))}
        </div>
      </div>
    );
  };
  const mainNavigation = (surface: Surface) => <>
    {disclosureNavigation("benefits", surface)}
    {links.map(link => <Link key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} onClick={closeNavigation}>{link.label}</Link>)}
    {disclosureNavigation("customer", surface)}
    {disclosureNavigation("partner", surface)}
  </>;

  return (
    <header className="us-header">
      <a className="us-skip-link" href="#us-main">Skip to content</a>
      <div className="us-nav-shell us-wrap">
        <Link className="us-brand" href="/us/" aria-label="DentaSmart United States home" onClick={closeNavigation}>
          <img src="/images/logo.png" alt="DentaSmart" width="178" height="50" />
          <span>Better Teeth. Lower Costs</span>
        </Link>
        <nav className="us-desktop-nav" aria-label="U.S. main navigation">{mainNavigation("desktop")}</nav>
        <div className="us-desktop-tools">
          <RegionSelector />
          <div className="us-nav-cta"><a href={US_BENEFITS_LOGIN_URL} className="us-button us-button-small">Buy Benefits Plan <ArrowRight size={15} aria-hidden="true" /></a></div>
        </div>
        <button
          ref={toggle}
          type="button"
          className="us-menu-toggle"
          aria-expanded={open}
          aria-controls="us-mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => {
            setDisclosureOpen(null);
            setOpen(value => !value);
          }}
        >{open ? <X size={25} aria-hidden="true" /> : <Menu size={25} aria-hidden="true" />}</button>
      </div>
      <div className="us-mobile-navigation" id="us-mobile-navigation" hidden={!open}>
        <nav aria-label="U.S. mobile navigation" className="us-wrap" onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) closeNavigation();
        }}>
          <Link href="/us/" aria-current={isCurrent("/us/") ? "page" : undefined} onClick={closeNavigation}>U.S. home</Link>
          {mainNavigation("mobile")}
          <div className="us-mobile-plan-cta"><a href={US_BENEFITS_LOGIN_URL} className="us-button">Buy Benefits Plan <ArrowRight size={17} aria-hidden="true" /></a></div>
          <RegionSelector />
        </nav>
      </div>
    </header>
  );
}
