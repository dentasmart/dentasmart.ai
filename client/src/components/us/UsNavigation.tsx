import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { US_BENEFITS_LOGIN_URL } from "@shared/usBenefits";
import { US_PARTNER_GROUPS } from "@shared/usPartnerPages";
import { RegionSelector } from "./RegionSelector";
import "./UsPartnerNavigation.css";

const links = [
  { href: "/us/benefit-plan/", label: "Benefits Plan" },
  { href: "/us/pricing/", label: "Pricing" },
  { href: "/us/compare-dental-costs/", label: "Calculator" },
  { href: "/us/download/", label: "Download app" },
];

type PartnerSurface = "desktop" | "mobile";

export default function UsNavigation() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [partnerOpen, setPartnerOpen] = useState<PartnerSurface | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const desktopPartner = useRef<HTMLDivElement>(null);
  const mobilePartner = useRef<HTMLDivElement>(null);
  const desktopPartnerToggle = useRef<HTMLButtonElement>(null);
  const mobilePartnerToggle = useRef<HTMLButtonElement>(null);
  const cleanPath = location.replace(/\/+$/, "");
  const isCurrent = (href: string) => cleanPath === href.replace(/\/+$/, "");
  const closeNavigation = () => {
    setPartnerOpen(null);
    setOpen(false);
  };

  useEffect(() => {
    setOpen(false);
    setPartnerOpen(null);
  }, [location]);

  useEffect(() => {
    if (!open && !partnerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (partnerOpen) {
        setPartnerOpen(null);
        const partnerToggle = partnerOpen === "desktop" ? desktopPartnerToggle : mobilePartnerToggle;
        partnerToggle.current?.focus();
      } else {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, partnerOpen]);

  useEffect(() => {
    if (!partnerOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const partner = partnerOpen === "desktop" ? desktopPartner : mobilePartner;
      if (!partner.current?.contains(event.target as Node)) setPartnerOpen(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [partnerOpen]);

  // Ordinary disclosure navigation: native links and buttons keep the browser's
  // Tab / Shift+Tab order. No menu roles, arrow-key model or focus trap.
  const partnerNavigation = (surface: PartnerSurface) => {
    const expanded = partnerOpen === surface;
    const panelId = `us-partner-pages-${surface}`;
    return (
      <div
        className={`us-partner-navigation us-partner-navigation-${surface}`}
        ref={surface === "desktop" ? desktopPartner : mobilePartner}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPartnerOpen(null);
        }}
      >
        <div className="us-partner-navigation-row">
          <Link href="/us/partners/" aria-current={isCurrent("/us/partners/") ? "page" : undefined} onClick={closeNavigation}>
            Partners
          </Link>
          <button
            ref={surface === "desktop" ? desktopPartnerToggle : mobilePartnerToggle}
            type="button"
            className="us-partner-toggle"
            aria-expanded={expanded}
            aria-controls={panelId}
            aria-label={expanded ? "Close partner pages" : "Open partner pages"}
            onClick={() => {
              setPartnerOpen(expanded ? null : surface);
              if (surface === "desktop") setOpen(false);
            }}
          >
            <ChevronDown size={17} aria-hidden="true" />
          </button>
        </div>
        <div className="us-partner-panel" id={panelId} hidden={!expanded}>
          {US_PARTNER_GROUPS.map((group, index) => (
            <section className="us-partner-group" key={group.href} aria-labelledby={`${panelId}-group-${index}`}>
              <h2 id={`${panelId}-group-${index}`}>
                <Link href={group.href} aria-current={isCurrent(group.href) ? "page" : undefined} onClick={closeNavigation}>
                  {group.title}
                </Link>
              </h2>
              <p className="us-partner-group-description">{group.description}</p>
              <ul>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined} onClick={closeNavigation}>
                      <span className="us-partner-item-title">{item.title}</span>
                      <span className="us-partner-item-description">{item.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    );
  };

  return (
    <header className="us-header">
      <a className="us-skip-link" href="#us-main">Skip to content</a>
      <div className="us-nav-shell us-wrap">
        <Link className="us-brand" href="/us/" aria-label="DentaSmart United States home" onClick={closeNavigation}>
          <img src="/images/logo.png" alt="DentaSmart" width="178" height="50" />
          <span>Better Teeth. Lower Costs</span>
        </Link>
        <nav className={`us-desktop-nav${open ? " us-partner-mobile-expanded" : ""}`} aria-label="U.S. main navigation">
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} onClick={closeNavigation}>
              {link.label}
            </Link>
          ))}
          {partnerNavigation("desktop")}
        </nav>
        <div className="us-desktop-tools">
          <RegionSelector />
          <div className="us-nav-cta">
            <a href={US_BENEFITS_LOGIN_URL} className="us-button us-button-small">Buy Benefits Plan <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
        </div>
        <button
          ref={toggle}
          type="button"
          className="us-menu-toggle"
          aria-expanded={open}
          aria-controls="us-mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => {
            setPartnerOpen(null);
            setOpen((value) => !value);
          }}
        >
          {open ? <X size={25} aria-hidden="true" /> : <Menu size={25} aria-hidden="true" />}
        </button>
      </div>
      <div className="us-utility-nav"><div className="us-wrap"><Link href="/us/how-it-works/" onClick={closeNavigation}>How it works</Link><Link href="/us/faqs/" onClick={closeNavigation}>FAQs</Link><Link href="/" onClick={closeNavigation}>Explore Personal AI Dentist <ArrowRight size={14} aria-hidden="true" /></Link></div></div>
      <div className="us-mobile-navigation" id="us-mobile-navigation" hidden={!open}>
        <nav aria-label="U.S. mobile navigation" className="us-wrap" onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) closeNavigation();
        }}>
          <Link href="/us/" aria-current={isCurrent("/us/") ? "page" : undefined}>U.S. home</Link>
          {links.map((link) => <Link key={link.href} href={link.href} aria-current={isCurrent(link.href) ? "page" : undefined} onClick={closeNavigation}>{link.label}</Link>)}
          {partnerNavigation("mobile")}
          <Link href="/us/compare-dental-costs/">Compare dental costs</Link>
          <Link href="/us/how-it-works/">How it works</Link>
          <Link href="/us/faqs/">FAQs</Link>
          <Link href="/">Explore Personal AI Dentist</Link>
          <Link href="/us/download/">Get the app</Link>
          <div className="us-mobile-plan-cta">
            <a href={US_BENEFITS_LOGIN_URL} className="us-button">Buy Benefits Plan <ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <RegionSelector />
        </nav>
      </div>
    </header>
  );
}
