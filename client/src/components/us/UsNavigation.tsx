import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, Menu, X } from "lucide-react";
import { US_PLAN_DISCLOSURE } from "@shared/usBenefits";
import { RegionSelector } from "./RegionSelector";

const links = [
  { href: "/us/benefit-plan/", label: "Benefit Plan" },
  { href: "/us/how-it-works/", label: "How it works" },
  { href: "/us/pricing/", label: "Pricing" },
  { href: "/us/faqs/", label: "FAQs" },
  { href: "/us/partners/", label: "Partners" },
];

export default function UsNavigation() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const cleanPath = location.replace(/\/+$/, "");

  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <header className="us-header">
      <a className="us-skip-link" href="#us-main">Skip to content</a>
      <div className="us-staging-banner">Staging preview. Enrollment is not enabled.</div>
      <div className="us-nav-shell us-wrap">
        <Link className="us-brand" href="/us/" aria-label="DentaSmart United States home" onClick={() => setOpen(false)}>
          <img src="/images/logo.png" alt="DentaSmart" width="178" height="50" />
          <span>Better Teeth. Lower Costs</span>
        </Link>
        <nav className="us-desktop-nav" aria-label="U.S. main navigation">
          {links.map((link) => (
            <Link key={link.href} href={link.href} aria-current={cleanPath === link.href.replace(/\/+$/, "") ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="us-desktop-tools">
          <RegionSelector />
          <div className="us-nav-cta">
            <Link href="/us/join/" className="us-button us-button-small">Choose your plan <ArrowRight size={15} aria-hidden="true" /></Link>
            <p className="us-disclosure">{US_PLAN_DISCLOSURE}</p>
          </div>
        </div>
        <button
          ref={toggle}
          type="button"
          className="us-menu-toggle"
          aria-expanded={open}
          aria-controls="us-mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={25} aria-hidden="true" /> : <Menu size={25} aria-hidden="true" />}
        </button>
      </div>
      <div className="us-mobile-navigation" id="us-mobile-navigation" hidden={!open}>
        <nav aria-label="U.S. mobile navigation" className="us-wrap" onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}>
          <Link href="/us/" aria-current={cleanPath === "/us" ? "page" : undefined}>U.S. home</Link>
          {links.map((link) => <Link key={link.href} href={link.href} aria-current={cleanPath === link.href.replace(/\/+$/, "") ? "page" : undefined}>{link.label}</Link>)}
          <Link href="/us/compare-dental-costs/">Compare dental costs</Link>
          <Link href="/us/find-a-dentist/">Check my ZIP</Link>
          <Link href="/us/download/">Get the app</Link>
          <div className="us-mobile-plan-cta">
            <Link href="/us/join/" className="us-button">Choose your plan <ArrowRight size={17} aria-hidden="true" /></Link>
            <p className="us-disclosure">{US_PLAN_DISCLOSURE}</p>
          </div>
          <RegionSelector />
        </nav>
      </div>
    </header>
  );
}
