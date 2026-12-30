import { isTrackingRestrictedPath } from "../shared/privacyRoutes";
import { getUsRedesignPage } from "../shared/usRedesign";
/**
 * Server-side meta tag injection for SEO crawlers.
 *
 * SPA crawlers (SemRush, Google, etc.) see the raw HTML before JavaScript runs.
 * Without SSR, every page shares the same default <title> and <meta description>
 * from index.html, causing "duplicate meta description" issues.
 *
 * This module provides a URL → {title, description} mapping so the Express
 * catch-all can inject the correct tags into the HTML template before sending.
 */

import { listBlogPosts, getBlogPostBySlug } from "./blogDb";
import { getDb } from "./db";
import { pageMetaOverrides } from "../drizzle/schema";
import { formatPageTitle } from "../shared/pageTitle";

// ─── Types ───────────────────────────────────────────────────────────
interface MetaInfo {
  title: string;
  description: string;
  /** null explicitly omits canonical and og:url for a confirmed 404 response. */
  canonical?: string | null;
  robots?: string;
  ogImage?: string;
}

const BASE_URL = "https://dentasmart.ai";

export const NOT_FOUND_META: MetaInfo = {
  title: "Page Not Found | DentaSmart",
  description: "The page you requested could not be found.",
  canonical: null,
  robots: "noindex, follow",
};

export function getNotFoundMeta(): MetaInfo {
  return { ...NOT_FOUND_META };
}

function getUtilityNoindexMeta(cleanPath: string): MetaInfo | null {
  if (/^\/email\/unsubscribe\/[^/]+$/.test(cleanPath)) {
    return {
      title: "Email Unsubscribe | DentaSmart",
      description: "Update your DentaSmart email preference.",
      canonical: null,
      robots: "noindex, nofollow",
    };
  }

  if (/^\/account\/delete\/[^/]+$/.test(cleanPath)) {
    return {
      title: "Confirm Account Deletion | DentaSmart",
      description: "Confirm your DentaSmart account deletion request.",
      canonical: null,
      robots: "noindex, nofollow",
    };
  }

  if (cleanPath === "/admin" || cleanPath.startsWith("/admin/")) {
    return {
      title: "DentaSmart Admin",
      description: "DentaSmart administration.",
      canonical: null,
      robots: "noindex, nofollow",
    };
  }

  return null;
}

// ─── Static page meta tags ───────────────────────────────────────────
// Every page that has a unique <SEO> component in the React tree should
// have a matching entry here so crawlers see the same meta in raw HTML.
const staticMeta: Record<string, MetaInfo> = {
  "/us/dental-care": {"title": "Local Dental Care Without Insurance by Metro | DentaSmart", "description": "Browse verified local dental-school and public-care guides by state and metro. Compare written costs, membership alternatives and direct Benefits Plan pricing.", "canonical": "https://dentasmart.ai/us/dental-care/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/new-york-ny-nj": {"title": "Dental care without insurance in New York\u2013Newark\u2013Jersey City: local options | DentaSmart", "description": "Check New York\u2013Newark\u2013Jersey City dental-school and public-care intake, eligibility and written fees. Compare DentaSmart Benefits Plan pricing directly.", "canonical": "https://dentasmart.ai/us/dental-care/new-york-ny-nj/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/los-angeles-ca": {"title": "Dental care without insurance in Los Angeles\u2013Long Beach\u2013Anaheim: local options | DentaSmart", "description": "Check Los Angeles\u2013Long Beach\u2013Anaheim dental-school and public-care intake, eligibility and written fees. Compare DentaSmart Benefits Plan pricing directly.", "canonical": "https://dentasmart.ai/us/dental-care/los-angeles-ca/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/atlanta-ga": {"title": "Dental care without insurance in Atlanta\u2013Sandy Springs\u2013Roswell: local options | DentaSmart", "description": "Check Atlanta\u2013Sandy Springs\u2013Roswell dental-school and public-care intake, eligibility and written fees. Compare DentaSmart Benefits Plan pricing directly.", "canonical": "https://dentasmart.ai/us/dental-care/atlanta-ga/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/miami-fl": {"title": "Dental care without insurance in Miami\u2013Fort Lauderdale\u2013West Palm Beach: local options | DentaSmart", "description": "Check Miami\u2013Fort Lauderdale\u2013West Palm Beach dental-school and public-care intake, eligibility and written fees. Compare DentaSmart Benefits Plan pricing directly.", "canonical": "https://dentasmart.ai/us/dental-care/miami-fl/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/philadelphia-pa": {"title": "Dental care without insurance in Philadelphia\u2013Camden\u2013Wilmington: local options | DentaSmart", "description": "Check Philadelphia\u2013Camden\u2013Wilmington dental-school and public-care intake, eligibility and written fees. Compare DentaSmart Benefits Plan pricing directly.", "canonical": "https://dentasmart.ai/us/dental-care/philadelphia-pa/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/houston-tx": {"title": "Dental care without insurance in Houston, TX: costs and options | DentaSmart", "description": "Check Houston dental-school and community-care intake rules, published initial fees and written-cost questions before arranging uninsured dental care.", "canonical": "https://dentasmart.ai/us/dental-care/houston-tx/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/dental-care/dallas-tx": {"title": "Dental care without insurance in Dallas, TX: costs and options | DentaSmart", "description": "Check Dallas dental-school and community-care intake rules, published initial fees and written-cost questions before arranging uninsured dental care.", "canonical": "https://dentasmart.ai/us/dental-care/dallas-tx/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/resources": {"title": "Dental treatment, costs and benefits resources | DentaSmart", "description": "Understand proposed dental work, compare written quotes, find uninsured care and explore DentaSmart Treatment Plan Review and Benefits Plans.", "canonical": "https://dentasmart.ai/us/resources/", "ogImage": "https://dentasmart.ai/us/assets/mouth-photo-analysis.webp"},
  "/us/treatment-plan-review": {"title": "Dental Second Opinion Online | Treatment Plan Review | DentaSmart", "description": "Unsure about proposed dental work? Learn what an online treatment plan review can explain, what to submit, and which questions to ask your dentist.", "canonical": "https://dentasmart.ai/us/treatment-plan-review/", "ogImage": "https://dentasmart.ai/us/assets/review-estimate.webp"},
  "/": {
    title: "DentaSmart | Better Teeth. Lower Costs",
    description:
      "Analyze mouth photos and supported X-rays, read dentist-reviewed reports, and track your Oral Health Score. Free Quick Check is unlimited. Better Teeth. Lower Costs",
    ogImage: "https://dentasmart.ai/manus-storage/dentasmart-free-quick-check-social-1200x630_b33c85da.png",
  },
  "/how-it-works": {
    title: "How DentaSmart Works | Your Personal AI Dentist in 3 Steps",
    description:
      "Meet your Personal AI Dentist: mouth-photo or supported X-ray analysis, dentist-reviewed reports, Oral Health Score history, and answers from Dr. Din.",
  },
  "/features": {
    title: "DentaSmart Features | Oral Health Reports and Tracking",
    description:
      "Explore your Personal AI Dentist: dentist-reviewed photo and supported X-ray analysis, treatment considerations, timelines, risk, scores, and Dr. Din AI.",
  },
  "/pricing": {
    title: "DentaSmart Pricing | Free Quick Check, Full Quick Check & Complete Care",
    description:
      "Compare unlimited Free Quick Check, Full Quick Check for $19.99 per case, Treatment Plan Review for $29.99 per case, and annual Complete Care plans.",
  },
  "/employers": {
    title: "DentaSmart for Employers | Personal AI Dentist",
    description:
      "Explore DentaSmart's Personal AI Dentist for employees: mouth-photo and supported X-ray analysis, dentist-reviewed reports, oral health history, and Dr. Din. Employer terms are confirmed during discovery.",
  },
  "/team": {
    title: "Meet the DentaSmart Team and Advisors",
    description:
      "Meet the DentaSmart leadership team and strategic advisors, with leadership, advisory, and content-review roles identified separately.",
  },
  "/faqs": {
    title: "DentaSmart FAQs | Common Questions Answered",
    description:
      "Answers about DentaSmart, your Personal AI Dentist: photo and supported X-ray analysis, dentist-reviewed reports, Dr. Din, pricing, privacy, and iOS and Android apps.",
  },
  "/download": {
    title: "Download DentaSmart | iOS & Android App",
    description:
      "Download DentaSmart, your Personal AI Dentist for iOS and Android. Unlimited Free Quick Checks; full eligible X-ray findings need a paid upgrade.",
  },
  "/instant-scan": {
    title: "Mouth Photo & X-Ray Analysis | DentaSmart Quick Check",
    description:
      "Analyze mouth photos or supported X-rays with DentaSmart, your Personal AI Dentist. Get dentist-reviewed findings and an Oral Health Score based on assessed areas.",
  },
  "/photo-guide": {
    title: "Photo Guide | How to Take the Best Dental Photos",
    description:
      "Learn how to take clear, well-lit mouth photos for supported DentaSmart services, with practical tips for lighting, angles, and what to capture.",
  },
  "/best-ai-dental-apps": {
    title: "Best AI Dental Apps (2026): How to Compare Safely",
    description:
      "Compare AI dental apps by supported images, report detail, pricing, privacy, and professional-care boundaries. Verify third-party details before choosing.",
  },
  "/free-ai-teeth-scanner": {
    title: "Free AI Mouth Photo Analysis | DentaSmart Quick Check",
    description:
      "Meet your Personal AI Dentist. Start unlimited Free Quick Checks with a mouth photo or supported X-ray. Dentist-approved reports; free X-ray findings are limited.",
  },
  "/vs/dental-com": {
    title: "DentaSmart vs Dental.com SmartScan (2026) | Comparison Guide",
    description:
      "Compare DentaSmart, your Personal AI Dentist, with Dental.com SmartScan. Check image inputs, dentist-reviewed reports, prices, privacy, and care limits.",
  },
  "/vs/dentistry-one": {
    title: "DentaSmart vs Dentistry.One SmileScan (2026) | Comparison Guide",
    description:
      "Compare DentaSmart's Personal AI Dentist with Dentistry.One SmileScan. Check supported inputs, reports, prices, privacy, and care limits.",
  },
  "/oral-health-hub": {
    title: "Oral Health Hub: Conditions, Symptoms & Guides",
    description:
      "Explore dental conditions, symptoms, treatments, costs, emergencies, and prevention guides. Find clear oral health information in one place.",
  },
  "/answers": {
    title: "50 Common Dental Questions Answered",
    description:
      "Get clear answers to 50 common dental health questions, from tooth pain and X-rays to cavities, treatment choices and costs.",
  },
  "/find-a-dentist": {
    title: "How to Find the Right Dentist - DentaSmart Guide",
    description:
      "Review practical questions about credentials, services, access, fees, insurance participation, and communication before choosing a dentist.",
  },
  "/symptom-quiz": {
    title: "Dental Symptom Quiz | Check Your Oral Health | DentaSmart",
    description:
      "Use DentaSmart's free symptom quiz to organize what you notice and review general oral-health guidance. It does not diagnose or determine urgency.",
  },
  "/stories": {
    title: "Ways to Use DentaSmart",
    description:
      "Find the right DentaSmart Personal AI Dentist service: Quick Check, Treatment Plan Review, or Complete Care.",
  },
  "/privacy-policy": {
    title: "Privacy Policy | DentaSmart",
    description:
      "Read DentaSmart's privacy policy. Learn how we protect your personal data, dental photos, and health information.",
  },
  "/terms-of-service": {
    title: "Terms of Service | DentaSmart",
    description:
      "Read DentaSmart's terms of service. Understand the terms and conditions for using our AI dental health platform.",
  },
  "/sms-consent": {
    title: "SMS Communication Preferences | DentaSmart",
    description:
      "Manage your consent to receive DentaSmart customer care-related or one-on-one communication messages.",
  },
  "/editorial-policy": {
    title: "Editorial Policy | DentaSmart",
    description:
      "Learn how DentaSmart approaches educational oral health content, source transparency, updates, corrections, and AI-assisted drafting.",
  },
  "/corrections-policy": {
    title: "Corrections Policy | DentaSmart",
    description:
      "Learn how to report a suspected DentaSmart content error and how material website corrections are handled.",
  },
  "/ai-use-disclosure": {
    title: "AI Use Disclosure | DentaSmart",
    description:
      "See how your Personal AI Dentist analyzes mouth photos and supported X-rays, how dentists approve reports, and how Dr. Din AI conversations differ.",
  },
  "/product-facts": {
    title: "Product Facts | DentaSmart",
    description:
      "Review verified DentaSmart availability, current plan names, prices, store links, Free Quick Check details and service limits.",
  },
  "/account-deletion": {
    title: "Delete Your DentaSmart Account",
    description:
      "Permanently delete your DentaSmart account and all associated personal data. Simple two-step deletion process.",
  },

  // ─── Comparison pages ──────────────────────────────────────────────
  "/compare/dentasmart-vs-chatgpt-dental": {
    title: "DentaSmart vs ChatGPT for Dental Questions | Comparison Guide",
    description:
      "Compare DentaSmart, your Personal AI Dentist, with ChatGPT: submitted image analysis, dentist-reviewed and approved reports, records, pricing, and Dr. Din.",
  },
  "/compare/dentasmart-vs-teledentistry": {
    title: "DentaSmart vs Teledentistry | Comparison Guide",
    description:
      "Compare DentaSmart, your Personal AI Dentist, with virtual dental visits: image analysis, dentist-reviewed reports, oral health history, services, and pricing.",
  },
  "/compare/dentasmart-vs-dental-insurance": {
    title: "DentaSmart vs Dental Insurance | Different Purposes",
    description:
      "Compare DentaSmart, your Personal AI Dentist for image analysis, reports, and history, with dental insurance's payment role. DentaSmart is not insurance.",
  },

  // ─── Conditions pages ──────────────────────────────────────────────
  "/conditions": {
    title: "Dental Conditions Guide | Common Oral Health Issues | DentaSmart",
    description:
      "Learn about common dental conditions including toothaches, cavities, gum disease, and more. Get clear explanations and know when to see a dentist.",
  },
  "/conditions/toothache": {
    title: "Toothache Guide | Causes, Relief & When to See a Dentist",
    description:
      "Learn common causes of toothache, ways to manage discomfort at home, and signs that call for dental care.",
  },
  "/conditions/cavities": {
    title: "Cavities: Causes, Symptoms & Treatment | DentaSmart",
    description:
      "Find out what cavities are, how to spot the early signs, and what you can do about them. Simple, clear info from DentaSmart.",
  },
  "/conditions/gum-disease": {
    title: "Gum Disease Guide | Stages, Symptoms & Treatment",
    description:
      "Worried about bleeding gums? Learn about the stages of gum disease, what causes it, and simple ways you can protect your smile.",
  },
  "/conditions/wisdom-teeth-pain": {
    title: "Wisdom Teeth Pain | Causes, Symptoms & Removal Guide",
    description:
      "Wondering about wisdom teeth pain? Learn what causes it, what an impacted tooth is, and figure out if you need to get them removed.",
  },
  "/conditions/teeth-whitening": {
    title: "Teeth Whitening Guide | Methods, Safety & Results",
    description:
      "Thinking about teeth whitening? We compare everything from strips to pro treatments so you know what works, what's safe, and what to expect.",
  },
  "/conditions/sensitive-teeth": {
    title: "Sensitive Teeth | Causes, Remedies & When to See a Dentist",
    description:
      "Tired of wincing from hot or cold foods? Find out what causes sensitive teeth and how to get relief. Simple fixes and when to see a dentist.",
  },
  "/conditions/cracked-tooth": {
    title: "Cracked Tooth Guide | Types, Symptoms & Treatment",
    description:
      "Got a cracked tooth? We'll help you figure out what kind of crack you might have, what to look for, and when it's time to call the dentist.",
  },
  "/conditions/dental-abscess": {
    title: "Dental Abscess | Symptoms, Causes & Emergency Treatment",
    description:
      "Learn about dental abscess symptoms, causes, and why prompt dental care is essential to prevent serious infections. Act now for your oral health.",
  },
  "/conditions/root-canal": {
    title: "Root Canal Guide | What to Expect, Cost & Recovery",
    description:
      "Learn why a root canal may be recommended, what happens during treatment, expected costs, and recovery.",
  },
  "/conditions/dental-crown": {
    title: "Dental Crown Guide | Types, Process & Care",
    description:
      "Thinking about a dental crown? Get the scoop on different types, the whole process, how long they last, and the best way to care for them.",
  },
  "/conditions/teeth-grinding": {
    title: "Teeth Grinding (Bruxism) | Causes, Damage & Treatment",
    description:
      "Do you grind your teeth at night? Find out what causes bruxism, the damage it can do, and simple ways you can protect your teeth and jaw.",
  },
  "/conditions/dental-implants": {
    title: "Dental Implants Guide | Process, Cost & Recovery",
    description:
      "Thinking about dental implants? Find out how the process works, what they cost, how long recovery takes, and if they're the right choice for you.",
  },
  "/conditions/dry-socket": {
    title: "Dry Socket | Prevention, Symptoms & Treatment After Extraction",
    description:
      "Learn everything about dry socket: causes, prevention tips, and treatment options to protect your healing after tooth extraction.",
  },
  "/conditions/oral-thrush": {
    title: "Oral Thrush Guide | Causes, Symptoms & Treatment",
    description:
      "Learn common causes and symptoms of oral thrush, available treatments, and when to contact a dentist or doctor.",
  },
  "/conditions/tmj-disorder": {
    title: "TMJ Disorder Guide | Causes, Symptoms & Relief",
    description:
      "Learn common causes of jaw clicking, popping, or pain, ways to manage symptoms, and when to seek care.",
  },
  "/conditions/periodontitis": {
    title: "Periodontitis Guide | Advanced Gum Disease Treatment",
    description:
      "Learn about periodontitis, an advanced form of gum disease. Find out about the causes, symptoms, and treatment options available to protect your smile.",
  },
  "/conditions/gingivitis-vs-periodontitis": {
    title: "Gingivitis vs Periodontitis | Key Differences Explained",
    description:
      "Learn the key differences between gingivitis and periodontitis. Understand the signs of early and advanced gum disease to protect your smile.",
  },
  "/conditions/tooth-sensitivity": {
    title: "Tooth Sensitivity Guide | Causes, Relief & Prevention Tips",
    description:
      "Dealing with tooth sensitivity? Learn what triggers it, simple home remedies, and when you should visit a dentist for lasting relief.",
  },

  // ─── Symptoms pages ────────────────────────────────────────────────
  "/symptoms": {
    title: "Dental Symptoms Checker | Identify Your Oral Health Issues",
    description:
      "Browse common dental symptoms like tooth pain, bleeding gums, jaw pain, and more. Learn what they mean and when to see a dentist.",
  },
  "/symptoms/tooth-pain-when-biting": {
    title: "Tooth Pain When Biting: What to Notice | DentaSmart",
    description:
      "Learn what to note about tooth pain when biting, possible reasons a dentist may consider, and when to seek timely dental care.",
  },

  "/symptoms/bleeding-gums": {
    title: "Bleeding Gums | Causes, Treatment & Prevention",
    description:
      "Seeing blood when you brush or floss? It's a sign from your gums. Find out what causes bleeding gums and the simple ways you can get them healthy again.",
  },
  "/symptoms/tooth-sensitivity": {
    title: "Tooth Sensitivity | Why Your Teeth Hurt & How to Fix It",
    description:
      "Do your teeth hurt with hot, cold, or sweet stuff? Find out what causes tooth sensitivity and how you can fix it.",
  },
  "/symptoms/jaw-pain": {
    title: "Jaw Pain | TMJ, Grinding & Other Causes Explained",
    description:
      "Is your jaw sore, clicking, or stiff? It could be TMJ, teeth grinding, or something else. Here's how to tell and when you should see a dentist.",
  },
  "/symptoms/bad-breath": {
    title: "Bad Breath (Halitosis) | Causes, Care & When to See a Dentist",
    description:
      "Learn common causes of persistent bad breath, steps that may help, and when to see a dentist.",
  },
  "/symptoms/swollen-gums": {
    title: "Swollen Gums | Causes, Home Remedies & When to See a Dentist",
    description:
      "Swollen gums can indicate infection or irritation. Learn the causes and when to see a dentist to keep your gums healthy.",
  },
  "/symptoms/loose-tooth": {
    title: "Loose Tooth in Adults | Causes & What to Do",
    description:
      "It's not normal for an adult tooth to be loose. Find out the common reasons why it happens, what you can do about it, and when you need to see a dentist.",
  },
  "/symptoms/dry-mouth": {
    title: "Dry Mouth (Xerostomia) | Causes, Risks & Relief",
    description:
      "Struggling with dry mouth (xerostomia)? Learn causes, remedies, and when to see a dentist to protect your oral health.",
  },
  "/symptoms/tooth-discoloration": {
    title: "Tooth Discoloration | Causes & Whitening Options",
    description:
      "Got yellow, brown, or even gray teeth? Find out what's causing it, see what whitening can and can't fix, and know when it's time to call the dentist.",
  },
  "/symptoms/mouth-sores": {
    title: "Mouth Sores | Types, Causes & When to See a Doctor",
    description:
      "Got a canker sore or a cold sore? We'll help you figure out what kind of mouth sore you have, what's causing it, and when it's time to see a doctor.",
  },
  "/symptoms/gum-bleeding-after-brushing": {
    title: "Gums Bleeding After Brushing | Causes & Solutions",
    description:
      "Gums bleeding after brushing? Discover causes, tips to stop it, and when to see a dentist for healthy, bleeding-free gums.",
  },
  "/symptoms/mouth-ulcers": {
    title: "Mouth Ulcers | Causes, Treatment & Home Remedies",
    description:
      "Annoying mouth ulcers got you down? Learn what causes them, how to treat them at home, and when it's time to see a dentist for those pesky sores.",
  },
  "/symptoms/canker-sores": {
    title: "Canker Sores | Causes, Treatment & Quick Relief",
    description:
      "Annoying canker sores got you down? Learn what causes canker sores and how to treat them fast. Get tips from DentaSmart for quick relief.",
  },
  "/symptoms/tongue-pain": {
    title: "Tongue Pain: What to Notice and When to Get Care | DentaSmart",
    description: "Learn what to note about tongue pain, visible and non-visible symptoms, and when to contact a dentist or doctor.",
  },
  "/symptoms/cheek-biting": {
    title: "Cheek Biting | Why It Happens & How to Stop",
    description:
      "Learn why you might be biting your cheek, what causes chronic cheek biting, and when it's time to see a dentist for help.",
  },
  "/symptoms/teeth-grinding": {
    title: "Teeth Grinding (Bruxism) | Signs, Causes & Protection",
    description:
      "Waking up with a sore jaw? You might be grinding your teeth. Learn about the common causes of teeth grinding and what you can do to protect your smile.",
  },
  "/symptoms/jaw-clicking": {
    title: "Jaw Clicking & Popping | Causes & TMJ Relief",
    description:
      "Is your jaw clicking? Learn about the common causes of jaw popping and clicking, and find out when it's time to see a dentist for your TMJ.",
  },
  "/symptoms/gum-itching": {
    title: "Itchy Gums | Common Causes & How to Find Relief",
    description:
      "Got that nagging, itchy feeling in your gums? We'll help you figure out the common causes of itchy gums and what you can do to find relief fast.",
  },
  "/symptoms/tooth-staining": {
    title: "Tooth Staining | Causes & How to Get a Brighter Smile",
    description:
      "Learn about the common causes of tooth staining and how to get your bright, white smile back. Find out when it's time to see a dentist about stained teeth.",
  },
  "/symptoms/enamel-erosion": {
    title: "Enamel Erosion | Causes, Symptoms & Treatment",
    description:
      "Concerned about enamel erosion? Learn the causes of tooth enamel loss, recognize the symptoms, and discover effective treatments to protect your smile.",
  },
  "/symptoms/root-exposure": {
    title: "Exposed Tooth Root | Causes, Symptoms & Treatment",
    description:
      "Learn about exposed tooth roots, a common sign of gum recession. Discover what causes it and how to treat it to protect your smile.",
  },
  "/symptoms/gum-inflammation": {
    title: "Gum Inflammation | Causes & Treatment Options",
    description:
      "Struggling with gum inflammation? Discover causes and signs that indicate when to see a dentist for swollen, irritated gums.",
  },
  "/symptoms/persistent-metallic-taste": {
    title: "Metallic Taste in Mouth | Causes & When to See a Dentist",
    description:
      "Discover causes of a metallic taste in mouth and learn when to see a dentist. Find relief from this common issue today.",
  },
  "/symptoms/swollen-lymph-nodes-dental": {
    title: "Swollen Lymph Nodes from Dental Issues | Causes & Treatment",
    description:
      "Concerned about swollen lymph nodes and dental issues? Learn what causes swollen glands from tooth infections and when you should see a dentist.",
  },
  "/symptoms/facial-swelling": {
    title: "Facial Swelling from Dental Problems | Causes & When to Act",
    description:
      "Concerned about facial swelling? Learn how dental issues like tooth infections can cause a swollen face and when you need to see a dentist right away.",
  },
  "/symptoms/tooth-migration": {
    title: "Tooth Migration | Why Teeth Shift & What to Do",
    description:
      "Experiencing tooth migration? Learn about the common causes of teeth shifting in adults and discover effective treatments to keep your smile in place.",
  },
  "/symptoms/bite-changes": {
    title: "Bite Changes | Why Your Bite Feels Off & What to Do",
    description:
      "Experiencing bite changes? Learn what causes your bite to feel off and when you should see a dentist. Get tips for managing malocclusion.",
  },
  "/symptoms/mouth-numbness": {
    title: "Mouth Numbness | Causes of Oral Paresthesia & Treatment",
    description:
      "Experiencing mouth numbness? Learn about the common causes of a numb mouth and when it's time to see a dentist for your oral health.",
  },
  "/symptoms/gum-tenderness": {
    title: "Tender Gums | Causes & How to Get Relief",
    description:
      "Dealing with tender gums? Learn what causes gum tenderness and find effective ways to get relief. Your guide to healthier gums from DentaSmart.",
  },
  "/symptoms/tmj-disorder": {
    title: "TMJ Disorder Symptoms | Jaw Pain, Clicking & Treatment",
    description:
      "Experiencing jaw pain or a clicking sound? Learn about the symptoms and causes of TMJ disorder and find out when it's time to see a dentist for relief.",
  },
  "/symptoms/periodontal-disease": {
    title: "Periodontal Disease | Stages, Symptoms & Treatment",
    description:
      "Learn about periodontal disease, also known as gum disease. Understand the stages, symptoms, and treatment options to protect your oral health.",
  },
  "/symptoms/gingivitis": {
    title: "Gingivitis | Early Gum Disease Symptoms & Treatment",
    description:
      "Concerned about gingivitis? Learn about early gum disease symptoms, causes, and what you can do to get your healthy smile back.",
  },
  "/symptoms/dental-caries": {
    title: "Dental Caries (Tooth Decay) | Symptoms, Causes & Prevention",
    description:
      "Learn about dental caries, including common symptoms, causes, and what to do if you think you have a cavity. Find out how to prevent tooth decay.",
  },
  "/symptoms/enamel-hypersensitivity": {
    title: "Enamel Hypersensitivity | Causes & Solutions for Sensitive Teeth",
    description:
      "Struggling with enamel hypersensitivity? Learn what causes sensitive teeth and find real solutions to stop the pain. Get relief today.",
  },
  "/symptoms/oral-thrush": {
    title: "Oral Thrush Symptoms | White Patches in Mouth Explained",
    description:
      "Dealing with white patches in your mouth? It could be oral thrush. Learn about the causes, symptoms, and treatments for this common fungal infection.",
  },
  "/symptoms/aphthous-ulcers": {
    title: "Aphthous Ulcers | Canker Sore Causes & Treatment",
    description:
      "Learn about aphthous ulcers, also known as canker sores. Find out what causes them, how to treat them, and when to see a dentist.",
  },
  "/symptoms/leukoplakia": {
    title: "Leukoplakia | White Patches in Mouth - Causes & Treatment",
    description:
      "Seeing white patches in your mouth? It could be leukoplakia. Learn about the common causes and when you should see a dentist.",
  },
  "/symptoms/oral-lichen-planus": {
    title: "Oral Lichen Planus | Causes, Symptoms & Management",
    description:
      "Seeing white, lacy patterns in your mouth? It could be oral lichen planus. Learn about the causes, symptoms, and what you can do about this condition.",
  },

  "/symptoms/receding-gums": {
    title: "Receding Gums | Causes, Treatment & Prevention",
    description:
      "Noticing your gums pulling back from your teeth? Receding gums can lead to sensitivity and tooth loss. Learn the causes and when to see a dentist.",
  },
  "/symptoms/white-tongue": {
    title: "White Tongue | Causes & When to See a Doctor",
    description:
      "A white coating on your tongue is usually harmless but can signal oral thrush or dehydration. Learn what causes white tongue and when to see a doctor.",
  },

  // ─── Guides pages ──────────────────────────────────────────────────
  "/guides": {
    title: "Oral Health Guides | Expert Dental Care Tips | DentaSmart",
    description:
      "Browse DentaSmart's expert oral health guides covering brushing, flossing, dental visits, affordable care, and more.",
  },
  "/guides/brushing-guide": {
    title: "How to Brush Your Teeth Properly | Step-by-Step Guide",
    description:
      "Learn how to brush your teeth, how long to brush, and common technique mistakes to avoid.",
  },
  "/guides/flossing-guide": {
    title: "How to Floss Correctly | Simple Step-by-Step Guide",
    description:
      "Get the simple steps to floss right. It's easier than you think and protects the spots your toothbrush misses. Let's make it a habit.",
  },
  "/guides/dental-visit-guide": {
    title: "Dental Visit Guide | What to Expect & How to Prepare",
    description:
      "Feeling nervous about your dental appointment? Here's a breakdown of what happens, what to ask, and how to get ready.",
  },
  "/guides/affordable-dental-care": {
    title: "Affordable Dental Care Guide | Save on Dental Costs",
    description:
      "Find affordable dental care options, including community clinics, dental schools, discount plans, and payment plans.",
  },
  "/guides/dental-insurance-alternatives": {
    title: "Dental Insurance Alternatives | Affordable Options Guide",
    description:
      "Compare dental discount plans, teaching clinics, community health centers, payment plans, and tax-advantaged accounts.",
  },
  "/guides/how-to-read-dental-treatment-plan": {
    title: "How to Read a Dental Treatment Plan and Compare Quotes | DentaSmart",
    description: "Dental estimate too expensive? Compare itemized quotes, included services, insurance assumptions and membership fees before choosing your next step.",
  },
  "/guides/dental-insurance-annual-maximum": {
    title: "Dental Insurance Annual Maximum Explained | DentaSmart",
    description:
      "Learn how a dental annual maximum works, what may count toward it, where to find your remaining benefit, and which plan details to verify.",
  },
  "/guides/how-to-read-dental-eob": {
    title: "How to Read a Dental EOB | DentaSmart",
    description:
      "Learn what a dental EOB means, how to read submitted and allowed amounts, and how to compare patient responsibility with the office bill.",
  },
  "/guides/dental-payment-plans-and-financing": {
    title: "Dental Payment Plans & Medical Credit Cards | DentaSmart",
    description:
      "Compare dental payment plans and medical credit cards by APR, deferred interest, fees, term, total repayment, and late-payment rules.",
  },
  "/guides/dental-bill-higher-than-expected": {
    title: "Dental Bill Higher Than Expected? What to Check",
    description:
      "Compare your dental treatment plan, itemized bill, claim, and EOB to understand an unexpected balance and ask focused billing questions.",
  },
  "/guides/diy-dental-care": {
    title: "DIY Dental Care | Safe Home Teeth Cleaning & Whitening",
    description:
      "Learn what daily home dental care can support, which remedies may cause harm, and which symptoms need professional evaluation.",
  },
  "/guides/preventing-expensive-dental-problems": {
    title: "Prevent Expensive Dental Problems | Money-Saving Guide",
    description:
      "Use daily oral care, risk-based dental visits, fluoride, and early symptom checks to lower the chance that dental problems progress.",
  },
  "/guides/dental-emergencies-on-a-budget": {
    title: "Dental Emergencies on a Budget | Affordable Emergency Care",
    description:
      "Know which dental symptoms require emergency care and how to ask about urgent dental services, fees, and payment options.",
  },
  "/guides/when-to-get-dental-second-opinion": {
    title: "When to Get a Dental Second Opinion | Decision Guide",
    description:
      "Feeling unsure about a dental diagnosis? Learn the signs you need a second opinion, how to find the right dentist, and how to compare treatment plans.",
  },
  "/guides/do-you-need-root-canal": {
    title: "Do You Need a Root Canal? | Signs & Alternatives",
    description:
      "Worried you might need a root canal? Learn the signs, explore alternatives, and understand the costs before you commit.",
  },
  "/guides/crowns-vs-fillings": {
    title: "Dental Crown vs Filling | Cost, Pros & Cons Compared",
    description:
      "Confused about whether you need a dental crown or a filling? Our guide breaks down the costs, longevity, and pros and cons.",
  },
  "/guides/implants-vs-bridges": {
    title: "Dental Implants vs Bridges | Comparison Guide",
    description:
      "Explore the pros and cons of dental implants and bridges. Compare cost, longevity, and who is a good candidate.",
  },
  "/guides/complete-oral-health-routine": {
    title: "Complete Oral Health Routine | Daily Dental Care Guide",
    description:
      "A complete oral health routine is the key to a healthy smile. Learn how to build a daily dental care routine that works for you.",
  },
  "/guides/how-to-prevent-cavities": {
    title: "How to Prevent Cavities | Science-Backed Tips & Habits",
    description:
      "Tired of hearing you have another cavity? Learn how to prevent cavities with science-backed tips on diet, fluoride, and daily habits.",
  },
  "/guides/gum-disease-prevention": {
    title: "Gum Disease Prevention | Risk and Care Guide",
    description:
      "Learn how daily plaque removal, professional cleaning, smoking status, health conditions, and follow-up affect gum-disease risk.",
  },
  "/guides/natural-teeth-whitening": {
    title: "Natural Teeth Whitening | Benefits, Limits and Risks",
    description:
      "Learn why tooth color changes, which home remedies may damage enamel or gums, and when to ask a dentist about whitening.",
  },
  "/guides/oral-health-life-stages": {
    title: "Oral Health by Life Stage | Baby to Senior Dental Care",
    description:
      "Discover expert tips to improve your oral health by life stage, from childhood to senior care. Perfect your routine at every age for a healthier smile.",
  },

  // ─── Dental Cost pages ─────────────────────────────────────────────
  "/dental-costs": {
    title: "Dental Costs Guide | How Much Do Dental Procedures Cost?",
    description:
      "Find out how much common dental procedures cost, from cleanings to implants. Compare prices with and without insurance.",
  },
  "/dental-costs/root-canal-cost": {
    title: "Root Canal Cost Without Insurance | DentaSmart",
    description: "Understand a root canal estimate without insurance. Check the crown, ask why treatment is recommended, and explore lower-cost care options.",
  },
  "/dental-costs/dental-implant-cost": {
    title: "Dental Implant Cost Without Insurance: Compare Options",
    description: "Compare implants, bridges and dentures without insurance. Learn what an itemized estimate should include and where to ask about lower-cost dental care.",
  },
  "/dental-costs/braces-cost": {
    title: "Braces Cost | Average Prices for Metal, Ceramic & Invisalign",
    description:
      "How much do braces cost? Compare prices for metal braces, ceramic braces, and Invisalign with and without insurance.",
  },
  "/dental-costs/veneers-cost": {
    title: "Veneers Cost | Porcelain vs Composite Price Comparison",
    description:
      "How much do dental veneers cost? Compare porcelain and composite veneer prices, insurance coverage, and financing options.",
  },
  "/dental-costs/wisdom-teeth-removal-cost": {
    title: "Wisdom Teeth Removal Cost | Average Prices & Insurance",
    description:
      "How much does wisdom teeth removal cost? Compare prices for simple vs surgical extraction with and without insurance.",
  },
  "/dental-costs/teeth-whitening-cost": {
    title: "Teeth Whitening Cost | Professional vs At-Home Prices",
    description:
      "How much does teeth whitening cost? Compare professional in-office whitening with at-home kits and strips.",
  },
  "/dental-costs/dental-crown-cost": {
    title: "Dental Crown Cost Without Insurance | DentaSmart",
    description: "Understand what affects a crown's self-pay cost, what a written estimate should include, and which questions to ask about a crown, filling or onlay.",
  },
  "/dental-costs/tooth-extraction-cost": {
    title: "Tooth Extraction Cost | Simple vs Surgical Prices",
    description:
      "How much does a tooth extraction cost? Compare prices for simple and surgical extractions with and without insurance.",
  },
  "/dental-costs/dental-cleaning-cost": {
    title: "Dental Cleaning Cost Without Insurance | DentaSmart",
    description: "Compare routine and deep-cleaning estimates, included services and conditional insurance costs. Check national examples and Houston or Dallas care resources.",
  },
  "/dental-costs/dentures-cost": {
    title: "Dentures Cost Without Insurance | DentaSmart",
    description: "Compare written denture estimates without insurance. Check the replacement design, included visits and related services, and ask about lower-cost care.",
  },

  // ─── Treatment pages ───────────────────────────────────────────────
  "/treatments": {
    title: "Dental Treatment Guides | What to Expect | DentaSmart",
    description:
      "Learn about common dental treatments including root canals, implants, crowns, and more. Understand what to expect, recovery time, and costs.",
  },
  "/treatments/root-canal-procedure": {
    title: "Root Canal Procedure: Steps, Recovery, and Questions | DentaSmart",
    description:
      "Learn how dentists may clean and seal the inside of a tooth during a root canal, what restoration may follow, and when to contact the treating clinician.",
  },
  "/treatments/dental-implant-procedure": {
    title: "Dental Implant Procedure | Complete Guide & Timeline",
    description:
      "Learn about the dental implant procedure from consultation to final crown. Understand the timeline, recovery, and what to expect.",
  },
  "/treatments/wisdom-teeth-removal": {
    title: "Wisdom Teeth Removal | Procedure, Recovery & Tips",
    description:
      "Everything you need to know about wisdom teeth removal: the procedure, recovery timeline, pain management, and aftercare tips.",
  },
  "/treatments/dental-crown-procedure": {
    title: "Dental Crown Procedure | What to Expect & Aftercare",
    description:
      "Learn about the dental crown procedure, from preparation to placement. Understand what to expect, recovery, and how to care for your crown.",
  },
  "/treatments/braces-treatment": {
    title: "Braces Treatment Guide | Types, Timeline & Care",
    description:
      "Everything you need to know about braces: types available, treatment timeline, what to expect, and how to care for your braces.",
  },
  "/treatments/teeth-whitening-procedure": {
    title: "Professional Teeth Whitening | Procedure & Results Guide",
    description:
      "Learn about professional teeth whitening procedures, from in-office treatments to take-home kits. Understand results and maintenance.",
  },
  "/treatments/tooth-extraction-procedure": {
    title: "Tooth Extraction Procedure | What to Expect & Recovery",
    description:
      "Learn about the tooth extraction procedure, from preparation to recovery. Understand what to expect and how to heal properly.",
  },
  "/treatments/dental-cleaning-procedure": {
    title: "Dental Cleaning Procedure | What Happens & Why It Matters",
    description:
      "Learn what happens during a dental cleaning, why regular cleanings matter, and the difference between regular and deep cleaning.",
  },
  "/treatments/veneers-procedure": {
    title: "Dental Veneers Procedure | Process, Types & Results",
    description:
      "Learn about the dental veneers procedure, from consultation to final placement. Understand types, costs, and expected results.",
  },
  "/treatments/dentures-treatment": {
    title: "Dentures Treatment Guide | Types, Fitting & Care",
    description:
      "Everything you need to know about dentures: types available, the fitting process, adjustment period, and daily care tips.",
  },

  // ─── Comparison pages ──────────────────────────────────────────────
  "/comparisons": {
    title: "Dental Comparisons | Side-by-Side Treatment Guides",
    description:
      "Compare popular dental treatments side by side. Braces vs Invisalign, implants vs dentures, crowns vs veneers, and more.",
  },
  "/comparisons/braces-vs-invisalign": {
    title: "Braces vs Invisalign | Cost, Comfort & Results Compared",
    description:
      "Compare braces and Invisalign side by side. See the differences in cost, comfort, treatment time, and results to make the right choice.",
  },
  "/comparisons/dental-implants-vs-dentures": {
    title: "Dental Implants vs Dentures | Which Is Right for You?",
    description:
      "Compare dental implants and dentures. Understand the pros, cons, costs, and who is the best candidate for each option.",
  },
  "/comparisons/crown-vs-veneer": {
    title: "Crown vs Veneer | Differences, Cost & Which to Choose",
    description:
      "Compare dental crowns and veneers. Learn the key differences in purpose, cost, durability, and which option is right for your situation.",
  },
  "/comparisons/electric-vs-manual-toothbrush": {
    title: "Electric vs Manual Toothbrush | Which Cleans Better?",
    description:
      "Compare electric and manual toothbrushes. See which cleans better, the cost difference, and which dentists recommend.",
  },
  "/comparisons/fluoride-vs-fluoride-free-toothpaste": {
    title: "Fluoride vs Fluoride-Free Toothpaste | Which Is Better?",
    description:
      "Compare fluoride and fluoride-free toothpaste. Understand the science, benefits, risks, and which is right for you.",
  },
  "/comparisons/veneers-vs-crowns": {
    title: "Veneers vs Crowns | Differences, Cost & Which Is Right for You",
    description:
      "Compare dental veneers and crowns side by side. Learn the differences in cost, durability, appearance, and which option suits your needs.",
  },

  // ─── Life Stages pages ─────────────────────────────────────────────
  "/life-stages": {
    title: "Dental Care by Life Stage | Baby to Senior Guide",
    description:
      "Dental care needs change as you age. Browse our life-stage guides for babies, children, teens, pregnant women, and seniors.",
  },
  "/life-stages/baby-teething-guide": {
    title: "Baby Teething Guide | Timeline, Symptoms & Relief",
    description:
      "Everything parents need to know about baby teething: when teeth come in, common symptoms, and safe ways to soothe your baby's pain.",
  },
  "/life-stages/childrens-dental-health": {
    title: "Children's Dental Health | Guide for Parents",
    description:
      "A parent's guide to children's dental health. Learn about first dental visits, cavity prevention, and building healthy habits early.",
  },
  "/life-stages/teen-braces-guide": {
    title: "Teen Braces Guide | What Parents & Teens Need to Know",
    description:
      "Everything teens and parents need to know about braces: types, timeline, cost, and tips for making the experience easier.",
  },
  "/life-stages/pregnancy-dental-care": {
    title: "Pregnancy Dental Care | Safe Treatments & Tips",
    description:
      "Dental care during pregnancy is important for both mom and baby. Learn which treatments are safe and how to maintain oral health.",
  },
  "/life-stages/senior-dental-care": {
    title: "Senior Dental Care | Oral Health Tips for Older Adults",
    description:
      "Dental care needs change as you age. Learn about common senior dental issues, denture care, and maintaining oral health in your golden years.",
  },

  // ─── Dental Emergency pages ────────────────────────────────────────
  "/dental-emergencies": {
    title: "Dental Emergencies | What to Do & When to Get Help",
    description:
      "Know what to do in a dental emergency. Quick guides for knocked-out teeth, broken teeth, severe toothaches, and dental abscesses.",
  },
  "/dental-emergencies/knocked-out-tooth": {
    title: "Knocked Out Tooth Guide: What To Do In The First 30 Minutes",
    description:
      "Knocked out a tooth? Act fast. Follow these emergency steps to save your tooth and get the best chance of successful reimplantation.",
  },
  "/dental-emergencies/dental-emergency-guide": {
    title: "Dental Emergency Guide | When to Go to the ER vs Dentist",
    description:
      "Not sure if it's a dental emergency? Learn when to go to the ER, when to call your dentist, and what to do while you wait.",
  },
  "/dental-emergencies/broken-tooth": {
    title: "Broken Tooth | Emergency Care & Treatment Options",
    description:
      "Broke a tooth? Learn what to do immediately, how to manage pain, and what treatment options are available to fix your broken tooth.",
  },
  "/dental-emergencies/severe-toothache": {
    title: "Severe Toothache | Emergency Relief & When to See a Dentist",
    description:
      "Dealing with a severe toothache? Get emergency relief tips and learn when a toothache means you need to see a dentist right away.",
  },
  "/dental-emergencies/dental-abscess": {
    title: "Dental Abscess Emergency | Signs You Need Immediate Care",
    description:
      "A dental abscess can be dangerous. Learn the warning signs that you need immediate care and what to do before you reach the dentist.",
  },

  // ─── Lifestyle pages ───────────────────────────────────────────────
  "/lifestyle": {
    title: "Lifestyle & Oral Health | How Habits Affect Your Teeth",
    description:
      "Learn how lifestyle choices like smoking, diet, diabetes, and sports affect your oral health. Practical tips for protecting your smile.",
  },
  "/lifestyle/smoking-and-oral-health": {
    title: "Smoking & Oral Health | How Tobacco Damages Your Mouth",
    description:
      "Learn how smoking and tobacco use damage your oral health, from stained teeth to gum disease and oral cancer. Tips for quitting.",
  },
  "/lifestyle/diabetes-and-dental-care": {
    title: "Diabetes & Dental Care | Managing Oral Health with Diabetes",
    description:
      "Diabetes affects your oral health. Learn the connection between diabetes and dental problems, and how to manage both effectively.",
  },
  "/lifestyle/diet-and-teeth": {
    title: "Diet & Your Teeth | Foods That Help & Hurt Oral Health",
    description:
      "What you eat affects your teeth. Learn which foods strengthen enamel, which cause cavities, and how to build a tooth-friendly diet.",
  },
  "/lifestyle/sports-mouthguards": {
    title: "Sports Mouthguards | Protecting Your Teeth During Sports",
    description:
      "Protect your teeth during sports with the right mouthguard. Learn about types, fitting, and why every athlete needs one.",
  },
  "/lifestyle/oral-piercing-risks": {
    title: "Oral Piercing Risks | How Piercings Affect Dental Health",
    description:
      "Thinking about a tongue or lip piercing? Learn about the dental risks including chipped teeth, gum damage, and infection.",
  },

  // ─── Hub landing pages ─────────────────────────────────────────────
  "/oral-health-hub/affordability": {
    title: "Affordable Dental Care Hub | Save on Dental Costs",
    description:
      "Explore resources for affordable dental care. Find tips on saving money, insurance alternatives, and low-cost dental options.",
  },
  "/oral-health-hub/second-opinion": {
    title: "Dental Second Opinion Hub | Get Clarity on Your Diagnosis",
    description:
      "Not sure about your dental diagnosis? Browse our second opinion resources to understand your options and make informed decisions.",
  },
  "/oral-health-hub/prevention": {
    title: "Dental Prevention Hub | Keep Your Smile Healthy",
    description:
      "Prevention is the best dental care. Browse guides on brushing, flossing, diet, and habits that keep your teeth and gums healthy.",
  },
  "/oral-health-hub/conditions": {
    title: "Dental Conditions Hub | Understand Your Oral Health Issues",
    description:
      "Browse common dental conditions with clear explanations, symptoms, and treatment options. Understand what's happening in your mouth.",
  },
  "/oral-health-hub/symptoms": {
    title: "Dental Symptoms Hub | Identify What's Wrong",
    description:
      "Experiencing dental symptoms? Browse our symptom guides to understand what might be causing your discomfort and when to see a dentist.",
  },
  // ─── Additional pages missing from original map ───────────────────
  "/symptoms/headache": {
    title: "Dental Headaches: Are Your Teeth Causing Head Pain?",
    description:
      "Dental headaches: are your teeth causing head pain? Discover common dental issues like grinding, TMJ, or infections that may be behind your headaches.",
  },
  "/hub": {
    title: "Oral Health Hub | DentaSmart",
    description:
      "Browse dental health articles, guides, and resources organized by topic. From symptoms to costs, get clear answers about your oral health.",
  },
  "/hub/symptoms": {
    title: "Dental Symptoms Explained | DentaSmart Oral Health Hub",
    description:
      "Understand what your dental symptoms mean. From tooth pain to sensitivity, get clear answers about common oral health issues.",
  },
  "/hub/gums": {
    title: "Gum Health Guide | DentaSmart Oral Health Hub",
    description:
      "Learn about gum health, bleeding gums, gum recession, and gum disease. Simple explanations and steps to protect your gums.",
  },
  "/hub/cavities": {
    title: "Cavity & Tooth Decay Guide | DentaSmart Oral Health Hub",
    description:
      "Everything you need to know about cavities, tooth decay, and dental fillings. Spot the signs early and protect your teeth.",
  },
  "/hub/xrays": {
    title: "Dental X-Ray Guide | DentaSmart Oral Health Hub",
    description:
      "Understand your dental X-rays. Learn what dentists look for, what findings mean, and how AI can help you read your own X-rays.",
  },
  "/hub/costs": {
    title: "Dental Costs & Savings Guide | DentaSmart Oral Health Hub",
    description:
      "Understand dental treatment costs, insurance options, and ways to save money. Make informed decisions about your oral health spending.",
  },
  "/oral-health-hub/black-line-on-tooth": {
    title: "Black Line on Tooth | Causes & Treatment | DentaSmart",
    description:
      "Learn the causes, symptoms, and solutions for the black line on tooth. Expert tips from DentaSmart's Oral Health Hub to maintain your dental health.",
  },
  "/oral-health-hub/gum-boil": {
    title: "Gum Boil | Causes & Treatment | DentaSmart",
    description:
      "Learn about gum boils, causes, symptoms, and treatments to maintain healthy gums. DentaSmart's Oral Health Hub provides expert dental insights.",
  },
  "/oral-health-hub/loose-tooth-adult": {
    title: "Loose Tooth in Adults | Causes & What to Do | DentaSmart",
    description:
      "Worried about a loose tooth as an adult? Discover causes, treatment options, and when to see a dentist for loose teeth.",
  },
  "/oral-health-hub/mouth-ulcer-not-healing": {
    title: "Mouth Ulcer Not Healing | When to Worry | DentaSmart",
    description:
      "Is your mouth ulcer not healing? Learn when a persistent sore needs attention and what conditions may cause slow healing.",
  },
  "/oral-health-hub/white-spots-on-teeth": {
    title: "White Spots on Teeth | Causes & Removal | DentaSmart",
    description:
      "Notice white spots on your teeth? Find out what causes them, prevention tips, and effective treatment options available.",
  },
  // Literal trailing-slash keys keep the existing prerender canonical builder correct.
  // Values mirror shared/usBenefits.ts US_PAGES; no imported expressions in this object.
  "/us/": {"title": "Dental Benefits Plan | Better Teeth. Lower Costs. | DentaSmart", "description": "Check your teeth at home, get a second opinion and save at 90,000+ dentists nationwide. Plans start at $15 a month with or without dental insurance.", "canonical": "https://dentasmart.ai/us/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/benefit-plan/": {"title": "Dental Benefits Plan | A Better Alternative to Dental Insurance | DentaSmart", "description": "Your Personal AI Dentist and discounted dental care in one U.S. membership.", "canonical": "https://dentasmart.ai/us/benefit-plan/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/pricing/": {"title": "Dental Benefits Plan and Personal AI Dentist pricing | DentaSmart", "description": "Compare Dental Benefits Plans with network discounts and Personal AI Dentist plans available in the app and through your web profile. See sample dental fees.", "canonical": "https://dentasmart.ai/us/pricing/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/find-a-dentist/": {"title": "Find a participating dentist | DentaSmart", "description": "Check participating dentists and confirm fees before joining.", "canonical": "https://dentasmart.ai/us/find-a-dentist/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/how-it-works/": {"title": "How DentaSmart works | DentaSmart", "description": "Choose a Dental Benefits Plan, review the total and enroll. Learn how to use your membership.", "canonical": "https://dentasmart.ai/us/how-it-works/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/faqs/": {"title": "FAQs | DentaSmart", "description": "Find answers about Personal AI Dentist plans, app and web access, dental discounts, membership and billing.", "canonical": "https://dentasmart.ai/us/faqs/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/download/": {"title": "Download the app | DentaSmart", "description": "Get DentaSmart for iOS or Android, or start a Free Quick Check through your web profile.", "canonical": "https://dentasmart.ai/us/download/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/dental-discount-plan-vs-insurance/": {"title": "Dental discount plan vs. insurance | DentaSmart", "description": "Compare how discount membership and dental insurance handle costs.", "canonical": "https://dentasmart.ai/us/dental-discount-plan-vs-insurance/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/affordable-dental-care/": {"title": "Affordable dental care | DentaSmart", "description": "Get a second look at proposed dental treatment and compare confirmed fees.", "canonical": "https://dentasmart.ai/us/affordable-dental-care/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/join/": {"title": "Join the Benefits Plan | DentaSmart", "description": "Review your plan and continue securely to your DentaSmart account.", "canonical": "https://dentasmart.ai/us/join/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/partners/": {"title": "U.S. partnerships | DentaSmart", "description": "Explore DentaSmart partnerships for brokers, consultants, dental practices and DSOs.", "canonical": "https://dentasmart.ai/us/partners/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/partners/businesses-organizations/": {
    title: "Dental Benefits for Businesses & Organizations | DentaSmart",
    description: "Discuss dental benefits for U.S. employers, self-funded groups, associations and unions. Review contribution options and a measured pilot before rollout.",
    canonical: "https://dentasmart.ai/us/partners/businesses-organizations/",
  },
  "/us/partners/brokers-consultants/": {"title": "Brokers and consultants | DentaSmart", "description": "Evaluate DentaSmart as a dental benefit for your clients.", "canonical": "https://dentasmart.ai/us/partners/brokers-consultants/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/partners/dentists-dsos/": {"title": "Dentists and DSOs | DentaSmart", "description": "Explore DentaSmart partnerships for dental clinics and DSOs.", "canonical": "https://dentasmart.ai/us/partners/dentists-dsos/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/compare-dental-costs/": {"title": "Compare dental costs | DentaSmart", "description": "Compare household premiums, dental care costs and employer contributions with individual and family DentaSmart plans.", "canonical": "https://dentasmart.ai/us/compare-dental-costs/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
  "/us/partners/businesses-organizations/employers/": {
    title: "Employee Dental Benefits for Employers and Businesses",
    description: "Explore dental support for businesses with 1–19 or 20–200 employees. Discuss a first dental benefit, app support alongside insurance and employer contributions.",
    canonical: "https://dentasmart.ai/us/partners/businesses-organizations/employers/",
  },
  "/us/partners/businesses-organizations/self-funded-employers/": {
    title: "Dental Benefit Pilots for Self-Funded Employers",
    description: "Discuss a measured DentaSmart pilot for a self-funded dental plan, with an agreed claims baseline, TPA responsibilities and aggregate measures before launch.",
    canonical: "https://dentasmart.ai/us/partners/businesses-organizations/self-funded-employers/",
  },
  "/us/partners/businesses-organizations/associations/": {
    title: "Voluntary Dental Member Benefits for Associations",
    description: "Explore a voluntary dental offering for association members. Discuss member locations, app support, payment, enrollment and your association’s communication role.",
    canonical: "https://dentasmart.ai/us/partners/businesses-organizations/associations/",
  },
  "/us/partners/businesses-organizations/unions/": {
    title: "Voluntary Dental Benefits for Union Members",
    description: "Discuss a voluntary union member dental offering, with app support, a U.S. discount network and clear responsibilities alongside existing benefits.",
    canonical: "https://dentasmart.ai/us/partners/businesses-organizations/unions/",
  },
  "/us/partners/brokers-consultants/brokers/": {"title": "Brokers | DentaSmart", "description": "Compare the group\u2019s current benefits, member locations and dental needs before recommending a membership.", "canonical": "https://dentasmart.ai/us/partners/brokers-consultants/brokers/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/partners/brokers-consultants/consultants/": {"title": "Consultants | DentaSmart", "description": "Help clients compare membership costs, provider access and how employees use their benefits.", "canonical": "https://dentasmart.ai/us/partners/brokers-consultants/consultants/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/partners/dentists-dsos/dental-clinics/": {"title": "Independent dental clinics | DentaSmart", "description": "Help patients understand their treatment options and compare estimates when insurance leaves a balance.", "canonical": "https://dentasmart.ai/us/partners/dentists-dsos/dental-clinics/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/partners/dentists-dsos/dsos/": {"title": "Dental support organizations | DentaSmart", "description": "Help teams explain estimates, insurance limits and proposed treatment across participating practices.", "canonical": "https://dentasmart.ai/us/partners/dentists-dsos/dsos/", "ogImage": "https://dentasmart.ai/us/assets/dentist-visit.webp"},
  "/us/organizations/": {"title": "Dental benefits for organizations | DentaSmart", "description": "Explore group dental benefits for employers, self-funded employers, associations and unions.", "canonical": "https://dentasmart.ai/us/organizations/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/organizations/associations/": {"title": "Associations | DentaSmart", "description": "Give members a way to compare prices when they reach an insurance limit.", "canonical": "https://dentasmart.ai/us/organizations/associations/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/organizations/employers/": {"title": "Employers | DentaSmart", "description": "Offer a first dental benefit or add at-home checks and second opinions to your current plan.", "canonical": "https://dentasmart.ai/us/organizations/employers/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/organizations/self-funded-employers/": {"title": "Self-funded employers | DentaSmart", "description": "Run a pilot and compare participation and claims with your current plan.", "canonical": "https://dentasmart.ai/us/organizations/self-funded-employers/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/organizations/unions/": {"title": "Unions | DentaSmart", "description": "Offer members treatment reviews and discounted dental fees through a voluntary or sponsored plan.", "canonical": "https://dentasmart.ai/us/organizations/unions/", "ogImage": "https://dentasmart.ai/us/assets/team.webp"},
  "/us/personal-ai-dentist/": {"title": "Your Personal AI Dentist | DentaSmart", "description": "Explore Quick Check, Complete Oral Health Checkup and Treatment Plan Review in the DentaSmart app or through your web profile.", "canonical": "https://dentasmart.ai/us/personal-ai-dentist/", "ogImage": "https://dentasmart.ai/us/assets/couple.webp"},
};

// Runtime/audit registries use the same slashless keys as shared/routes.ts.
// Prerender evaluates only the literal above, so it retains canonical trailing slashes.
for (const path of Object.keys(staticMeta)) {
  if (path.startsWith("/us/") && path.endsWith("/")) {
    staticMeta[path.slice(0, -1)] = staticMeta[path];
    delete staticMeta[path];
  }
}

// ─── Dynamic meta resolution ─────────────────────────────────────────
// Blog posts stored in the database need a DB lookup.
// Cache results for 1 hour to avoid per-request queries.
let blogMetaCache: Map<string, MetaInfo> = new Map();
let blogMetaCacheTime = 0;
const BLOG_META_CACHE_TTL = 60 * 60 * 1000; // 1 hour

export function normalizeBlogCanonical(canonicalUrl: unknown, slug: string): string {
  const fallback = `${BASE_URL}/oral-health-hub/${slug}/`;
  if (typeof canonicalUrl !== "string" || canonicalUrl.trim().length === 0) {
    return fallback;
  }

  const rawCanonical = canonicalUrl.trim();
  try {
    const url = new URL(rawCanonical);
    const isDentaSmartCanonical =
      url.protocol === "https:" &&
      (url.hostname === "dentasmart.ai" || url.hostname === "www.dentasmart.ai");
    if (!isDentaSmartCanonical) {
      return rawCanonical;
    }

    url.hostname = "dentasmart.ai";
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/`;
    return url.toString();
  } catch {
    return rawCanonical;
  }
}

async function refreshBlogMetaCache(): Promise<void> {
  try {
    const result = await listBlogPosts({ publishedOnly: true, limit: 1000 });
    const newCache = new Map<string, MetaInfo>();
    for (const post of result.posts) {
      const path = `/oral-health-hub/${post.slug}`;
      const canonical = normalizeBlogCanonical((post as any).canonicalUrl, post.slug);
      newCache.set(path, {
        title: (post as any).metaTitle || post.title || "DentaSmart | Oral Health Hub",
        description:
          (post as any).metaDescription ||
          `Read about ${post.title} on DentaSmart's Oral Health Hub. Expert dental health information and guidance.`,
        canonical,
      });
    }
    blogMetaCache = newCache;
    blogMetaCacheTime = Date.now();
  } catch (e) {
    console.error("[MetaTags] Failed to refresh blog meta cache:", e);
  }
}

// ─── Page meta override cache ─────────────────────────────────────────────────
// DB overrides take precedence over hardcoded staticMeta.
// TTL is 1 hour  -  matching blogMetaCache. Primary invalidation is explicit
// clearPageOverrideCache() called synchronously on every admin save.
type OverrideEntry = { metaTitle: string | null; metaDesc: string | null; canonical: string | null };
let pageOverrideCache: Map<string, OverrideEntry> = new Map();
let pageOverrideCacheTime = 0;
const PAGE_OVERRIDE_CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function refreshPageOverrideCache(): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    const rows = await db.select().from(pageMetaOverrides);
    const newCache = new Map<string, OverrideEntry>();
    for (const row of rows) {
      newCache.set(row.path, {
        metaTitle: row.metaTitle ?? null,
        metaDesc:  row.metaDesc  ?? null,
        canonical: row.canonical ?? null,
      });
    }
    pageOverrideCache = newCache;
    pageOverrideCacheTime = Date.now();
  } catch (e) {
    console.error("[MetaTags] Failed to refresh page override cache:", e);
  }
}

/**
 * Called by pagesRouter after every upsert/delete.
 * Clears synchronously so the next resolveMetaTags call re-queries the DB immediately.
 */
export function clearPageOverrideCache(): void {
  pageOverrideCache = new Map();
  pageOverrideCacheTime = 0;
}

/**
 * Return a snapshot of all static meta entries.
 * Used by pagesRouter to audit SEO coverage across all static pages.
 */
export function getStaticMetaSnapshot(): Record<string, MetaInfo> {
  return staticMeta;
}

/**
 * Returns the current DB override for a path, or null if none exists.
 * Used by pagesRouter.listPages to pre-populate the edit modal.
 */
export async function getPageOverride(path: string): Promise<OverrideEntry | null> {
  if (Date.now() - pageOverrideCacheTime > PAGE_OVERRIDE_CACHE_TTL) {
    await refreshPageOverrideCache();
  }
  return pageOverrideCache.get(path) ?? null;
}

/**
 * Resolve the correct <title>, <meta description>, and canonical URL for a given URL path.
 * Returns null if no specific meta is found (will use index.html defaults).
 */
export async function resolveMetaTags(urlPath: string): Promise<MetaInfo | null> {
  const cleanPath = urlPath.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  // Canonical uses trailing slash for non-root paths to match infrastructure behavior
  const canonicalPath = cleanPath === "/" ? "/" : `${cleanPath}/`;

  const utilityNoindexMeta = getUtilityNoindexMeta(cleanPath);
  if (utilityNoindexMeta) return utilityNoindexMeta;

  // The isolated U.S. staging island is source-controlled, never CMS/DB-backed.
  // A boundary match alone is not a known page and must not synthesize metadata.
  if (cleanPath === "/us" || cleanPath.startsWith("/us/")) {
    const redesign = getUsRedesignPage(cleanPath);
    if (redesign) return {title: redesign.title, description: redesign.description, canonical: redesign.canonical, ogImage: redesign.ogImage};
    const usStaticHit = staticMeta[cleanPath];
    return usStaticHit ? { ...usStaticHit } : null;
  }

  // 0. DB override  -  admin-managed, takes precedence over staticMeta
  if (Date.now() - pageOverrideCacheTime > PAGE_OVERRIDE_CACHE_TTL) {
    await refreshPageOverrideCache();
  }
  const override = pageOverrideCache.get(cleanPath);
  if (override) {
    return {
      title:       override.metaTitle ?? staticMeta[cleanPath]?.title ?? "DentaSmart",
      description: override.metaDesc  ?? staticMeta[cleanPath]?.description ?? "",
      canonical:   override.canonical ?? `${BASE_URL}${canonicalPath}`,
    };
  }

  // 1. Check static pages first (instant, no DB)
  const staticHit = staticMeta[cleanPath];
  if (staticHit) return { ...staticHit, canonical: `${BASE_URL}${canonicalPath}` };

  // 2. Check blog posts (cached DB lookup)
  if (cleanPath.startsWith("/oral-health-hub/")) {
    if (Date.now() - blogMetaCacheTime > BLOG_META_CACHE_TTL) {
      await refreshBlogMetaCache();
    }
    const blogHit = blogMetaCache.get(cleanPath);
    if (blogHit) return { ...blogHit, canonical: blogHit.canonical ?? `${BASE_URL}${canonicalPath}` };

    // Cache miss  -  fall back to direct DB lookup (handles cold start and stale cache)
    const slug = cleanPath.replace("/oral-health-hub/", "");
    if (slug) {
      const post = await getBlogPostBySlug(slug);
      if (post) {
        const canonical = normalizeBlogCanonical((post as any).canonicalUrl, post.slug);
        return {
          title: (post as any).metaTitle || post.title || "DentaSmart | Oral Health Hub",
          description: (post as any).metaDescription || "",
          canonical,
        };
      }
    }
  }

  // 3. No match  -  return null (index.html defaults will be used)
  return null;
}

/**
 * Inject resolved meta tags into the HTML template string.
 *
 * Strategy: index.html uses unique placeholder strings (__PAGE_TITLE__, __PAGE_DESCRIPTION__,
 * __PAGE_CANONICAL__) instead of real values. The server replaces these placeholders with
 * per-page values using simple string replacement  -  completely immune to Vite build
 * transformations that may change tag formats (e.g., /> vs >).
 *
 * Fallback: If placeholders are not found (e.g., old built index.html), falls back to
 * regex-based replacement that handles both /> and > tag endings.
 */
export function injectMetaTags(html: string, meta: MetaInfo): string {
  if (meta.canonical && isTrackingRestrictedPath(new URL(meta.canonical).pathname)) {
    html = html.replace("</head>", '<meta name="referrer" content="no-referrer" /></head>');
  }
  const regionalPage = meta.canonical?.startsWith(`${BASE_URL}/us`)
    ? getUsRedesignPage(meta.canonical.slice(BASE_URL.length)) : undefined;
  const title = escapeHtml(regionalPage ? meta.title : formatPageTitle(meta.title));
  const desc = escapeHtml(meta.description);
  const omitCanonical = meta.canonical === null;
  const canonicalUrl = meta.canonical ? escapeHtml(meta.canonical) : "https://dentasmart.ai/";

  const injectRobots = (source: string) => {
    if (!meta.robots) return source;
    const robots = `<meta name="robots" content="${escapeHtml(meta.robots)}" />`;
    if (/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/.test(source)) {
      return source.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/, robots);
    }
    return source.replace("</head>", `    ${robots}\n  </head>`);
  };

  const injectSocialImage = (source: string) => {
    if (!meta.ogImage) return source;
    const image = escapeHtml(meta.ogImage);
    return source
      .replace(
        /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
        `<meta property="og:image" content="${image}" />`,
      )
      .replace(
        /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/,
        `<meta name="twitter:image" content="${image}" />`,
      );
  };

  const omitCanonicalTags = (source: string) => source
    .replace(/\s*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/, "")
    .replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, "");

  // ── Primary: placeholder-based replacement (format-agnostic) ──────────────
  // These placeholders are set in client/index.html and survive Vite builds unchanged.
  if (html.includes("__PAGE_TITLE__")) {
    html = html.split("__PAGE_TITLE__").join(title);
    html = html.split("__PAGE_DESCRIPTION__").join(desc);
    if (omitCanonical) {
      html = omitCanonicalTags(html);
    } else {
      html = html.split("__PAGE_CANONICAL__").join(canonicalUrl);
    }
    return injectRobots(injectSocialImage(html));
  }

  // ── Fallback: regex-based replacement (handles old built index.html) ──────
  // Handles both self-closing (/>) and non-self-closing (>) tag variants.

  // Replace <title>...</title>
  html = html.replace(
    /<title>[^<]*<\/title>/,
    `<title>${title}</title>`
  );

  // Replace <meta name="description" content="...">
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${desc}" />`
  );

  // Replace OG title
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${title}" />`
  );

  // Replace OG description
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${desc}" />`
  );

  // Replace OG URL and canonical link
  if (omitCanonical) {
    html = omitCanonicalTags(html);
  } else if (meta.canonical) {
    html = html.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${canonicalUrl}" />`
    );
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${canonicalUrl}" />`
    );
  }

  // Replace Twitter title
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${title}" />`
  );

  // Replace Twitter description
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${desc}" />`
  );
  return injectRobots(injectSocialImage(html));
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
