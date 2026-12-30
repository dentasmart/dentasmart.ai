import type { ContentSourceRef } from "./contentGovernance";
import { getPilotPriceInfo, renderPilotPriceInfo } from "./localCostPilot";

/** Route-owned public copy based on authoritative sources checked December 15, 2026.
 * Source verification is not clinical publication approval. No dental fee schedule.
 * Pure data: shared by the existing client owners and crawler-visible SSR.
 */
export interface EstimateGuideData {
  slug: string;
  procedureName: string;
  heroTitle: string;
  heroHighlight: string;
  metaTitle: string;
  metaDescription: string;
  primaryQuery: string;
  secondaryQueries: string[];
  answer: string;
  empathy: string;
  comparisonRows: { service: string; check: string }[];
  checklist: string[];
  sections: { heading: string; text: string }[];
  faqs: { question: string; answer: string }[];
  sources: ContentSourceRef[];
  relatedLinks: { href: string; title: string }[];
}

export const ESTIMATE_COMPARISON_TEXT = "Enter the amounts from your own itemized written estimates in the dental cost calculator. Match the same tooth or area, procedures, materials, visits and follow-up first. Keep insurance premiums or membership dues separate from the dentist’s bill. The calculator compares assumptions you enter; it does not verify fees, coverage or treatment suitability.";

export const TREATMENT_REVIEW_BOUNDARY = "DentaSmart Treatment Plan Review requires at least one valid mouth photo or supported X-ray. A treatment plan or quote is optional and insufficient alone. Licensed dentists review and approve AI-generated reports before delivery; chat replies are not individually dentist-reviewed. Use the report to prepare questions for your treating dentist. It does not provide a definitive diagnosis, treatment-necessity verdict or insurance coverage decision, and it does not replace an in-person examination.";

export const ESTIMATE_URGENT_SAFETY = "Do not delay urgent care for a price comparison or an app report. Seek emergency care for trouble breathing or swallowing, uncontrolled bleeding or major facial trauma. Contact a dentist promptly for facial swelling, severe pain or rapidly worsening symptoms.";

export const BENEFITS_ESTIMATE_BOUNDARY = "DentaSmart Benefits is a discount membership, not insurance. You pay the dentist directly. Confirm current office participation, written fees and the membership effective date before relying on a discount. Fees and savings vary, and discounts may not combine with insurance. U.S. Benefits is unavailable in Utah, Vermont and Washington. Standalone Treatment Plan Review includes no dental network access.";

export const ESTIMATE_RESOURCE_LINKS = [
  {
    "href": "/us/resources/",
    "title": "U.S. dental resources"
  },
  {
    "href": "/us/pricing/#sample-dental-fees",
    "title": "Illustrative sample dental fees"
  },
  {
    "href": "/us/compare-dental-costs/",
    "title": "Use your estimates in the cost calculator"
  }
];

export const targetedCostGuides: Record<string, EstimateGuideData> = {
  "dental-cleaning-cost": {
  "slug": "dental-cleaning-cost",
  "procedureName": "Dental Cleaning",
  "heroTitle": "Dental Cleaning Cost",
  "heroHighlight": "Without Insurance",
  "metaTitle": "Dental Cleaning Cost Without Insurance | DentaSmart",
  "metaDescription": "Compare routine and deep-cleaning estimates, included services and conditional insurance costs. Check national examples and Houston or Dallas care resources.",
  "primaryQuery": "how much does a dental cleaning cost without insurance",
  "secondaryQueries": [
    "routine cleaning quote",
    "deep cleaning estimate",
    "dental cleaning cash price"
  ],
  "answer": "There is no single cash price for a dental cleaning. Ask the office which cleaning service it proposes, the area covered and whether examination, X-rays and follow-up are billed separately. A routine cleaning and scaling and root planing are different services; compare matching written estimates rather than a low advertised starting price.",
  "empathy": "An appointment advertised as a cleaning can become hard to budget when the quote lists other services. You can ask the office to explain every line and payment option before agreeing to non-urgent care.",
  "comparisonRows": [
    {
      "service": "Type of cleaning",
      "check": "Confirm the full service name; do not compare routine cleaning with scaling and root planing."
    },
    {
      "service": "Area and visits",
      "check": "Check whether the amount is for one area, quadrant, visit or a complete proposed course of care."
    },
    {
      "service": "Exam, X-rays and additional care",
      "check": "Ask which services are included and which are billed separately."
    },
    {
      "service": "Payment and follow-up",
      "check": "Confirm the self-pay total, any follow-up fee and what may change."
    }
  ],
  "checklist": [
    "What cleaning service is proposed, and why?",
    "Which areas and visits does this price cover?",
    "Are the exam, X-rays or other services separate?",
    "What is my estimated insurance share, if I have a policy?",
    "What fees are due now and at later visits?"
  ],
  "sections": [
    {
      "heading": "Match the cleaning service before comparing prices",
      "text": "The ADA describes scaling and root planing as a deep cleaning below the gumline used to treat gum disease. A quote for it and a routine-cleaning quote describe different services. Ask your dentist to explain the proposed service and area. This price guide does not decide which treatment you need."
    },
    {
      "heading": "Check the insurance estimate, not a blanket coverage promise",
      "text": "Ask your insurer about the actual service, network status, frequency limits, deductible and remaining annual benefit. Request your expected share in writing. A pre-treatment estimate does not guarantee the final claim payment."
    },
    {
      "heading": "Ask local clinics about intake and the full bill",
      "text": "Dental-school and community clinics can have screening, referral or eligibility requirements. An initial appointment fee may leave later care separate. Use the Houston and Dallas guides to check official intake instructions, then request the full written estimate."
    }
  ],
  "faqs": [
    {
      "question": "Is the exam always included in a cleaning price?",
      "answer": "No. Ask the office to identify the examination, X-rays, cleaning and any other proposed services separately. The written quote should say what each amount includes."
    },
    {
      "question": "Does insurance always pay for a cleaning?",
      "answer": "No. The policy and actual service control the benefit. Check network requirements, frequency limits and any deductible or annual maximum with the insurer."
    },
    {
      "question": "Can DentaSmart decide whether I need a deep cleaning from a bill?",
      "answer": "No. A bill alone cannot establish treatment need. Treatment Plan Review requires a valid mouth photo or supported X-ray, with a quote optional. Licensed dentists approve the AI report before delivery; your treating dentist assesses your mouth and appropriate care."
    }
  ],
  "sources": [
    {
      "id": "cleaning-ada-20261230",
      "title": "Scaling and Root Planing | American Dental Association",
      "publisher": "American Dental Association",
      "url": "https://www.mouthhealthy.org/all-topics-a-z/scaling-and-root-planing",
      "sourceType": "professional_dental_organization",
      "verificationStatus": "verified",
      "publicDisplayAllowed": true,
      "accessedOn": "2026-12-30",
      "appliesTo": [
        "/dental-costs/dental-cleaning-cost/"
      ],
      "notes": "Describes scaling and root planing as a distinct service. Does not provide a local fee schedule or individual treatment recommendation."
    }
  ],
  "relatedLinks": [
    {
      "href": "/guides/how-to-read-dental-treatment-plan/",
      "title": "Read an itemized treatment plan"
    },
    {
      "href": "/guides/dental-insurance-annual-maximum/",
      "title": "Check your annual benefit limit"
    }
  ]
},
  "dental-crown-cost": {
    "slug": "dental-crown-cost",
    "procedureName": "Dental Crown",
    "heroTitle": "Dental Crown Cost",
    "heroHighlight": "Without Insurance",
    "metaTitle": "Dental Crown Cost Without Insurance | DentaSmart",
    "metaDescription": "Understand what affects a crown's self-pay cost, what a written estimate should include, and which questions to ask about a crown, filling or onlay.",
    "primaryQuery": "how much does a crown cost without insurance",
    "secondaryQueries": [
      "do I really need a crown",
      "dental crown self-pay estimate",
      "crown vs filling",
      "what is included in a dental crown quote",
      "second opinion before a dental crown"
    ],
    "answer": "Without insurance, ask the dental office for a written self-pay estimate covering the crown and any separately billed care. The total depends on the material, your tooth's treatment needs and what the office includes. A crown may strengthen a weak tooth or restore a broken one. Whether you need one depends on your dentist's assessment, including whether enough tooth remains to support a filling.",
    "empathy": "A crown recommendation can leave you weighing both the bill and the amount of treatment involved. It is reasonable to ask why the crown is recommended and what other options fit your tooth.",
    "comparisonRows": [
      {
        "service": "Crown and material",
        "check": "Confirm the tooth, material and full self-pay fee."
      },
      {
        "service": "Temporary and permanent crown",
        "check": "Ask whether both crowns, placement and laboratory work are included."
      },
      {
        "service": "Exam, imaging and related care",
        "check": "Identify any separate examination, imaging, buildup or other proposed service."
      },
      {
        "service": "Follow-up and changes",
        "check": "Ask which visits are included and what could change the total."
      }
    ],
    "checklist": [
      "Which tooth and crown material does this estimate cover?",
      "Are the temporary crown, laboratory work, placement and follow-up included?",
      "Are examination, imaging, a buildup or other proposed treatment separate?",
      "What findings or changes could increase the total?"
    ],
    "sections": [
      {
        "heading": "What your crown estimate should include",
        "text": "Delta Dental explains that a crown price generally includes materials, local anesthetic, laboratory work and the dentist's time. The temporary and permanent crown may be included. Ask the office to identify what is included and what is separate before comparing totals."
      },
      {
        "heading": "Why a dentist may recommend a crown",
        "text": "The ADA says a crown can strengthen a tooth with a large filling when too little tooth remains to hold that filling. It can also protect a weak tooth or restore one that is broken. Ask your dentist to show the finding behind the recommendation and explain how it affects the choice of restoration. A recommendation and its price alone do not establish what treatment your tooth needs."
      },
      {
        "heading": "Could a filling or onlay work instead?",
        "text": "Delta Dental lists a large filling or onlay as possible alternatives in some cases. The amount of damage or decay can limit those choices. An onlay covers part of a tooth; a crown covers the tooth more fully. Ask which alternatives are suitable for your tooth and what their tradeoffs are. Discuss the choice with your dentist rather than choosing from price alone."
      },
      {
        "heading": "Compare self-pay fees, discounts and insurance separately",
        "text": "Compare written estimates for the same tooth, material and services. Ask the office whether it offers a payment arrangement and request its terms in writing. If you have insurance, check the actual policy, deductible, waiting period and network status. Delta Dental says estimates do not guarantee benefits or payment. DentaSmart's Benefits Plan provides access to discounted fees at participating dentists. It is not insurance and does not pay claims. You pay the dentist directly."
      }
    ],
    "faqs": [
      {
        "question": "How can I find my crown cost without insurance?",
        "answer": "Request an itemized self-pay estimate from the dental office. Confirm the tooth, material, included services and any separate treatment. A general online estimate is not your office's quote, and the final amount may change if the treatment scope changes."
      },
      {
        "question": "Does a large filling mean I definitely need a crown?",
        "answer": "A large filling alone is not a definitive answer. The ADA says a crown can help when there is not enough remaining tooth to hold the filling. Ask your dentist what finding supports the recommendation and whether a filling or onlay is suitable."
      },
      {
        "question": "Should I get another opinion before agreeing to a crown?",
        "answer": "Another opinion may help when the reason for the crown or the alternatives remain unclear. Request your records and written plan so the next dentist can assess the same tooth. Ask your current dentist about timing before postponing care for that appointment."
      },
      {
        "question": "Will a pre-treatment insurance estimate guarantee my crown is covered?",
        "answer": "No. Delta Dental says estimates do not guarantee coverage or payment. Your policy terms and final claim processing control the benefit. Verify any deductible, waiting period, network requirement and applicable benefit limits with your insurer."
      },
      {
        "question": "Can DentaSmart review my crown quote by itself?",
        "answer": "No. Treatment Plan Review requires at least one valid mouth photo or supported X-ray. You may add a quote, but the quote alone is insufficient. AI reports receive licensed-dentist review and approval before delivery. The report helps prepare questions and does not definitively decide whether a crown is necessary."
      }
    ],
    "sources": [
      {
        "id": "crown-1-dental-crown-cost",
        "title": "Crowns | MouthHealthy, American Dental Association",
        "publisher": "American Dental Association, MouthHealthy",
        "url": "https://www.mouthhealthy.org/all-topics-a-z/crowns",
        "sourceType": "professional_dental_organization",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/dental-crown-cost/"
        ],
        "notes": "Explains general reasons a dentist may recommend a crown. Does not determine whether an individual tooth needs one."
      },
      {
        "id": "crown-2-dental-crown-cost",
        "title": "Understanding dental crown costs and insurance coverage | Delta Dental",
        "publisher": "Delta Dental",
        "url": "https://www.deltadental.com/protect-my-smile/procedures/dental-crowns/treatment-cost/",
        "sourceType": "commercial_health_reference",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/dental-crown-cost/"
        ],
        "notes": "Explains crown materials, included services, possible filling or onlay alternatives and plan-specific benefits. Its numeric fee estimates are not used here."
      }
    ],
    "relatedLinks": [
      {
        "href": "/guides/how-to-read-dental-treatment-plan/",
        "title": "Read and compare an itemized treatment plan"
      },
      {
        "href": "/guides/crowns-vs-fillings/",
        "title": "Questions about crowns and fillings"
      },
      {
        "href": "/guides/when-to-get-dental-second-opinion/",
        "title": "When to ask for another opinion"
      },
      {
        "href": "/dental-costs/root-canal-cost/",
        "title": "Root canal cost without insurance"
      }
    ]
  },
  "root-canal-cost": {
    "slug": "root-canal-cost",
    "procedureName": "Root Canal",
    "heroTitle": "Root Canal Cost",
    "heroHighlight": "Without Insurance",
    "metaTitle": "Root Canal Cost Without Insurance | DentaSmart",
    "metaDescription": "Understand a root canal estimate without insurance. Check the crown, ask why treatment is recommended, and explore lower-cost care options.",
    "primaryQuery": "root canal cost without insurance",
    "secondaryQueries": [
      "root canal and crown cost without insurance",
      "what is included in a root canal estimate",
      "why did my dentist recommend a root canal",
      "questions to ask before root canal treatment",
      "affordable root canal treatment without insurance"
    ],
    "answer": "There is no single out-of-pocket price for a root canal without insurance. Ask for a written estimate for the specific tooth that separates the exam, X-rays, root canal treatment and final filling or crown. Confirm what is included and what could change the total. To understand the recommendation, ask your dentist to explain the findings, whether the tooth can be restored, the alternatives and how soon care is needed.",
    "empathy": "A root canal recommendation can leave you trying to understand both the tooth problem and a bill you did not plan for. You can ask for a plain-language explanation and an itemized estimate before deciding on non-urgent care.",
    "comparisonRows": [
      {
        "service": "Exam and X-rays",
        "check": "Check the tooth number and each proposed evaluation charge."
      },
      {
        "service": "Root canal treatment",
        "check": "Name the treating provider and any separate specialist fee."
      },
      {
        "service": "Temporary work and final restoration",
        "check": "Separate temporary work from the permanent filling or crown; ask about any proposed post or buildup."
      },
      {
        "service": "Follow-up and changes",
        "check": "Confirm included visits, the self-pay total and possible additional services."
      }
    ],
    "checklist": [
      "Record the tooth number and the plain-language name of each proposed service.",
      "Separate the exam, X-rays, root canal, temporary work and final restoration.",
      "Ask whether a post, buildup or specialist visit is proposed and included.",
      "Confirm the self-pay total, follow-up charges and circumstances that could change the estimate.",
      "Compare estimates only after matching the tooth, procedures and included restoration."
    ],
    "sections": [
      {
        "heading": "Ask for the complete root canal estimate",
        "text": "Request a written estimate tied to the tooth being treated. A quote for the root canal may leave the final restoration outside that total. ADA guidance describes a temporary filling followed by a permanent filling or crown, with a post used in some cases. Ask the office to identify which steps apply to your tooth and whether a specialist will bill separately."
      },
      {
        "heading": "Understand why the dentist recommends treatment",
        "text": "The pulp contains nerves and blood vessels inside the tooth. ADA guidance explains that deep decay, cracks, repeated procedures or injury can affect this tissue, and a dentist may recommend root canal treatment to preserve a damaged or infected tooth. The treatment removes affected tissue, cleans the canals and seals them. A price quote cannot establish whether you need it; your dentist must assess your tooth and explain the findings."
      },
      {
        "heading": "Compare keeping the tooth with removing it",
        "text": "A crown can protect a tooth that remains after root canal treatment. Extraction removes the tooth. An implant or denture replaces a missing tooth; neither is the same service as a crown placed on your existing tooth. If extraction is a reasonable option, ask about the full plan afterward, including whether replacement is recommended, the visits and ongoing care. An extraction-only quote and a root-canal-plus-restoration quote describe different amounts of care."
      },
      {
        "heading": "Look for lower-cost care without assuming availability",
        "text": "NIDCR lists supervised dental school clinics, federally funded health centers and state or local programs as places to seek lower-cost dental care. Contact each provider to ask whether it offers root canal treatment, accepts new patients and can see you within the timeframe your dentist recommends. Health centers may offer income-based fees. These resources do not guarantee that a particular clinic provides the treatment you need."
      }
    ],
    "faqs": [
      {
        "question": "How much does a root canal cost without insurance?",
        "answer": "Your out-of-pocket cost depends on the specific treatment and the office's fees. Get an itemized self-pay estimate for the tooth and ask whether it includes the exam, X-rays, root canal and final filling or crown. This guide does not provide a dental fee schedule or a personalized quote."
      },
      {
        "question": "Does a root canal quote include the crown?",
        "answer": "Check the written estimate. Root canal treatment and the final restoration may appear as separate services. ADA guidance describes replacing the temporary filling with a permanent filling or crown. Ask which restoration is recommended for your tooth and whether its fee is included."
      },
      {
        "question": "How can I understand whether a root canal is recommended for my tooth?",
        "answer": "Ask your dentist to explain the pulp problem, show the examination or X-ray findings and discuss whether the tooth can be restored. Ask about reasonable alternatives and urgency. If the explanation remains unclear, another licensed dentist can assess the tooth; a quote or app report alone cannot settle necessity."
      },
      {
        "question": "Should I compare extraction with a root canal if money is tight?",
        "answer": "Ask whether extraction is a clinically reasonable option and what care would follow. Removing a tooth and preserving it are different treatment plans. If replacement is recommended, include that plan in the comparison. A crown on an existing tooth, an implant and a denture serve different roles."
      },
      {
        "question": "Can DentaSmart review my root canal quote without a photo or X-ray?",
        "answer": "No. Treatment Plan Review needs a valid mouth photo or supported dental X-ray. A quote is optional and insufficient alone. A licensed dentist reviews and approves the AI report before delivery, while chat replies are not individually reviewed. The report helps you prepare questions and does not replace an in-person assessment or decide coverage."
      }
    ],
    "sources": [
      {
        "id": "root-canal-1-root-canal-cost",
        "title": "Root Canals | MouthHealthy, American Dental Association",
        "publisher": "American Dental Association, MouthHealthy",
        "url": "https://www.mouthhealthy.org/all-topics-a-z/root-canals",
        "sourceType": "professional_dental_organization",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/root-canal-cost/"
        ],
        "notes": "Explains damaged or infected pulp, root canal steps and the later filling or crown. Does not diagnose a tooth or guarantee an outcome."
      },
      {
        "id": "root-canal-2-root-canal-cost",
        "title": "Finding Dental Care | National Institute of Dental and Craniofacial Research",
        "publisher": "National Institute of Dental and Craniofacial Research",
        "url": "https://www.nidcr.nih.gov/health-info/finding-dental-care",
        "sourceType": "government_public_health",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/root-canal-cost/"
        ],
        "notes": "Lists supervised dental-school clinics, health centers and local reduced-cost resources. Does not confirm any clinic’s services, eligibility or availability."
      }
    ],
    "relatedLinks": [
      {
        "href": "/guides/how-to-read-dental-treatment-plan/",
        "title": "Read and compare an itemized treatment plan"
      },
      {
        "href": "/guides/affordable-dental-care/",
        "title": "Ask about lower-cost dental care"
      },
      {
        "href": "/dental-costs/dental-crown-cost/",
        "title": "Check the crown estimate separately"
      },
      {
        "href": "/treatments/root-canal-procedure/",
        "title": "Understand root canal treatment steps"
      }
    ]
  },
  "dental-implant-cost": {
    "slug": "dental-implant-cost",
    "procedureName": "Dental Implant",
    "heroTitle": "Dental Implant Cost",
    "heroHighlight": "Without Insurance",
    "metaTitle": "Dental Implant Cost Without Insurance: Compare Options",
    "metaDescription": "Compare implants, bridges and dentures without insurance. Learn what an itemized estimate should include and where to ask about lower-cost dental care.",
    "primaryQuery": "dental implant cost without insurance",
    "secondaryQueries": [
      "dental bridge cost without insurance",
      "dentures cost without insurance",
      "dental implants vs bridges vs dentures",
      "what is included in a dental implant estimate",
      "affordable tooth replacement without insurance"
    ],
    "answer": "Without insurance, compare written estimates for an implant, a bridge and a removable denture that your dentist considers suitable. Ask each office to include the full treatment, temporary teeth and follow-up, rather than comparing an implant-post price with a complete replacement. Your mouth, the replacement design and any related procedures determine the estimate. Dental schools and community health centers are places to ask about lower-cost care, but confirm whether they offer the replacement you need.",
    "empathy": "A missing tooth can leave you choosing between a treatment you want and a bill you can manage. You can tell the dentist your budget and ask for suitable alternatives in writing before deciding.",
    "comparisonRows": [
      {
        "service": "Implant and replacement",
        "check": "Separate implant placement, any abutment or connector, and the final crown, bridge or denture."
      },
      {
        "service": "Evaluation and preparation",
        "check": "List examination, imaging and any proposed extraction or grafting."
      },
      {
        "service": "Temporary teeth and laboratory work",
        "check": "Ask about temporary teeth, laboratory work, anesthesia or sedation and separate provider fees."
      },
      {
        "service": "Follow-up and repair",
        "check": "Confirm follow-up, adjustments, repairs and payment timing."
      }
    ],
    "checklist": [
      "Examination and imaging, with the reason for each proposed image.",
      "Implant placement, any connector or abutment, and the final crown, bridge or denture.",
      "Extraction, grafting or other preparation, only if proposed for your case.",
      "Temporary teeth, laboratory work, anesthesia or sedation, and separate provider charges.",
      "Follow-up, denture adjustments or relining, repairs and payment timing."
    ],
    "sections": [
      {
        "heading": "Compare the replacement, not just the implant",
        "text": "An implant is a post placed surgically in the jaw to support replacement teeth. A single-tooth implant supports a crown. Implants can also support a bridge or denture, as ADA MouthHealthy explains. A traditional tooth-supported bridge uses nearby teeth for support. A conventional removable denture replaces some or all missing teeth and comes out for cleaning. These options differ in surgery, support, cleaning and fitting needs. A crown over an existing natural tooth restores that tooth; it does not replace a missing tooth on its own."
      },
      {
        "heading": "Ask for the complete uninsured estimate",
        "text": "An implant-post charge can leave out the visible replacement tooth and other parts of care. Ask the office to name each proposed service and explain which charges are separate. Compare estimates for the same tooth or area, replacement design and included care. Ask what could change the total and how the office will discuss changes with you."
      },
      {
        "heading": "Ask dental schools and health centers about available care",
        "text": "NIDCR lists supervised dental-school clinics and federally funded community health centers as places to look for lower-cost dental care. A health center may base charges on income. Ask whether the clinic offers implants, bridges or dentures, how it accepts patients and what fees apply. Reduced-cost care does not mean every replacement is available. NIDCR itself does not offer implants or financial assistance for dental treatment."
      },
      {
        "heading": "Separate the treatment bill from payment arrangements",
        "text": "Ask the office for its written self-pay estimate and any available payment arrangements. If you consider financing, review interest, fees and the total repayment amount. If you consider a dental discount membership, add membership dues to the participating dentist's treatment quote. A discount plan is not insurance and does not pay a claim. Adult Medicaid dental benefits vary by state; check the state program if you may qualify rather than assuming a particular replacement is covered."
      }
    ],
    "faqs": [
      {
        "question": "How much does a dental implant cost without insurance?",
        "answer": "Your dentist's itemized estimate is the useful price for your case. Ask whether it includes implant placement, any abutment or connector, the final crown, imaging, temporary teeth and follow-up. Confirm separate charges for any proposed extraction, grafting, sedation or specialist care. A post-only price and a complete replacement quote cover different work."
      },
      {
        "question": "Is a bridge or denture always cheaper than an implant?",
        "answer": "There is no reliable price order for every case. The replacement design, number of missing teeth, preparation and included care can change the estimate. Ask for suitable alternatives and compare their complete written quotes, cleaning needs and possible repairs. Your dentist can explain which options fit your mouth."
      },
      {
        "question": "Does an implant quote include the crown, bridge or denture?",
        "answer": "Ask the office to confirm this in writing. The implant is the support placed in the jaw. The crown, bridge or denture is the replacement attached to that support. ADA MouthHealthy describes these as parts of the implant treatment process, so a quote labeled only implant may not describe the complete replacement."
      },
      {
        "question": "Where can I look for lower-cost tooth replacement without insurance?",
        "answer": "NIDCR recommends asking supervised dental-school clinics and community health centers about lower-cost care. Confirm whether they offer the particular implant, bridge or denture you need and ask about eligibility and appointment availability. NIDCR does not provide implants or dental-treatment financial assistance."
      },
      {
        "question": "Can a DentaSmart review tell me which replacement I must get?",
        "answer": "Use Treatment Plan Review to understand submitted information and prepare questions, not to obtain a definitive treatment-necessity or coverage verdict. It requires a valid mouth photo or supported X-ray; a quote alone is insufficient. Licensed dentists review and approve AI reports before delivery. Your treating dentist must assess your mouth and discuss suitable options with you."
      }
    ],
    "sources": [
      {
        "id": "replacement-1-dental-implant-cost",
        "title": "Implants | MouthHealthy, American Dental Association",
        "publisher": "American Dental Association, MouthHealthy",
        "url": "https://www.mouthhealthy.org/all-topics-a-z/implants",
        "sourceType": "professional_dental_organization",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/dental-implant-cost/"
        ],
        "notes": "Explains implant posts and the crowns, bridges or dentures they support. Does not supply fees or determine individual suitability."
      },
      {
        "id": "replacement-2-dental-implant-cost",
        "title": "Finding Dental Care | National Institute of Dental and Craniofacial Research",
        "publisher": "National Institute of Dental and Craniofacial Research",
        "url": "https://www.nidcr.nih.gov/health-info/finding-dental-care",
        "sourceType": "government_public_health",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/dental-implant-cost/"
        ],
        "notes": "Lists supervised dental-school clinics, health centers and local reduced-cost resources. Does not confirm any clinic’s services, eligibility or availability."
      }
    ],
    "relatedLinks": [
      {
        "href": "/guides/how-to-read-dental-treatment-plan/",
        "title": "Read and compare an itemized treatment plan"
      },
      {
        "href": "/dental-costs/dentures-cost/",
        "title": "Dentures cost without insurance"
      },
      {
        "href": "/guides/affordable-dental-care/",
        "title": "Ask about lower-cost dental care"
      },
      {
        "href": "/treatments/dental-implant-procedure/",
        "title": "Understand implant treatment steps"
      }
    ]
  },
  "dentures-cost": {
    "slug": "dentures-cost",
    "procedureName": "Dentures",
    "heroTitle": "Dentures Cost",
    "heroHighlight": "Without Insurance",
    "metaTitle": "Dentures Cost Without Insurance | DentaSmart",
    "metaDescription": "Compare written denture estimates without insurance. Check the replacement design, included visits and related services, and ask about lower-cost care.",
    "primaryQuery": "how much do dentures cost without insurance",
    "secondaryQueries": [
      "dentures cost without insurance",
      "partial dentures self-pay estimate",
      "full dentures estimate",
      "implants vs dentures"
    ],
    "answer": "Without insurance, ask for an itemized self-pay estimate for the denture your dentist recommends. Confirm which teeth or arch it replaces, whether implants are involved, and whether the total includes temporary teeth, fitting visits and follow-up. List any proposed extractions or other preparation separately. Compare matching written plans; this guide does not provide a dental fee schedule or a personal quote.",
    "empathy": "A denture estimate can be hard to compare when one office includes follow-up and another lists it separately. Tell the dentist your budget and ask for suitable options in writing.",
    "comparisonRows": [
      {
        "service": "Denture design",
        "check": "Record the teeth or arch, partial or complete design, and whether implants are involved."
      },
      {
        "service": "Evaluation and preparation",
        "check": "List the exam, imaging and any proposed extraction or other preparation separately."
      },
      {
        "service": "Temporary teeth and fitting",
        "check": "Ask which temporary teeth, laboratory work and fitting visits are included."
      },
      {
        "service": "Follow-up and later care",
        "check": "Request written terms for adjustments, relining, repairs and replacement; do not assume they are included."
      }
    ],
    "checklist": [
      "Match the same teeth or arch and replacement design across estimates.",
      "Mark whether implants or separate providers are part of the plan.",
      "Separate proposed preparation from the denture fee.",
      "Check included visits, temporary teeth and follow-up.",
      "Ask what could change the total and when payment is due."
    ],
    "sections": [
      {
        "heading": "Clarify the proposed replacement",
        "text": "Ask whether the plan describes a partial or complete denture and whether implants are involved. ADA MouthHealthy explains that implants are posts placed in the jaw and can support a crown, bridge or denture. An implant-supported denture includes implant treatment as well as the replacement teeth. Ask your dentist to explain the proposed support and which alternatives fit your mouth."
      },
      {
        "heading": "Compare complete plans without assuming a price order",
        "text": "A denture quote and an implant-post quote can cover different work. Match the teeth or area, replacement design, temporary teeth, visits and follow-up before comparing totals. Ask which options your dentist considers suitable and what each requires. A lower total alone does not establish the right treatment."
      },
      {
        "heading": "Ask about lower-cost denture care",
        "text": "NIDCR lists supervised dental-school clinics, federally funded health centers and state or local programs as places to look for lower-cost dental care. Ask each clinic whether it offers the particular denture service you need, accepts new patients and can provide the necessary follow-up. Health centers may base fees on income. Availability and eligibility need confirmation; NIDCR itself does not provide dental-treatment financial assistance."
      },
      {
        "heading": "Keep payment terms separate from the treatment plan",
        "text": "Request the full self-pay estimate before comparing payment arrangements. Ask the office for the interest, fees and total repayment in writing. If you use a discount membership, compare dues plus the participating office’s written treatment fee. Adult Medicaid dental benefits vary by state; check the state program rather than assuming dentures are covered."
      }
    ],
    "faqs": [
      {
        "question": "How much do dentures cost without insurance?",
        "answer": "The useful price is the office’s itemized self-pay estimate for your proposed denture. Confirm the teeth or arch, design, included visits and any separate preparation. General online prices cannot establish your final bill."
      },
      {
        "question": "Does a denture estimate include extractions and follow-up?",
        "answer": "Ask the office to identify those services in writing. A complete comparison should list any proposed extractions, temporary teeth, fitting visits, adjustments and later repair terms. Do not assume a service is included because the quote lists a denture total."
      },
      {
        "question": "Are implant-supported dentures the same as an implant alone?",
        "answer": "No. ADA MouthHealthy explains that implants are posts placed in the jaw to support replacement teeth, which may include a denture. Ask whether the written plan includes both implant treatment and the denture, along with the other proposed services."
      },
      {
        "question": "Where can I ask about lower-cost dentures?",
        "answer": "NIDCR lists supervised dental-school clinics, community health centers and local programs as places to seek lower-cost care. Confirm that a clinic provides your proposed denture service, accepts you and offers the follow-up you need. Reduced-cost care is not a guarantee of availability."
      },
      {
        "question": "Can DentaSmart review a denture quote alone?",
        "answer": "No. Treatment Plan Review requires at least one valid mouth photo or supported X-ray; a quote is optional and insufficient alone. Licensed dentists review and approve AI reports before delivery. Use the report to prepare questions, not as a definitive diagnosis, treatment-necessity verdict or coverage decision."
      }
    ],
    "sources": [
{
      "id": "ada-dentures-20261215",
      "title": "Dentures | MouthHealthy, American Dental Association",
      "publisher": "American Dental Association",
      "url": "https://www.mouthhealthy.org/all-topics-a-z/dentures",
      "sourceType": "professional_dental_organization",
      "verificationStatus": "verified",
      "publicDisplayAllowed": true,
      "accessedOn": "2026-12-15",
      "appliesTo": [
            "/dental-costs/dentures-cost/"
      ],
      "notes": "Describes removable dentures, conventional and immediate designs, overdenture support and follow-up fitting. Does not establish individual suitability, timing or prices."
},
      {
        "id": "replacement-1-dentures-cost",
        "title": "Implants | MouthHealthy, American Dental Association",
        "publisher": "American Dental Association, MouthHealthy",
        "url": "https://www.mouthhealthy.org/all-topics-a-z/implants",
        "sourceType": "professional_dental_organization",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/dentures-cost/"
        ],
        "notes": "Explains implant posts and the crowns, bridges or dentures they support. Does not supply fees or determine individual suitability."
      },
      {
        "id": "replacement-2-dentures-cost",
        "title": "Finding Dental Care | National Institute of Dental and Craniofacial Research",
        "publisher": "National Institute of Dental and Craniofacial Research",
        "url": "https://www.nidcr.nih.gov/health-info/finding-dental-care",
        "sourceType": "government_public_health",
        "verificationStatus": "verified",
        "publicDisplayAllowed": true,
        "accessedOn": "2026-12-15",
        "appliesTo": [
          "/dental-costs/dentures-cost/"
        ],
        "notes": "Lists supervised dental-school clinics, health centers and local reduced-cost resources. Does not confirm any clinic’s services, eligibility or availability."
      }
    ],
    "relatedLinks": [
      {
        "href": "/guides/how-to-read-dental-treatment-plan/",
        "title": "Read and compare an itemized treatment plan"
      },
      {
        "href": "/dental-costs/dental-implant-cost/",
        "title": "Compare a complete implant estimate"
      },
      {
        "href": "/guides/affordable-dental-care/",
        "title": "Ask about lower-cost dental care"
      }
    ]
  }
};

export const quoteTreatmentPlanSources: ContentSourceRef[] = [
  {
    "id": "quote-1-how-to-read-dental-treatment-plan",
    "title": "Choosing the right dental plan for you | MouthHealthy, American Dental Association",
    "publisher": "American Dental Association, MouthHealthy",
    "url": "https://www.mouthhealthy.org/dental-care/choosing-the-right-dental-plan-for-you",
    "sourceType": "professional_dental_organization",
    "verificationStatus": "verified",
    "publicDisplayAllowed": true,
    "accessedOn": "2026-12-15",
    "appliesTo": [
      "/guides/how-to-read-dental-treatment-plan/"
    ],
    "notes": "Explains deductibles, coinsurance, benefit limits and exclusions. Does not give procedure fees or determine treatment necessity."
  },
  {
    "id": "quote-2-how-to-read-dental-treatment-plan",
    "title": "Pre-treatment Estimate | Delta Dental of Michigan",
    "publisher": "Delta Dental of Michigan",
    "url": "https://www.deltadentalmi.com/pre-treatment-estimate",
    "sourceType": "commercial_health_reference",
    "verificationStatus": "verified",
    "publicDisplayAllowed": true,
    "accessedOn": "2026-12-15",
    "appliesTo": [
      "/guides/how-to-read-dental-treatment-plan/"
    ],
    "notes": "Describes this insurer’s informational pre-treatment estimate and why it does not guarantee future benefits or payment. Your own policy controls."
  }
];

export const QUOTE_COMPARISON_WORKSHEET = {
  href: "/downloads/DentaSmart_Compare_Two_Dental_Quotes.pdf",
  filename: "DentaSmart_Compare_Two_Dental_Quotes.pdf",
  linkText: "Download the free two-quote worksheet (fillable PDF)",
  heading: "Compare two dental quotes",
  introduction: "Two totals can be hard to compare when the offices include different work. Use this blank worksheet to list what each quote includes.",
  example: "Does one quote include the temporary crown? Mark what each office includes before comparing totals.",
  privacy: "Keep your filled copy private. Save it on your own device or print it; do not send it through this page.",
  nextStep: "Then use the matching amounts from your estimates in the dental cost calculator.",
  calculatorHref: "/us/compare-dental-costs/",
  calculatorLinkText: "Use your estimates in the cost calculator",
} as const;

export const quoteTreatmentPlanGuide = {
  "slug": "how-to-read-dental-treatment-plan",
  "category": "affordability",
  "title": "How to Read a Dental Treatment Plan and Compare Quotes",
  "metaTitle": "How to Read a Dental Treatment Plan and Compare Quotes | DentaSmart",
  "metaDescription": "Dental estimate too expensive? Compare itemized quotes, included services, insurance assumptions and membership fees before choosing your next step.",
  "primaryKeyword": "how to read a dental treatment plan",
  "secondaryKeywords": [
    "dental estimate too expensive",
    "compare dental treatment quotes",
    "compare dental plan fees",
    "what is included in a dental estimate"
  ],
  "heroHeading": "How to Read a Dental Treatment Plan and Compare Quotes",
  "heroSubheading": "A large total can be hard to fit into your budget, especially when the estimate lists codes you do not recognize. You can ask for a plain-language explanation and a written breakdown before deciding on non-urgent care.",
  "introduction": "If your dental estimate feels too expensive, ask for an itemized written plan before comparing totals. Match the tooth or area, procedure, material and included visits across quotes. Separate the dentist's fee from estimated insurance payments and your expected share. Ask your dentist about clinically reasonable alternatives and timing. Confirm any plan or membership fee separately. A lower quote alone does not establish which treatment is appropriate.",
  "steps": [
  {
    "title": "Get and compare written treatment plans",
    "content": "Ask the office to connect each proposed service to a tooth or area and explain the finding behind it. Keep the dated estimate and ask what could change the total. If a line bundles several services, request their descriptions and fees separately.\n\nPlace the written quotes side by side. Check whether they cover the same tooth, procedure, material, visits and follow-up. Ask each dentist to explain any difference in recommendations or included services. If you need another clinical assessment, ask what records the reviewing dentist needs. Ask your treating dentist whether there is time to compare before starting care.",
    "tip": "Checklist: Tooth or area, procedure code and plain-language service name; Office fee, estimated plan payment and estimated patient share; Included imaging, temporary work, laboratory work and follow-up; Separate specialist charges and possible additional services; Estimate date, validity period and payment schedule. Checklist: Mark services included in only one quote; Ask whether clinically reasonable alternatives exist; Ask which items need prompt care and whether any can be phased; Ask what could change if treatment is delayed."
  },
  {
    "title": "Check insurance and membership costs separately",
    "content": "MouthHealthy explains that deductibles, coinsurance, annual limits, exclusions and frequency limits can affect dental costs. Ask your insurer how your specific procedure codes would be handled and confirm the dentist's network status. Ask whether a written pre-treatment estimate is available. Delta Dental of Michigan says its estimate reflects benefits available when issued and does not guarantee future payment. Your own policy and eligibility at treatment govern your benefits.\n\nCompare the cost of membership or insurance with the dentist's written fees for the same people and planned care. DentaSmart Benefits is a discount membership, not insurance. You pay the dentist directly. Actual fees, savings and participation vary, so verify the office's current participation, applicable fees and membership effective date before treatment. Confirm whether any discount can be used with your insurance rather than assuming both apply.",
    "tip": "Checklist: Current eligibility and benefit effective date; Remaining deductible and annual or lifetime benefit limit; Covered-service rules, exclusions and frequency limits; Any waiting period or lower-cost alternative benefit provision; Pending claims and assumptions used in the estimate. Checklist: Confirm who is included; check billing and commitment terms; verify availability, participation and the effective date; use written office fees; ask whether discounts combine with insurance."
  },
  {
    "title": "Use Treatment Plan Review to prepare questions",
    "content": "DentaSmart Treatment Plan Review requires at least one valid mouth photo or supported X-ray. A treatment plan or quote is optional and insufficient alone. Licensed dentists review and approve AI-generated reports before delivery; chat replies are not individually dentist-reviewed. Use the report to prepare questions for your treating dentist. It does not provide a definitive diagnosis, treatment-necessity verdict or insurance coverage decision, and it does not replace an in-person examination.",
    "tip": "Checklist: Prepare a valid mouth photo or supported X-ray; add the quote if available; list questions about recommendations, alternatives and timing; discuss the report with your treating dentist."
  }
],
  "commonMistakes": [
    {
      "mistake": "Comparing only the totals",
      "correction": "Match the same tooth or area, procedures, materials, visits and follow-up. Mark any services included in only one quote."
    },
    {
      "mistake": "Counting an insurance estimate as guaranteed payment",
      "correction": "Verify your policy and current eligibility. Delta Dental of Michigan says its pre-treatment estimate does not reserve future benefits or guarantee payment."
    },
    {
      "mistake": "Mixing membership dues with the dentist’s bill",
      "correction": "Keep dues or premiums separate, then compare the full cost for the same people and care using written fees."
    },
    {
      "mistake": "Delaying urgent care while comparing prices",
      "correction": "Do not delay urgent care for a price comparison or an app report. Seek emergency care for trouble breathing or swallowing, uncontrolled bleeding or major facial trauma. Contact a dentist promptly for facial swelling, severe pain or rapidly worsening symptoms."
    }
  ],
  "keyTakeaways": [
    "Tooth or area, procedure code and plain-language service name",
    "Office fee, estimated plan payment and estimated patient share",
    "Included imaging, temporary work, laboratory work and follow-up",
    "Separate specialist charges and possible additional services",
    "Estimate date, validity period and payment schedule"
  ],
  "faqs": [
    {
      "question": "What should I do if my dental estimate is too expensive?",
      "answer": "Ask for an itemized written plan and explain your budget concern. Ask what each service includes, which care needs prompt attention, and whether clinically reasonable alternatives or phasing are possible. Compare a second written quote on the same scope before deciding on non-urgent treatment."
    },
    {
      "question": "Why can two dental quotes have different totals?",
      "answer": "They may include different procedures, materials, visits, specialist services or follow-up. They may also use different office fees, network rates or insurance assumptions. Ask the offices to explain the differences line by line. Price alone does not settle the clinical recommendation."
    },
    {
      "question": "Does an insurance pre-treatment estimate guarantee what I will pay?",
      "answer": "No. Delta Dental of Michigan says its estimate is informational and does not reserve future benefits. Eligibility, remaining benefits, deductibles and plan provisions can affect final payment. Check your own insurer's rules and confirm the assumptions before treatment."
    },
    {
      "question": "How do I compare dental membership fees with insurance?",
      "answer": "Keep membership fees or insurance premiums separate from the dentist's expected charges. Compare the same people and care using written office fees and your actual insurance terms. DentaSmart Benefits provides discounts, not insurance payments. Verify participation, effective date and whether discounts can be combined with insurance."
    },
    {
      "question": "Can DentaSmart review only my dental quote?",
      "answer": "No. Treatment Plan Review requires a valid mouth photo or supported X-ray; a quote is optional and insufficient by itself. The standalone option covers one case without network benefits. AI reports are reviewed and approved by licensed dentists before delivery, while chat replies are not individually reviewed."
    }
  ],
  "relatedConditions": [],
  "relatedSymptoms": [],
  "relatedGuides": [
    {
      "slug": "when-to-get-dental-second-opinion",
      "title": "When to Get a Dental Second Opinion"
    },
    {
      "slug": "how-to-read-dental-eob",
      "title": "How to Read a Dental EOB"
    },
    {
      "slug": "dental-bill-higher-than-expected",
      "title": "When a Dental Bill Is Higher Than Expected"
    },
    {
      "slug": "affordable-dental-care",
      "title": "How to Find Affordable Dental Care"
    }
  ],
  "relatedResources": [
    {
      "href": "/us/resources/",
      "title": "U.S. dental resources"
    },
    {
      "href": "/us/pricing/#sample-dental-fees",
      "title": "Illustrative sample dental fees"
    },
    {
      "href": "/dental-costs/dental-crown-cost/",
      "title": "Crown cost without insurance"
    },
    {
      "href": "/dental-costs/root-canal-cost/",
      "title": "Root canal cost without insurance"
    },
    {
      "href": "/dental-costs/dental-implant-cost/",
      "title": "Implant cost without insurance"
    },
    {
      "href": "/dental-costs/dentures-cost/",
      "title": "Dentures cost without insurance"
    },
    {
      "href": "/us/dental-discount-plan-vs-insurance/",
      "title": "Discount membership vs insurance"
    }
  ],
  "sources": [
    {
      "organization": "American Dental Association, MouthHealthy",
      "title": "Choosing the right dental plan for you | MouthHealthy, American Dental Association",
      "url": "https://www.mouthhealthy.org/dental-care/choosing-the-right-dental-plan-for-you",
      "note": "Explains deductibles, coinsurance, benefit limits and exclusions. Does not give procedure fees or determine treatment necessity."
    },
    {
      "organization": "Delta Dental of Michigan",
      "title": "Pre-treatment Estimate | Delta Dental of Michigan",
      "url": "https://www.deltadentalmi.com/pre-treatment-estimate",
      "note": "Describes this insurer’s informational pre-treatment estimate and why it does not guarantee future benefits or payment. Your own policy controls."
    }
  ],
  "ctaHeading": "Prepare questions about your treatment plan",
  "ctaButton": "DentaSmart Review options"
};

export const RESOURCE_REVIEW_STEPS = [
  { title: "Start Treatment Plan Review", text: "Sign in and submit a valid mouth photo or supported X-ray. You may also attach your written estimate; an estimate alone is not enough.", image: "/us/assets/treatment-review.webp", alt: "DentaSmart Treatment Plan Review screen" },
  { title: "Read your reviewed report", text: "AI analyzes your submission. Licensed dentists review and approve every AI-generated report before delivery. Ask Dr. Din about your available history and report; chat replies are AI-generated and not individually reviewed.", image: "/us/assets/x-ray-analysis.webp", alt: "DentaSmart X-ray analysis report screen" },
  { title: "Discuss care and compare fees", text: "Discuss questions and possible alternatives with your treating dentist. If you use the Benefits Plan, confirm participation, your member effective date and the actual fee before scheduling.", image: "/us/assets/treatment-considerations.jpeg", alt: "DentaSmart treatment considerations screen" },
] as const;

function renderResourceReviewStepsHtml(): string {
  return `<section aria-label="Three steps for Treatment Plan Review"><h2>Three steps to review your options</h2><ol>${RESOURCE_REVIEW_STEPS.map(step => `<li><h3>${escapeText(step.title)}</h3><p>${escapeText(step.text)}</p><img src="${step.image}" alt="${escapeText(step.alt)}" width="240" height="480" loading="lazy" /></li>`).join("")}</ol><p>These are DentaSmart app screens, not one patient's results. Submit images and records only through your signed-in profile.</p></section>`;
}

export function getTargetedCostGuide(slug: string): EstimateGuideData | undefined {
  return Object.prototype.hasOwnProperty.call(targetedCostGuides, slug) ? targetedCostGuides[slug] : undefined;
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function renderLinks(links: readonly { href: string; title: string }[]): string {
  return `<ul>${links.map(link => `<li><a href="${escapeText(link.href)}">${escapeText(link.title)}</a></li>`).join("")}</ul>`;
}

function renderSources(sources: readonly ContentSourceRef[]): string {
  return `<section><h2>Sources</h2><ul>${sources.map(source => `<li><a href="${escapeText(source.url)}" rel="noopener noreferrer">${escapeText(source.title)}</a><p>${escapeText(source.notes || "")}</p><p>Checked ${escapeText(source.accessedOn || "")}</p></li>`).join("")}</ul></section>`;
}

function renderFaqs(faqs: readonly { question: string; answer: string }[]): string {
  return `<section><h2>Frequently asked questions</h2>${faqs.map(faq => `<section><h3>${escapeText(faq.question)}</h3><p>${escapeText(faq.answer)}</p></section>`).join("")}</section>`;
}

function renderEstimatePageSchema(title: string, description: string, route: string, section: string, sectionRoute: string): string {
  const url = `https://dentasmart.ai${route}`;
  const data = [
    { "@context": "https://schema.org", "@type": "WebPage", name: title, description, url, inLanguage: "en-US" },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://dentasmart.ai/" },
      { "@type": "ListItem", position: 2, name: section, item: `https://dentasmart.ai${sectionRoute}` },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ] },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

export function renderTargetedCostGuideHtml(data: EstimateGuideData): string {
  return `<article>
    <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/dental-costs/">Dental Costs</a></nav>
    <h1>${escapeText(data.heroTitle)} ${escapeText(data.heroHighlight)}</h1>
    <h2>${escapeText(data.primaryQuery)}</h2><p>${escapeText(data.answer)}</p>
    <p>${escapeText(data.empathy)}</p>${getPilotPriceInfo(data.slug) ? `\n    ${renderPilotPriceInfo(data.slug)}` : ""}
    <aside aria-label="When to seek urgent care"><p>${escapeText(ESTIMATE_URGENT_SAFETY)}</p></aside>
    <section id="estimate-comparison"><h2>Compare your written estimates</h2><p>${escapeText(ESTIMATE_COMPARISON_TEXT)}</p>
    <table><caption>Check what each estimate includes; enter your own quoted amounts in the calculator.</caption><thead><tr><th scope="col">Service or part of care</th><th scope="col">What to confirm in each estimate</th></tr></thead><tbody>${data.comparisonRows.map(row => `<tr><th scope="row">${escapeText(row.service)}</th><td>${escapeText(row.check)}</td></tr>`).join("")}</tbody></table>
    <h3>Comparison checklist</h3><ul>${data.checklist.map(item => `<li>${escapeText(item)}</li>`).join("")}</ul></section>
    ${data.sections.map(section => `<section><h2>${escapeText(section.heading)}</h2><p>${escapeText(section.text)}</p></section>`).join("")}
    <section><h2>Prepare for Treatment Plan Review</h2><p>${escapeText(TREATMENT_REVIEW_BOUNDARY)}</p><p>${escapeText(BENEFITS_ESTIMATE_BOUNDARY)}</p></section>
    ${renderResourceReviewStepsHtml()}${renderFaqs(data.faqs)}${renderSources(data.sources)}
    <nav aria-label="Related dental resources">${renderLinks([...data.relatedLinks, ...ESTIMATE_RESOURCE_LINKS, ...(getPilotPriceInfo(data.slug)?.links || [])])}</nav>
    <section><h2>Review your options before treatment</h2><a href="/us/treatment-plan-review/">DentaSmart Review options</a></section>
  </article>${renderEstimatePageSchema(data.metaTitle, data.metaDescription, `/dental-costs/${data.slug}/`, "Dental Costs", "/dental-costs/")}`;
}

export function renderQuoteTreatmentPlanHtml(): string {
  const guide = quoteTreatmentPlanGuide;
  return `<article>
    <nav aria-label="breadcrumb"><a href="/">Home</a> &gt; <a href="/guides/">Guides</a></nav>
    <h1>${escapeText(guide.heroHeading)}</h1><h2>What should I do if my dental estimate is too expensive?</h2>
    <p>${escapeText(guide.introduction)}</p><p>${escapeText(guide.heroSubheading)}</p>
    <aside aria-label="When to seek urgent care"><p>${escapeText(ESTIMATE_URGENT_SAFETY)}</p></aside>
    ${guide.steps.map(step => `<section><h2>${escapeText(step.title)}</h2><p>${escapeText(step.content)}</p><p>${escapeText(step.tip)}</p></section>`).join("")}
    <section><h2>Comparison checklist</h2><ul>${guide.keyTakeaways.map(item => `<li>${escapeText(item)}</li>`).join("")}</ul><p>${escapeText(ESTIMATE_COMPARISON_TEXT)}</p></section>
    <section id="compare-quotes" aria-labelledby="compare-quotes-heading" tabindex="-1" style="scroll-margin-top:8rem"><h2 id="compare-quotes-heading">${escapeText(QUOTE_COMPARISON_WORKSHEET.heading)}</h2><p>${escapeText(QUOTE_COMPARISON_WORKSHEET.introduction)}</p><p>${escapeText(QUOTE_COMPARISON_WORKSHEET.example)}</p><a href="${QUOTE_COMPARISON_WORKSHEET.href}" download="${QUOTE_COMPARISON_WORKSHEET.filename}">${escapeText(QUOTE_COMPARISON_WORKSHEET.linkText)}</a><p>${escapeText(QUOTE_COMPARISON_WORKSHEET.privacy)}</p><p>${escapeText(QUOTE_COMPARISON_WORKSHEET.nextStep)}</p><a href="${QUOTE_COMPARISON_WORKSHEET.calculatorHref}">${escapeText(QUOTE_COMPARISON_WORKSHEET.calculatorLinkText)}</a></section>
    <section><h2>Common mistakes to avoid</h2>${guide.commonMistakes.map(item => `<h3>${escapeText(item.mistake)}</h3><p>${escapeText(item.correction)}</p>`).join("")}</section>
    ${renderResourceReviewStepsHtml()}${renderFaqs(guide.faqs)}${renderSources(quoteTreatmentPlanSources)}
    <nav aria-label="Related dental resources">${renderLinks([...guide.relatedResources, ...guide.relatedGuides.map(item => ({ href: `/guides/${item.slug}/`, title: item.title }))])}</nav>
    <section><h2>${escapeText(guide.ctaHeading)}</h2><p>${escapeText(TREATMENT_REVIEW_BOUNDARY)}</p><a href="/us/treatment-plan-review/">DentaSmart Review options</a></section>
  </article>${renderEstimatePageSchema(guide.metaTitle, guide.metaDescription, "/guides/how-to-read-dental-treatment-plan/", "Guides", "/guides/")}`;
}
