import { Link } from "wouter";
import { ArrowUpRight } from "lucide-react";
import { app } from "@shared/facts";
import { US_PLAN_DISCLOSURE, US_PLAN_ELIGIBILITY } from "@shared/usBenefits";
import { openConsentPreferences } from "@/lib/analytics";

export default function UsFooter() {
  return (
    <footer className="us-footer">
      <div className="us-wrap">
        <div className="us-footer-top">
          <div className="us-footer-brand">
            <Link href="/us/" aria-label="DentaSmart United States home"><img src="/images/logo.png" alt="DentaSmart" width="178" height="50" loading="lazy" /></Link>
            <p className="us-footer-tagline">Better Teeth. Lower Costs</p>
            <p>Dentist-reviewed app reports for your dental questions. A separate membership for discounted fees at participating dentists.</p>
            <p className="us-disclosure">{US_PLAN_DISCLOSURE}</p>
            <p className="us-small">{US_PLAN_ELIGIBILITY}</p>
          </div>
          <nav aria-label="U.S. membership pages">
            <h2>Explore U.S. options</h2>
            <Link href="/us/benefit-plan/">DentaSmart Benefit Plan</Link>
            <Link href="/us/join/">Choose your plan</Link>
            <p className="us-disclosure us-small">{US_PLAN_DISCLOSURE}</p>
            <Link href="/us/pricing/">Pricing &amp; app-only options</Link>
            <Link href="/us/find-a-dentist/">Check my ZIP</Link>
            <Link href="/us/how-it-works/">How it works</Link>
            <Link href="/us/faqs/">Membership FAQs</Link>
          </nav>
          <nav aria-label="Dental care resources">
            <h2>Plan your next visit</h2>
            <Link href="/us/dental-discount-plan-vs-insurance/">Discount plan vs. insurance</Link>
            <Link href="/us/affordable-dental-care/">Affordable dental care</Link>
            <Link href="/us/compare-dental-costs/">Dental cost calculator</Link>
            <Link href="/us/partners/">Partners &amp; organizations</Link>
            <Link href="/dental-costs/">Dental cost guides</Link>
            <Link href="/oral-health-hub/affordability/">Affordability guide</Link>
            <a href="mailto:support@dentasmart.ai">Contact DentaSmart</a>
          </nav>
          <nav aria-label="DentaSmart app downloads">
            <h2>Use the DentaSmart app</h2>
            <Link href="/us/download/">Download DentaSmart</Link>
            <a href={app.iosUrl} target="_blank" rel="noopener noreferrer">App Store <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a href={app.androidUrl} target="_blank" rel="noopener noreferrer">Google Play <ArrowUpRight size={14} aria-hidden="true" /></a>
            <Link href="/pricing/">Global app-only pricing</Link>
            <Link href="/">Global website</Link>
          </nav>
        </div>
        <div className="us-footer-bottom">
          <p>© 2026 DentaSmart. All rights reserved.</p>
          <nav aria-label="Legal and privacy">
            <Link href="/terms-of-service/">Terms of Service</Link>
            <Link href="/privacy-policy/">Privacy Policy</Link>
            <Link href="/sms-consent/">SMS preferences</Link>
            <Link href="/account-deletion/">Delete account</Link>
            <button type="button" onClick={openConsentPreferences}>Tracking preferences</button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
