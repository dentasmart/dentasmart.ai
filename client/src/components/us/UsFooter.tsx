import { Link } from "wouter";
import { ArrowUpRight } from "lucide-react";
import { app } from "@shared/facts";
import { US_BENEFITS_LOGIN_URL } from "@shared/usBenefits";
import { openConsentPreferences } from "@/lib/analytics";
import { US_GLOBAL_APP_HREF } from "@/lib/usSiteContext";

export default function UsFooter() {
  return (
    <footer className="us-footer">
      <div className="us-wrap">
        <div className="us-footer-top">
          <div className="us-footer-brand">
            <Link href="/us/" aria-label="DentaSmart United States home"><img src="/images/logo.png" alt="DentaSmart" width="178" height="50" loading="lazy" /></Link>
            <p className="us-footer-tagline">Better Teeth. Lower Costs</p>
            <p>U.S.: DentaSmart Benefits Plan pairs Personal AI Dentist + Nationwide Discounted Dental Network. Globally: Personal AI Dentist is available on its own, without the network.</p>
          </div>
          <nav aria-label="U.S. membership pages">
            <h2>Explore U.S. options</h2>
            <Link href="/us/benefit-plan/">DentaSmart Benefits Plan</Link>
            <a href={US_BENEFITS_LOGIN_URL}>Buy Benefits Plan</a>
            <Link href="/us/pricing/">Pricing &amp; app-only options</Link>
            <Link href="/us/how-it-works/">How it works</Link>
            <Link href="/us/faqs/">Membership FAQs</Link>
          </nav>
          <nav aria-label="Dental care resources">
            <h2>Plan your next visit</h2>
            <Link href="/us/dental-discount-plan-vs-insurance/">Benefits Plan vs. insurance</Link>
            <Link href="/us/affordable-dental-care/">Affordable dental care</Link>
            <Link href="/us/compare-dental-costs/">Dental cost calculator</Link>
            <Link href="/us/partners/businesses-organizations/">For businesses &amp; organizations</Link>
            <Link href="/us/partners/">Partners</Link>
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
            <Link href={US_GLOBAL_APP_HREF}>Personal AI Dentist</Link>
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
