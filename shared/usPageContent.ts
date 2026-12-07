/** Shared public U.S. page copy. Internal PEACE/source notes stay outside the repository. */
export type UsPageContent = {
  heading: string; intro: string; answerTitle: string; answer: string;
  steps: readonly { title: string; text: string }[];
  payoffTitle: string; payoff: string; primaryCta: string; primaryHref: string;
  faqs: readonly { question: string; answer: string }[];
  visualRole: string; seoIntent: string;
  sections?: readonly { title: string; text: string }[];
};
export const US_PAGE_CONTENT: Record<string, UsPageContent> = {
  "/us": {
    "heading": "No dental insurance? Know where to start.",
    "intro": "Without dental insurance, it can be hard to know what care you need or what you’ll pay. DentaSmart helps you understand your oral health and explore discounted fees at participating dentists before you choose a membership.",
    "answerTitle": "App reports and a separate dental discount plan",
    "answer": "The DentaSmart app provides dentist-reviewed assessment reports to help you understand submitted mouth photos or X-rays and talk with your dentist. The DentaSmart Benefit Plan adds access to discounted fees through the Nationwide Discounted Dental Network. You pay participating dentists directly. Discount plan, this is not insurance. For eligible U.S. members only; unavailable in Vermont, Utah and Washington.",
    "steps": [
      {
        "title": "Check care and fees first",
        "text": "Before joining, check whether a dentist participates in the DentaSmart Benefit Plan and ask the office about the care you need and its exact fees. A nearby clinic or ZIP alone does not confirm participation or eligibility."
      },
      {
        "title": "Choose your plan on the web",
        "text": "Compare Individual and Family plans for website purchase, then review your choice. Monthly billing commits you to 12 months. Staging preview: checkout and provider lookup are not connected; payment and enrollment are unavailable."
      },
      {
        "title": "After purchase, download the app",
        "text": "After a completed website purchase, download DentaSmart on iOS or Android to use included app benefits. You can also choose Free Quick Check separately, without joining the Benefit Plan."
      }
    ],
    "payoffTitle": "Bring a clearer picture to your dental visit",
    "payoff": "You can bring a dentist-reviewed report and a confirmed office quote to the conversation. That may help you compare your care and payment options with your treating dentist before agreeing to treatment.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "What does the Benefit Plan cost?",
        "answer": "Individual is $15/month with 12 payments totaling $180, or $150 paid once yearly. Family is $30/month with 12 payments totaling $360, or $300 paid once yearly. Monthly billing is an annual commitment. Discount plan, this is not insurance. For eligible U.S. members only; unavailable in Vermont, Utah and Washington."
      },
      {
        "question": "How many people can join the Family plan?",
        "answer": "Up to four eligible people in total, including the account holder. A fifth Benefit Plan member price has not been established. Qualifying ages and family relationships still need confirmation."
      },
      {
        "question": "Do I still pay the dentist?",
        "answer": "Yes. You pay the participating office directly for care. Confirm participation, the procedure and its exact fee before booking. Membership does not pay claims or reimburse treatment."
      },
      {
        "question": "Are the reports and Dr. Din replies dentist-reviewed?",
        "answer": "A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery. Dr. Din replies are AI-generated and are not individually dentist-reviewed. Reports are informational and do not replace an in-person exam."
      },
      {
        "question": "Can I use the app without joining?",
        "answer": "Yes. Free Quick Check, Full Quick Check, Treatment Plan Review and Complete Care are separate app-only options. They do not include the Nationwide Discounted Dental Network. The Free Plan includes 10 Dr. Din messages once per account."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/benefit-plan": {
    "heading": "Need dental care without insurance?",
    "intro": "Without dental insurance, it can be hard to plan for a visit. The DentaSmart Benefit Plan pairs app help with access to discounted fees at participating dentists. For eligible U.S. members only; unavailable in Vermont, Utah and Washington. Discount plan, this is not insurance.",
    "answerTitle": "App reports and discounted dental fees",
    "answer": "DentaSmart’s app helps you understand submitted mouth photos or supported X-rays through dentist-reviewed assessment reports. Active Benefit membership includes unlimited Quick Checks, Treatment Plan Reviews, Complete Oral Health Checkups and Dr. Din AI guidance. The separate Nationwide Discounted Dental Network offers participating dentists’ discounted fees. You pay the office directly for treatment. Reports are informational and do not replace an in-person dental exam.",
    "steps": [
      {
        "title": "Check care and fees first",
        "text": "Before joining, ask the dental office to confirm that it participates in the plan, offers the care you need and what you would pay. A nearby clinic listing does not prove participation."
      },
      {
        "title": "Choose and review your plan online",
        "text": "Choose and review an Individual or Family membership on the website before buying. Check eligibility, price and the annual commitment. Staging preview: checkout and provider lookup are not connected; payment and enrollment are disabled."
      },
      {
        "title": "After purchase, use the app",
        "text": "After a successful web purchase, download DentaSmart on iOS or Android to use the included app benefits. Submit a valid mouth photo or supported X-ray for an assessment, then discuss the dentist-reviewed report with your treating dentist."
      }
    ],
    "payoffTitle": "Prepare for a more informed dental visit",
    "payoff": "You can bring clearer questions to your dental visit and compare confirmed treatment fees before choosing care. Your report helps explain the information you submitted; you and your treating dentist decide what to do next.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "Is the DentaSmart Benefit Plan dental insurance?",
        "answer": "No. Discount plan, this is not insurance. Membership includes app benefits and access to participating dentists’ discounted fees. You pay the office directly for treatment. The plan does not pay treatment claims or reimburse your bill."
      },
      {
        "question": "How much does the Benefit Plan cost?",
        "answer": "Individual is $15/month for 12 payments ($180 total), or $150 paid once annually. Family is $30/month for 12 payments ($360 total), or $300 paid once annually. Family includes up to four total people, including the account holder. Monthly billing is an annual commitment. Discount plan, this is not insurance."
      },
      {
        "question": "Who is eligible to join?",
        "answer": "The plan is for eligible U.S. members only and is unavailable in Vermont, Utah and Washington. A ZIP check does not establish eligibility. Qualifying ages and family relationships still need confirmation before an individual’s eligibility can be stated."
      },
      {
        "question": "Are app reports and Dr. Din answers dentist-reviewed?",
        "answer": "A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery. Dr. Din replies are AI-generated and are not individually dentist-reviewed. Reports are informational and do not replace an in-person dental exam. You and your treating dentist decide care."
      },
      {
        "question": "Can I use the app without joining?",
        "answer": "Yes. Free Quick Check and separate paid app-only services remain available without Benefit membership. They do not include the Nationwide Discounted Dental Network. Free Quick Check has limited access to eligible finding data."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/pricing": {
    "heading": "Dental costs are hard to compare.",
    "intro": "With no dental insurance, it can be hard to weigh an app fee against a membership price. Compare DentaSmart’s app-only options with the Benefit Plan, then check participating care and treatment fees before choosing. The membership price does not include dental treatment.",
    "answerTitle": "App help, with an optional dental discount plan",
    "answer": "DentaSmart’s app helps you understand submitted mouth photos or X-rays through dentist-reviewed assessment reports. App-only options provide digital help. The DentaSmart Benefit Plan includes Complete Care app benefits plus the Nationwide Discounted Dental Network for eligible U.S. members, excluding Vermont, Utah and Washington. Discount plan, this is not insurance. You pay participating dentists directly for treatment; fees vary.",
    "steps": [
      {
        "title": "Check care before joining",
        "text": "Before joining, check participating dentists and ask the office about your procedure and exact fee. Use Check my ZIP for the provider-check page. A nearby clinic or ZIP alone does not confirm participation or eligibility."
      },
      {
        "title": "Compare the full membership price",
        "text": "Individual is $15/month ($180 over 12 months) or $150 paid yearly. Family is $30/month ($360 over 12 months) or $300 paid yearly. Monthly billing requires a 12-month commitment. Discount plan, this is not insurance."
      },
      {
        "title": "Review your choice on the website",
        "text": "Review your Benefit Plan choice on the website. After a successful purchase, download DentaSmart for iOS or Android to use included app benefits. Staging preview: checkout and provider lookup are not connected; you cannot buy here."
      }
    ],
    "payoffTitle": "A choice based on the costs you know",
    "payoff": "Compare the membership price with the office’s treatment quote. You can then weigh app-only support against a plan that also offers participating dentists’ discounted fees, without assuming the membership will lower every bill.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "What do the app-only options cost?",
        "answer": "Free Quick Check is $0; free X-ray finding data is limited. Full Quick Check is $19.99 per case, and Treatment Plan Review is $29.99 per case, both one-time purchases. Complete Care costs $74.99/year for Individual or $149.99/year for Family. App-only options do not include the dental discount network."
      },
      {
        "question": "How much less is annual Benefit payment?",
        "answer": "Paying $150 annually for Individual costs $30 less than 12 monthly payments totaling $180. Paying $300 annually for Family costs $60 less than 12 monthly payments totaling $360. These are membership-price comparisons, not savings on treatment."
      },
      {
        "question": "How many people does Family include?",
        "answer": "Benefit Family includes up to four eligible people total, including the account holder. A fifth-member price is not established. The separate Complete Care Family add-on does not apply to the Benefit Plan."
      },
      {
        "question": "Are reports and Dr. Din replies both dentist-reviewed?",
        "answer": "A licensed dentist reviews and approves assessment reports before release. Dr. Din replies are AI-generated and not individually dentist-reviewed. Full Quick Check and one-time Treatment Plan Review include unlimited chat for 30 days; Benefit membership includes unlimited chat while active. Reports do not replace an in-person dental exam."
      },
      {
        "question": "What should I check about renewal and cancellation?",
        "answer": "Benefit monthly billing commits to 12 months; cancellation follows the membership agreement and its exceptions. Benefit renewal details are not verified here. Complete Care renews annually unless changed or cancelled under applicable billing rules, at the active plan price. Manage purchases through their original purchase channel."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/find-a-dentist": {
    "heading": "Check your dentist before you join",
    "intro": "Without dental insurance, finding a dentist can feel like guesswork. Check whether an office participates and what it would charge before joining the DentaSmart Benefit Plan. For eligible U.S. members only. Unavailable in Vermont, Utah and Washington.",
    "answerTitle": "Confirm participation and fees first",
    "answer": "DentaSmart’s app provides dentist-reviewed assessment reports to help you understand findings from submitted mouth photos or supported X-rays and discuss care with your dentist. The separate DentaSmart Benefit Plan adds discounted fees through the Nationwide Discounted Dental Network. Confirm the office’s participation, treatment availability and exact fee before joining. Discount plan, this is not insurance.",
    "steps": [
      {
        "title": "Check participating dentists",
        "text": "Check the plan’s participating-dentist lookup by ZIP before joining. A nearby clinic listing does not prove participation in the Nationwide Discounted Dental Network. Entering a ZIP alone does not confirm your eligibility."
      },
      {
        "title": "Ask the office about your care",
        "text": "Confirm that the office participates in this plan, offers the treatment you need and can quote the applicable fee. You pay the office directly for care. Participation, fees and savings vary by provider, location and procedure."
      },
      {
        "title": "Review a plan on the website",
        "text": "Once you have confirmed participation and fees, choose and review a plan on the website. After a completed purchase, download DentaSmart for iOS or Android to use the included digital benefits."
      }
    ],
    "payoffTitle": "Know the office’s fee before deciding",
    "payoff": "A confirmed fee gives you a concrete amount to compare with your estimate before choosing a membership or booking care. Your dentist can explain the proposed treatment, and DentaSmart’s reports can help you follow that conversation.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "How do I know a dentist participates?",
        "answer": "Use the plan’s participating-dentist lookup and confirm participation with the office before joining or booking. Ask about your exact procedure and fee. A general clinic listing in the app does not confirm participation in the Nationwide Discounted Dental Network."
      },
      {
        "question": "What if there is no participating dentist near me?",
        "answer": "Nearby access is not guaranteed. Check participating options before joining. If you cannot find an office, do not assume another local dentist accepts the plan or offers its discounted fees."
      },
      {
        "question": "Does a specialist referral include a discount?",
        "answer": "Do not assume a referral includes a discount. Plan discounts apply through participating dentists. Confirm the specialist’s participation, the procedure and its fee before treatment. You pay the participating office directly."
      },
      {
        "question": "Who can use the Benefit Plan?",
        "answer": "Eligible U.S. members only, excluding Vermont, Utah and Washington. A ZIP does not establish eligibility. Family includes up to four total people, including the account holder. Qualifying ages and family relationships still need confirmation."
      },
      {
        "question": "Can the app decide what treatment I need?",
        "answer": "Reports are informational and do not replace an in-person dental exam. A licensed dentist reviews and approves assessment reports before delivery. Dr. Din replies are AI-generated and not individually dentist-reviewed. You and your treating dentist decide care."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/how-it-works": {
    "heading": "Dental care and costs can be confusing.",
    "intro": "Without dental insurance, both the care and the bill can be hard to sort out. Check participating care and fees before choosing a plan on the website. Then use DentaSmart’s app to understand your dentist-reviewed report and discuss your options with your treating dentist.",
    "answerTitle": "How the app and discount plan work together",
    "answer": "DentaSmart’s app helps you understand findings from your mouth photos or supported X-rays through dentist-reviewed assessment reports. The separate DentaSmart Benefit Plan adds access to discounted fees through the Nationwide Discounted Dental Network. You pay the participating dentist directly. Reports help you ask questions about care; they do not replace an in-person exam.",
    "steps": [
      {
        "title": "Check care before joining",
        "text": "Before joining, confirm the office’s participation, the care it offers and your exact fee. Check my ZIP explains what to check. A nearby clinic listing alone does not show that it accepts the plan."
      },
      {
        "title": "Choose your plan on the website",
        "text": "Choose your plan on the DentaSmart website and review its price, commitment and eligibility. After a successful web purchase, download the iOS or Android app to use your included digital benefits. App installation alone does not enroll you."
      },
      {
        "title": "Use your report to discuss care",
        "text": "Submit a valid mouth photo or supported X-ray in the app for a dentist-reviewed report. Discuss questions with your treating dentist. Before care, confirm active membership, office participation and fees; show your member card and pay the participating office directly."
      }
    ],
    "payoffTitle": "Ask clearer questions at your visit",
    "payoff": "Use your report and quote to ask clearer questions. Discount plan, this is not insurance. Eligible U.S. members only; unavailable in Vermont, Utah and Washington. Staging: checkout and provider lookup are not connected; no purchase or enrollment.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "Who can join the Benefit Plan?",
        "answer": "Eligible U.S. members only. The plan is unavailable in Vermont, Utah and Washington. Entering a ZIP or selecting United States does not prove eligibility. Eligibility must be checked before purchase."
      },
      {
        "question": "What does membership cost, and how many people can join?",
        "answer": "Individual is $15/month for 12 months ($180 total) or $150 paid annually. Family is $30/month for 12 months ($360 total) or $300 paid annually, for up to four total people including the account holder. Monthly billing is an annual commitment. Discount plan, this is not insurance. Eligible U.S. members only; unavailable in Vermont, Utah and Washington."
      },
      {
        "question": "What do I need to submit for an assessment?",
        "answer": "Quick Check, Complete Oral Health Checkup and Treatment Plan Review each need at least one valid mouth photo or supported dental X-ray. A treatment plan or quote is optional and cannot replace the image. Complete Oral Health Checkup also requires the app’s follow-up questions."
      },
      {
        "question": "Does a dentist review my report and Dr. Din answers?",
        "answer": "A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery. Dr. Din answers are AI-generated and are not individually dentist-reviewed. Reports are informational; you and your treating dentist decide care. For urgent or worsening symptoms, seek prompt dental or medical care rather than waiting for a report. Seek emergency care for severe symptoms."
      },
      {
        "question": "Can I use the plan at any dental office?",
        "answer": "Discounted fees are available through participating dentists, not every office. Confirm participation, treatment availability and the exact fee before joining or booking. Nearby access is not guaranteed. You pay the office directly; the plan does not pay claims or reimburse care."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/faqs": {
    "heading": "Questions before you choose a plan?",
    "intro": "When you're paying for dental care yourself, plan details can be hard to sort out. Get answers about dentist-reviewed app reports, membership costs and participating dentists before you choose the DentaSmart Benefit Plan.",
    "answerTitle": "App guidance plus separate dental discounts",
    "answer": "DentaSmart helps you understand submitted mouth photos or supported X-rays through dentist-reviewed assessment reports. The DentaSmart Benefit Plan includes Complete Care app benefits and access to the separate Nationwide Discounted Dental Network. You pay participating dentists directly for care. Discount plan, this is not insurance. Reports are informational and do not replace an in-person dental exam.",
    "steps": [
      {
        "title": "Find the answer you need",
        "text": "Read the answers about reports, family size and membership terms. Keep app-only services separate from the Benefit Plan so you can compare what each option includes."
      },
      {
        "title": "Check care before joining",
        "text": "Use Check my ZIP to look for participating care, then ask the office about the treatment and exact fee before joining. A nearby clinic listing does not prove participation, and a ZIP does not prove eligibility."
      },
      {
        "title": "Review your plan on the web",
        "text": "Choose your plan on the website and review the price, commitment and terms. After a successful web purchase, download DentaSmart on iOS or Android to use the included digital benefits."
      }
    ],
    "payoffTitle": "Know what to confirm before you join",
    "payoff": "You can compare the app benefits, membership terms and a participating office's quoted fee before deciding whether the plan fits your needs.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "Is the Benefit Plan dental insurance?",
        "answer": "No. The DentaSmart Benefit Plan is a discount plan, not insurance. It includes Complete Care app benefits and participating dentists' discounted fees. You pay the office directly; membership does not pay treatment claims or reimburse your bill."
      },
      {
        "question": "Who can join?",
        "answer": "Eligible U.S. members can join, except in Vermont, Utah and Washington. A country selection or ZIP does not prove eligibility. The standalone DentaSmart app is available internationally."
      },
      {
        "question": "How many people are included in Family?",
        "answer": "Up to four total, including the account holder. No price is established for a fifth Benefit Plan member. The separate Complete Care Family add-on does not apply."
      },
      {
        "question": "Are Dr. Din answers reviewed by a dentist?",
        "answer": "Dr. Din gives AI-generated replies that are not individually dentist-reviewed. A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery."
      },
      {
        "question": "What does monthly billing commit me to?",
        "answer": "Monthly billing means 12 payments: Individual is $15/month, totaling $180; Family is $30/month, totaling $360. Annual payment is $150 for Individual or $300 for Family, paid once per year. Discount plan, this is not insurance. Benefit renewal details still need confirmation."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/download": {
    "heading": "Questions about your teeth?",
    "intro": "Choosing an app or a membership can be confusing. Download DentaSmart for Free Quick Check, or check participating care and fees before choosing a DentaSmart Benefit Plan on the website. After a successful web purchase, download the app to use your included digital benefits.",
    "answerTitle": "What the DentaSmart app helps you understand",
    "answer": "DentaSmart provides dentist-reviewed assessment reports from mouth photos or supported dental X-rays, plus separate AI chat with Dr. Din. The DentaSmart Benefit Plan includes app benefits and access to the Nationwide Discounted Dental Network. You pay participating dentists directly. Discount plan, this is not insurance. Free Quick Check is a separate app-only option.",
    "steps": [
      {
        "title": "Check care before choosing a plan",
        "text": "Before joining, check participating care and ask the office about your procedure and exact fee. Choose your plan on DentaSmart’s website for review. This preview has no connected provider lookup or checkout."
      },
      {
        "title": "Download for iOS or Android",
        "text": "After a successful web purchase, download DentaSmart on iOS or Android to use included digital benefits. You can also download for Free Quick Check without joining the Benefit Plan. Installing the app does not enroll you."
      },
      {
        "title": "Send an image for a report",
        "text": "Submit at least one valid mouth photo or supported dental X-ray for Quick Check. A licensed dentist reviews the assessment report before release. Read it, then discuss care with your treating dentist; Dr. Din’s chat replies are AI-generated."
      }
    ],
    "payoffTitle": "A clearer question for your dentist",
    "payoff": "Your app report can help you focus a conversation about your teeth while keeping the dentist’s treatment fee separate from your membership cost. Reports are informational and do not replace an in-person dental exam.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "Can I use the app for free?",
        "answer": "Yes. Free Quick Check is separate from the Benefit Plan and has no dental discount network. Free X-ray access shows about 25% of eligible finding data. The Free Plan includes 10 Dr. Din messages once per account, not each month."
      },
      {
        "question": "What app benefits come with an active Benefit Plan?",
        "answer": "Active membership includes unlimited Quick Checks, Complete Oral Health Checkups, Treatment Plan Reviews and Dr. Din guidance, plus score tracking, history, reports and weekly tips and reminders. Family includes up to four people total, including the account holder. In-person dental treatment costs extra."
      },
      {
        "question": "Are reports and Dr. Din chat reviewed the same way?",
        "answer": "A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery. Dr. Din replies are AI-generated and are not individually dentist-reviewed. Reports are informational; you and your treating dentist decide care."
      },
      {
        "question": "Does downloading the app make me a Benefit Plan member?",
        "answer": "No. Installation does not enroll you. The Benefit Plan is for eligible U.S. members, excluding Vermont, Utah and Washington. A ZIP check does not establish eligibility. The standalone app is available internationally."
      },
      {
        "question": "Can I still read my reports when paid membership ends?",
        "answer": "Previously unlocked reports stay accessible in History. Paid app features require active membership; new assessments follow the applicable free-plan rules. Ongoing support does not mean a free lifetime subscription."
      }
    ],
    "visualRole": "quick",
    "seoIntent": ""
  },
  "/us/dental-discount-plan-vs-insurance": {
    "heading": "Not sure how to pay for dental care?",
    "intro": "If you have no dental insurance, it can be hard to judge a discount plan. If you have insurance, compare your terms with the dentist’s actual fees. A membership price alone won’t tell you what a visit will cost.",
    "answerTitle": "How a dental discount plan differs from insurance",
    "answer": "DentaSmart’s dentist-reviewed app reports help you understand findings from submitted mouth photos or supported X-rays. The DentaSmart Benefit Plan adds a separate Nationwide Discounted Dental Network. Discount plan, this is not insurance. You pay participating dentists directly at applicable discounted fees; membership does not pay claims or reimburse treatment. Compare those fees with your insurance estimate. Reports do not replace an in-person exam.",
    "steps": [
      {
        "title": "Compare the care and your share",
        "text": "Start with a written estimate for the care your dentist proposes. If you have insurance, ask what you would pay under your policy. DentaSmart’s dentist-reviewed app reports can help you discuss submitted findings with your dentist."
      },
      {
        "title": "Confirm participating care and fees",
        "text": "Before joining, check whether a dentist participates in this plan, offers the care you need and can quote its exact fee. A nearby clinic listing does not prove participation. Compare that quote with your insured estimate, if you have one."
      },
      {
        "title": "Review your plan on the web",
        "text": "Review a plan on the website after checking care and fees. Staging: checkout is not connected, so payment is unavailable. After a successful web purchase, download the iOS or Android app to use your included digital benefits."
      }
    ],
    "payoffTitle": "Know what you’re comparing",
    "payoff": "You can compare the membership cost, the office’s quoted fee and your insurance estimate for the care you’re considering. That gives you a clearer basis for deciding which payment route fits your situation.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "Can I combine the discount plan with dental insurance?",
        "answer": "Compare your insured estimate and the participating dentist’s discount-plan fee separately. Discounts may not combine. Ask the office and your insurer which payment route applies. Do not cancel insurance based on this comparison alone."
      },
      {
        "question": "What does membership cost, and what is the commitment?",
        "answer": "Individual is $15/month for 12 payments ($180 total), or $150 paid once annually. Family is $30/month for 12 payments ($360 total), or $300 paid once annually. Monthly billing is a 12-month commitment, not month-to-month. Dental treatment is paid separately. Discount plan, this is not insurance."
      },
      {
        "question": "Who is eligible for the Benefit Plan?",
        "answer": "Eligible U.S. members only. The plan is unavailable in Vermont, Utah and Washington. A ZIP or country selection does not establish eligibility. The standalone app is available internationally, but it does not include the dental discount network."
      },
      {
        "question": "How many people can use the Family plan?",
        "answer": "Up to four eligible people in total, including the account holder. A fifth Benefit Plan member price is not established. The separate app-only Complete Care Family add-on does not apply. Qualifying ages and family relationships still need confirmation."
      },
      {
        "question": "Are app reports and Dr. Din chat both dentist-reviewed?",
        "answer": "A licensed dentist reviews and approves assessment findings, scores, risk assessments and reports before delivery. Dr. Din replies are AI-generated and are not individually dentist-reviewed. Reports are informational; you and your treating dentist decide care."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/affordable-dental-care": {
    "heading": "Dental costs are hard to plan",
    "intro": "Without dental insurance, even booking a visit can feel like a risk to your budget. A clear quote and a better understanding of the proposed care can help you compare options before you commit.",
    "answerTitle": "Understand the care and compare the costs",
    "answer": "DentaSmart's app provides dentist-reviewed assessment reports to help you understand submitted mouth photos or supported X-rays and discuss proposed care. The separate DentaSmart Benefit Plan includes app benefits plus access to discounted fees through the Nationwide Discounted Dental Network. You pay participating dentists directly for treatment. Discount plan, this is not insurance.",
    "steps": [
      {
        "title": "Check the care and fees",
        "text": "Ask the office for a written quote. Use Check my ZIP to look for participating care, then confirm the dentist's participation, the procedure and exact fees before joining. Nearby access is not guaranteed."
      },
      {
        "title": "Review the membership cost",
        "text": "Choose an Individual or Family plan on the website and review its price, payment schedule and eligibility. Compare membership cost plus the office's quote with your budget; the membership does not pay your treatment bill."
      },
      {
        "title": "Use the app after purchase",
        "text": "After a successful website purchase, download DentaSmart on iOS or Android to use included app benefits. Submit a valid mouth photo or supported X-ray for a dentist-reviewed assessment report, then discuss care with your treating dentist."
      }
    ],
    "payoffTitle": "Know what you would pay",
    "payoff": "Compare the office's quote and membership cost before choosing. Discount plan, this is not insurance. Eligible U.S. members only; unavailable in Vermont, Utah and Washington. Staging preview: provider lookup and checkout are not connected. Purchases are disabled.",
    "primaryCta": "Choose your plan",
    "primaryHref": "/us/join/",
    "faqs": [
      {
        "question": "Does membership pay my dental bill?",
        "answer": "No. You pay participating dentists directly for care at the applicable discounted fee. The membership does not pay claims or reimburse treatment. Confirm the office's participation, the procedure and exact fees before joining or booking."
      },
      {
        "question": "What does the membership cost?",
        "answer": "Individual is $15/month for 12 months ($180 total) or $150 paid annually. Family is $30/month for 12 months ($360 total) or $300 paid annually, for up to four total people including the account holder. Monthly billing is an annual commitment. Discount plan, this is not insurance."
      },
      {
        "question": "Can I use the app without joining?",
        "answer": "Yes. Free Quick Check and paid app-only options remain separate. They do not include the Nationwide Discounted Dental Network. Free access has limits, including 10 Dr. Din messages once per account."
      },
      {
        "question": "Can an app report replace a dental exam?",
        "answer": "No. Assessment reports are informational. A licensed dentist reviews and approves reports before delivery, but they do not replace an in-person exam. Dr. Din replies are AI-generated and not individually dentist-reviewed. You and your treating dentist decide care."
      },
      {
        "question": "Can I use the discounts with dental insurance?",
        "answer": "Compare the insured estimate and the participating dentist's discount-plan fee separately. They may not combine. Ask your dentist and insurer which payment route applies."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/join": {
    "heading": "Know the cost before you join.",
    "intro": "Without dental insurance, choosing a membership can feel like another bill to figure out. Check participating care and fees, then compare the full year's cost before deciding. For eligible U.S. members only. Unavailable in Vermont, Utah and Washington.",
    "answerTitle": "App reports and a separate dental discount plan",
    "answer": "The DentaSmart Benefit Plan includes app assessments with dentist-reviewed reports to help you understand submitted mouth photos or supported X-rays. Dr. Din provides AI guidance; individual replies are not dentist-reviewed. The separate Nationwide Discounted Dental Network offers participating dentists' discounted fees. Discount plan, this is not insurance. You pay the office directly. Reports do not replace an in-person dental exam.",
    "steps": [
      {
        "title": "Check care before joining",
        "text": "Use Check my ZIP to look for participating options, then ask the office about participation, the care you need and exact fees before joining. A ZIP check alone does not confirm eligibility or guarantee nearby access."
      },
      {
        "title": "Choose your plan size and billing",
        "text": "Choose Individual for one person or Family for up to four total, including you. Compare monthly billing's 12-month commitment and full-year total with payment once a year. Dental treatment costs are separate."
      },
      {
        "title": "Review before any purchase",
        "text": "Review the plan and agreements before any website purchase, then download the iOS or Android app for included benefits. Staging preview: checkout and provider lookup are not connected. Payment, enrollment and agreement acceptance are disabled."
      }
    ],
    "payoffTitle": "See whether the plan fits your needs",
    "payoff": "With the membership cost and the dentist's fee in view, you can make a more informed choice about joining before taking on another bill.",
    "primaryCta": "Choose a plan to review",
    "primaryHref": "/us/join/#plan-selection",
    "faqs": [
      {
        "question": "What does each plan cost?",
        "answer": "Individual is $15/month for 12 payments ($180 total), or $150 paid once yearly. Family is $30/month for 12 payments ($360 total), or $300 paid once yearly. Monthly billing is an annual commitment. Discount plan, this is not insurance. Dental treatment is paid separately. For eligible U.S. members only; unavailable in Vermont, Utah and Washington."
      },
      {
        "question": "Who can join?",
        "answer": "Eligible U.S. members only, excluding Vermont, Utah and Washington. A ZIP or country selection does not establish eligibility. Qualifying ages and family relationships are not specified in the approved launch information and must be confirmed before joining."
      },
      {
        "question": "How many people can join a Family plan?",
        "answer": "Up to four eligible people in total, including the account holder. There is no confirmed price for a fifth Benefit Plan member. The separate Complete Care Family add-on does not apply."
      },
      {
        "question": "What should I ask the dentist before joining?",
        "answer": "Confirm the office participates in the Nationwide Discounted Dental Network, offers your proposed care and gives you its exact fee. Participation, fees and savings vary by provider, location and procedure. A nearby clinic listing does not confirm participation."
      },
      {
        "question": "What should I read before paying?",
        "answer": "Review the Terms and Conditions, Privacy Policy, Consent and DentaSmart Benefit Agreement. Check cancellation terms and the full bill before paying. Any processing fee, taxes and full Benefit renewal details still need confirmation."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/partners": {
    "heading": "Find dental support that fits the people you serve",
    "intro": "Choosing dental support means looking beyond a membership fee. Your employees, clients or patients need to understand care, costs and where to go. Explore DentaSmart’s app tools and the separate Benefit Plan, then discuss the arrangement your group would need.",
    "answerTitle": "Start with your audience and its next decision",
    "answer": "DentaSmart helps people understand submitted mouth photos, supported X-rays and treatment recommendations through dentist-reviewed assessment reports and separate Dr. Din AI chat. The Benefit Plan adds access to participating dentists’ discounted fees for eligible U.S. members. Members pay dentists directly. Businesses and advisers can discuss a member offering; clinics can explore a scoped software partnership. Clinic-led review, routing and commercial arrangements are proposals to agree, not ready-to-use integrations.",
    "steps": [
      {
        "title": "Choose the audience you serve",
        "text": "Select the business, adviser or clinic page below. Individuals and families can go straight to the consumer Benefit Plan and pricing pages. Keep app support separate from network discounts and insurance."
      },
      {
        "title": "Check the fit and the costs",
        "text": "Review member locations, current benefits, participating care and actual treatment fees. For clinics, identify one patient use case and the proposed review and record-sharing roles. Do not send patient information in a first message."
      },
      {
        "title": "Discuss a defined proposal",
        "text": "Agree on costs, responsibilities, consent and operational checks before any rollout. A pilot needs a defined baseline and measures. This page does not activate a partnership, enroll a member or take a payment."
      }
    ],
    "payoffTitle": "A proposal with clear roles and costs",
    "payoff": "Choose the route that matches your work, then discuss what would need to be confirmed. Your team can assess a defined proposal while keeping member costs, patient choices and the treating dentist’s role clear.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "Who can discuss a partnership?",
        "answer": "Businesses, self-funded groups, associations, unions, brokers, consultants, independent dental clinics and dental support organizations can start a discussion. Each arrangement needs an agreed scope. Individuals and families should use the consumer Benefit Plan and pricing pages."
      },
      {
        "question": "Is the Benefit Plan dental insurance?",
        "answer": "No. It is a dental discount membership, not insurance. Eligible members pay participating dentists directly for treatment. App benefits and network fees are separate from insurance benefits. Do not assume an insurance benefit and a discount can combine."
      },
      {
        "question": "Does a clinic partnership include discount-network enrollment?",
        "answer": "No. Software partnership and dentist participation in the Nationwide Discounted Dental Network are separate arrangements. Clinic-specific review, routing, co-branding and sharing options need scoping. No connection to clinic systems is assumed."
      },
      {
        "question": "Where can members use the Benefit Plan?",
        "answer": "The plan is for eligible U.S. members only and is unavailable in Vermont, Utah and Washington. Confirm eligibility, office participation and the fee for the proposed care. A partner’s location does not remove those exclusions. The standalone app remains available internationally."
      },
      {
        "question": "What should the first message include?",
        "answer": "Share your organization type, locations, current dental benefit or clinic care model, and the use case you want to discuss. Keep patient names, images, records and health information out of email. The discussion link only opens your email app and does not submit a form."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/partners/businesses-organizations": {
    "heading": "Choose dental support that fits your group",
    "intro": "Start with the benefit you offer today. Discuss DentaSmart as an employee offering when you have no dental benefit, an add-on alongside insurance, or a measured self-funded pilot. Associations and unions can ask about a member offering. The DentaSmart Benefit Plan is a discount plan, not insurance.",
    "answerTitle": "App support and a separate dental discount route",
    "answer": "Active DentaSmart Benefit Plan membership includes unlimited Quick Checks, Complete Oral Health Checkups and Treatment Plan Reviews. Members submit mouth photos or supported X-rays. A licensed dentist reviews and approves assessment findings and reports before release. Dr. Din offers AI chat answers that are not individually dentist-reviewed. The separate Nationwide Discounted Dental Network gives eligible members access to participating dentists’ discounted fees. Members pay dentists directly for treatment. The app does not replace an exam or emergency care. Members and their treating dentists decide care.",
    "sections": [
      {
        "title": "If you do not offer dental benefits",
        "text": "Consider an employee offering that pairs app support with access to discounted dental fees. Decide how many Individual and Family memberships to discuss and whether employees, the employer, or both would pay for membership. Explain the treatment costs too: membership does not pay dental bills. Check eligible locations and actual participating care before proposing a rollout."
      },
      {
        "title": "If you already offer dental insurance",
        "text": "Discuss app guidance as an add-on, or compare benefit models if you are reviewing your current plan. Include your actual premiums, insurance benefits and member-paid treatment in that comparison. A discount membership does not provide the same coverage as insurance. Employees should compare an insured estimate with the separate discount fee for the same procedure and ask the provider and insurer which route applies."
      },
      {
        "title": "If you fund your own dental plan",
        "text": "Scope a measured pilot of monitoring and Treatment Plan Review before making a wider decision. Agree on a claims baseline, the pilot period, your third-party administrator’s role and who can provide the approved data. Proposed measures include participation, completed reviews, treatment mix, member experience and annual claims payout per eligible person. Treat any change in claims as something to test. No savings result is promised."
      }
    ],
    "steps": [
      {
        "title": "Check your group’s needs and locations",
        "text": "Review your current dental benefit, employee and family counts, and the states where people live. Confirm eligibility and participating providers before making a network offer. For an association or union, start by discussing the proposed member offering and what arrangements it would need."
      },
      {
        "title": "Review the documented employer model",
        "text": "The documented model uses an organization portal. The employer selects Individual and Family membership quantities, chooses a contribution from 0% to 100%, pays its share, and creates and shares a QR code. Employees enroll through that code and pay any remainder. This describes the documented model; the portal, payments, QR code and employee enrollment flow need operational confirmation for your rollout."
      },
      {
        "title": "Confirm the proposal before enrollment",
        "text": "Agree on the membership mix, contribution, responsibilities and terms. Confirm the actual enrollment and payment flow, activation rules and support arrangements before launch. For a self-funded pilot, also agree on the baseline and measures. A partnership discussion does not enroll anyone or take a payment."
      }
    ],
    "payoffTitle": "Discuss a partnership",
    "payoff": "Email support@dentasmart.ai to discuss your current benefit, group locations and a possible contribution or pilot. The email link opens your email app only; this page has no submission form. Keep health and patient information out of the email.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "How much can an employer contribute?",
        "answer": "The documented employer model allows a contribution from 0% to 100%. At 0%, employees pay the membership cost; at 100%, the employer pays it. A shared contribution splits that cost. Family membership includes up to four total people, including the account holder. These membership payments do not pay for dental treatment. The payment and enrollment arrangements still need confirmation before rollout."
      },
      {
        "question": "Can employees keep their dental insurance?",
        "answer": "DentaSmart can be discussed as an add-on alongside insurance. Its network discount is a separate fee route. Do not assume an insurance benefit and a network discount can both apply to one bill. Employees should compare the actual estimates and check with their provider and insurer before choosing how to pay."
      },
      {
        "question": "What would a self-funded pilot measure?",
        "answer": "Start with an agreed claims baseline and pilot period. Then measure participation, completed reviews, treatment changes, member experience, use of care and annual payout per eligible person. Agree on the data owner and your third-party administrator’s role before work starts. The pilot would test results, not deliver a promised claims reduction."
      },
      {
        "question": "Can an association or union discuss a member offering?",
        "answer": "Yes. Discuss the member need, locations and proposed payment model with DentaSmart. Eligibility, enrollment, payment and group administration would need an agreed proposal. The documented employer portal, contribution rules and employee QR flow are not confirmed arrangements for associations or unions."
      },
      {
        "question": "Where is the Benefit Plan available?",
        "answer": "The Benefit Plan and its network are for eligible U.S. members only and are unavailable in Vermont, Utah and Washington. Check eligibility before planning enrollment. Provider participation and fees vary by location and procedure, so confirm the office and applicable fee before a visit. International availability of the standalone app does not include international Benefit Plan network access."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/partners/brokers-consultants": {
    "heading": "Help clients compare their dental benefit options",
    "intro": "Your client needs to know what members get, where they can use it and who pays for care. DentaSmart offers app support and a separate dental discount network through the Benefit Plan. We can discuss how these fit your client's needs before you recommend a proposed arrangement.",
    "answerTitle": "Compare app support, discount fees and insurance separately",
    "answer": "The app helps members understand submitted dental images and records through dentist-reviewed reports. The DentaSmart Benefit Plan includes paid app features and access to the separate Nationwide Discounted Dental Network. It is a discount membership, not insurance. Members pay participating dental offices directly for care. Compare that payment model with the client's actual insurance benefits and terms. The Benefit Plan is for eligible U.S. members only; unavailable in Vermont, Utah and Washington.",
    "sections": [
      {
        "title": "Start with the client's needs",
        "text": "A client without dental benefits may want help understanding both treatment and member-paid fees. An insured client may want app support alongside existing benefits. A self-funded client may want to discuss a measured pilot. The app includes Treatment Plan Review, saved reports and Dr. Din AI chat. A licensed dentist reviews assessment reports before release; individual chat replies are not dentist-reviewed. Members still need a treating dentist for an exam and care."
      },
      {
        "title": "Check where members would seek care",
        "text": "Review member locations and confirm Benefit Plan eligibility before planning enrollment. The plan and network are limited to eligible U.S. members, excluding Vermont, Utah and Washington. Confirm each dental office's participation and applicable fees for the care needed. Local access and fees vary. International availability of the standalone app does not extend the Benefit Plan or network to other countries or excluded states."
      },
      {
        "title": "Compare costs and agree who does the work",
        "text": "Use the client's actual insurance premiums, deductibles, annual limits, benefits and provider terms. Compare those with membership fees and treatment paid directly by members. Ask the office and insurer before choosing a payment route; do not assume discounts combine. The two models do not offer equivalent coverage, and savings are not guaranteed. A proposed partnership must set commercial terms and who handles enrollment, payments, member questions and communications. Any data access and consent needs must also be agreed before a rollout."
      }
    ],
    "steps": [
      {
        "title": "Describe the client and the need",
        "text": "Start with the current dental benefit, member locations and the questions your client needs answered. Use a general client outline for the first discussion, without patient records or health details."
      },
      {
        "title": "Build the comparison",
        "text": "Review app support, eligible locations, confirmed participating offices and fees. Put membership costs and member-paid treatment beside the client's actual insurance terms. Identify what still needs checking."
      },
      {
        "title": "Agree a proposal before rollout",
        "text": "Discuss the scope, commercial terms and each party's duties. Confirm enrollment, payment and support arrangements. If a pilot fits, agree what to measure and who owns the review before deciding whether to proceed."
      }
    ],
    "payoffTitle": "Give your client a comparison they can use",
    "payoff": "Your client can see what the app helps explain, where the discount membership may fit and how members would pay for treatment. An agreed proposal gives each party a clear role before rollout. Members keep care decisions with their treating dentist.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "Can we recommend the Benefit Plan as equivalent to dental insurance?",
        "answer": "No. It is a discount membership, not insurance, and members pay participating offices directly for treatment. Compare membership fees and those treatment costs with the client's actual insurance benefits, premiums and limits. Do not assume insurance and network discounts can combine on one bill."
      },
      {
        "question": "Can a client offer it across all U.S. locations?",
        "answer": "The Benefit Plan is for eligible U.S. members only and is unavailable in Vermont, Utah and Washington. Check member eligibility and local provider participation before planning a rollout. A dental office listing alone does not confirm participation or the fee for a procedure."
      },
      {
        "question": "What should we tell clients about the app's dental review?",
        "answer": "A licensed dentist reviews and approves assessment findings and reports before release. Dr. Din gives AI chat replies that are not individually dentist-reviewed. An assessment needs at least one valid mouth photo or supported X-ray. A treatment plan or quote is optional for Treatment Plan Review and is not enough by itself. Reports support discussion with the treating dentist and do not replace an exam or emergency care."
      },
      {
        "question": "What membership prices can we use in a client comparison?",
        "answer": "Individual membership is $15/month with a 12-month commitment, $180 total, or $150 paid annually. Family is $30/month with a 12-month commitment, $360 total, or $300 paid annually. Family includes up to four total people, including the account holder. Cancellation and refunds follow the membership agreement. Paid app features require active membership. Treatment costs are separate and paid directly to the dental office."
      },
      {
        "question": "What would we need to agree before working together?",
        "answer": "The proposed arrangement needs agreed commercial terms, legal responsibilities and a clear scope. We would discuss who manages enrollment, payments, member communications and support, plus any consent or data needs. A partnership discussion does not start enrollment. For the first discussion, bring a general client outline without health information or patient records."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/partners/dentists-dsos": {
    "heading": "Dental app partnerships for clinics and DSOs",
    "intro": "DentaSmart helps patients organize submitted dental records, read assessment reports and prepare questions for their dentist. Independent clinics and dental support organizations can discuss how these tools could fit their care model. A dental support organization (DSO) helps dental practices with business tasks such as staffing, billing and office operations.",
    "answerTitle": "Give patients a record they can return to between visits",
    "answer": "Patients can keep submitted mouth photos, supported X-rays, visit records and assessment reports in the DentaSmart app. Treatment Plan Review helps them prepare questions about proposed care. Dr. Din offers AI help with reports, dental terms and history between visits, within the patient's app plan. We propose scoping a clinic-led partnership around these tools. Review ownership, patient consent, record sharing and routing back to your clinic need agreement before a pilot. These are proposed partner configurations, not current settings or verified connections to clinic systems.",
    "sections": [
      {
        "title": "Start with the records the patient submits",
        "text": "Patients can add past or recent visits, mouth photos, X-rays, bills, prescriptions, treatment plans and other supported dental documents. They can add notes and return to dated assessment reports in History. This patient-held record can give a treatment discussion a shared starting point. It may be incomplete and does not replace the clinic's own record. A proposed clinic workflow must define what the patient agrees to share, who may see it and how they receive it. A partnership does not grant access to patient records or share them automatically."
      },
      {
        "title": "Keep treatment-plan questions tied to the evidence",
        "text": "Treatment Plan Review helps patients understand possible priorities, alternatives and questions to bring to their treating dentist. It requires at least one valid mouth photo or supported dental X-ray. A dentist's plan or quote is optional and is not enough on its own. Differences in a review are prompts for clarification, not proof the treating dentist is wrong. Between visits, patients can revisit their reports and history or ask Dr. Din to explain terms and follow-up instructions. Dr. Din replies are AI-generated and are not individually dentist-reviewed. The treating dentist decides care after the needed examination."
      },
      {
        "title": "Scope review and routing around your clinic",
        "text": "We propose exploring clinic-owned review by licensed dentists and clinic-first routing for patients' follow-up care. A licensed dentist must review and approve assessment findings, scores, risk assessments and reports before release in every model. Reports are informational and do not replace an in-person dental exam. Potential co-branding and clinic-sponsored member models also need an agreed scope. We can assess compatibility with fee-for-service workflows, which pay for each service, or capitated workflows, which pay a set amount per member. Staffing, patient choice, consent, costs and technical fit must be confirmed before a pilot. None of these partner configurations is promised as a ready-to-use setting."
      }
    ],
    "steps": [
      {
        "title": "Choose one patient use case",
        "text": "Tell us whether you want to focus on organizing submitted records, explaining treatment plans or app support between visits. Share your clinic locations and care model. Keep patient names, images and health details out of the first message."
      },
      {
        "title": "Agree on the clinical and record-sharing rules",
        "text": "Scope who owns licensed-dentist review and approval before assessment report release. Define patient consent, how any records would be shared, and proposed routing back to your clinic. Check fit with your staff and payment model, plus any co-branding or member offer."
      },
      {
        "title": "Set pilot terms and evidence needs",
        "text": "Agree on costs, responsibilities, technical checks and what to measure before deciding whether to proceed. Useful checks include whether patients can find their reports and whether the reports help them state their questions. A discussion does not activate a partnership or enroll your clinic in the discount network."
      }
    ],
    "payoffTitle": "Discuss a partnership",
    "payoff": "Start with your care model, clinic locations and the patient use case you want to explore. We can use those details to scope a proposed pilot, including review staffing, consent, costs and evidence needs. Use the partnership email link below to open your email app. Please do not include patient records or health information.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "Who reviews reports, and who decides treatment?",
        "answer": "A licensed dentist must review and approve assessment findings, scores, risk assessments and reports before release. If we scope clinic-owned review, the clinic's licensed-dentist roles and approval process must preserve that rule. Dr. Din chat replies are AI-generated and are not individually dentist-reviewed. Reports are informational and do not replace an in-person exam. The treating dentist decides care."
      },
      {
        "question": "Would our team get automatic access to patient records?",
        "answer": "No. The app holds records the patient submits. A partnership does not provide automatic access or automatic sharing with your clinic. Any proposed workflow must define patient consent, which records may be shared, who may receive them and how sharing would work. Access, privacy requirements and technical fit need review before a pilot; no connection to your clinic systems is assumed."
      },
      {
        "question": "Can we discuss fee-for-service, capitated or co-branded models?",
        "answer": "Yes. We propose assessing fit with fee-for-service and capitated workflows rather than assuming one care model. We can also discuss potential co-branding or a clinic-sponsored member offer. These are options to scope, not current product settings. Clinical roles, staffing, member access, costs and commercial terms need an agreed proposal. No fixed revenue share or financial result is promised."
      },
      {
        "question": "Does a software partnership make us a discount-network dentist?",
        "answer": "No. A software partnership and participation in the separate Nationwide Discounted Dental Network are different arrangements. Each dentist's network participation needs separate verification. The DentaSmart Benefit Plan is a U.S.-only dental discount membership, not insurance, for eligible members excluding Vermont, Utah and Washington. Those exclusions still apply if partner clinics operate in those states. Any network access outside a partner's clinic area remains subject to those eligibility rules and confirmed participation. Members pay participating dentists directly at service; fees, participation and savings vary."
      },
      {
        "question": "What can patients use between visits?",
        "answer": "Patients can return to their dated assessment reports, submitted images and visit history. Dr. Din can help explain reports, dental terms, treatment information and follow-up instructions using the selected patient's permitted records. Access depends on the patient's app plan; a partnership discussion does not unlock paid features. Chat is AI support, not a human dentist consultation, and individual replies are not dentist-reviewed. Clinical questions and care decisions belong with the treating dentist."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  },
  "/us/compare-dental-costs": {
    "heading": "Put your dental estimates side by side",
    "intro": "A premium, a membership fee and a dentist’s bill cover different things. Use estimates for the same people and proposed care to compare one year of costs. You can compare a household or an organization without entering patient records.",
    "answerTitle": "Compare membership plus care with premiums plus your share",
    "answer": "The DentaSmart Benefit Plan subtotal adds the annual membership price to a confirmed participating-office treatment quote. The insurance subtotal adds full annual premiums to the patient amount estimated by the insurer and office. The tool does not decide coverage or treatment. Organization mode splits premium and membership contributions between employer and members. These are entered-input subtotals, not equivalent benefits, an all-in quote or a promise of savings.",
    "steps": [
      {
        "title": "Get estimates for the same care",
        "text": "Ask the office and insurer for the patient amount after policy terms. Separately confirm the participating dentist’s Benefit Plan fee. Use the same people, care and year. Do not enter names, images, symptoms or records."
      },
      {
        "title": "Enter costs and membership choices",
        "text": "Choose household or organization, the membership size and annual payment or 12 monthly installments. Enter full annual insurance premiums and both treatment estimates. For a group, enter whole membership counts and each employer contribution."
      },
      {
        "title": "Review the costs and terms together",
        "text": "Compare the subtotals and, for a group, who pays each part. Check omitted fees, network access and the benefits you would keep or give up. Then review a Benefit Plan on the website or discuss an organization proposal. Do not cancel insurance based on this tool alone."
      }
    ],
    "payoffTitle": "Know which numbers still need checking",
    "payoff": "A side-by-side view can help you discuss the full year’s membership or premium cost and the same proposed care. Bring the estimates back to the office or your adviser before choosing a payment route.",
    "primaryCta": "Compare my entered costs",
    "primaryHref": "#cost-calculator",
    "faqs": [
      {
        "question": "Does this calculator work out my insurance coverage?",
        "answer": "No. Enter the patient treatment amount estimated by the office and insurer after deductibles, copays or coinsurance, benefit limits, waiting periods, exclusions and network rules. The tool adds that estimate to full annual premiums. It does not determine benefits, adjudicate claims or deduct those costs again."
      },
      {
        "question": "What Benefit Plan prices does it use?",
        "answer": "Individual is $150 paid annually or $15/month for 12 payments, totaling $180. Family is $300 paid annually or $30/month for 12 payments, totaling $360. Monthly billing is a 12-month commitment. Family includes up to four total people, including the account holder. Dental treatment is paid separately. Discount plan, this is not insurance."
      },
      {
        "question": "What can change the comparison?",
        "answer": "Different care, people, office fees, policy terms or contributions can change the result. Confirm actual participation and quotes. Taxes, processing fees and other charges outside the inputs are not included. The tool assumes no reduction in treatment from using the app and does not forecast care or recommend a winner."
      },
      {
        "question": "Can an organization use this as a group quote?",
        "answer": "No. Organization mode adds the selected membership counts at the listed prices and shows entered contributions for the same group and care. It is not a negotiated group quote, claims forecast or self-funded model. Compare self-funded claims, administration or mixed groups through a separately scoped discussion."
      },
      {
        "question": "Are costs saved or sent anywhere?",
        "answer": "Calculator values stay in this page’s temporary state and clear when it is reloaded. The calculator does not send inputs to an API, store them, add them to the URL or create a lead. Do not enter patient information. Eligibility declarations do not verify enrollment eligibility. The Benefit Plan is unavailable outside eligible U.S. locations, including Vermont, Utah and Washington."
      }
    ],
    "visualRole": "report",
    "seoIntent": ""
  }
};

export const US_PARTNER_AUDIENCES = [
  {
    "href": "/us/partners/businesses-organizations/",
    "title": "Businesses & organizations",
    "text": "Review an employee or member offering, contribution options or a measured self-funded pilot."
  },
  {
    "href": "/us/partners/brokers-consultants/",
    "title": "Brokers & consultants",
    "text": "Compare client needs, locations, payment models and proposed responsibilities."
  },
  {
    "href": "/us/partners/dentists-dsos/",
    "title": "Dentists & DSOs",
    "text": "Scope patient-held records, treatment-plan conversations and clinic-led review options."
  },
  {
    "href": "/us/benefit-plan/",
    "title": "Individuals & families",
    "text": "Explore the consumer Benefit Plan, check participating care and compare membership prices."
  }
] as const;
