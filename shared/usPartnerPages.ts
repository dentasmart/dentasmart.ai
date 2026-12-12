/** Customer groups and partnership audiences. Legacy URLs stay unchanged. */
import type { UsPageContent } from "./usPageContent";

export const US_CUSTOMER_GROUPS = [
  {
    "href": "/us/partners/businesses-organizations/",
    "title": "Businesses & organizations",
    "description": "Explore dental support for businesses with 1–19 or 20–200 employees, or a voluntary member offering.",
    "items": [
      {
        "href": "/us/partners/businesses-organizations/employers/",
        "title": "Employers & businesses",
        "description": "Explore dental support for businesses with 1–19 or 20–200 employees. Discuss a first dental benefit, app support alongside insurance and employer contributions."
      },
      {
        "href": "/us/partners/businesses-organizations/self-funded-employers/",
        "title": "Self-funded employers",
        "description": "Discuss a measured DentaSmart pilot for a self-funded dental plan, with an agreed claims baseline, TPA responsibilities and aggregate measures before launch."
      },
      {
        "href": "/us/partners/businesses-organizations/associations/",
        "title": "Associations",
        "description": "Explore a voluntary dental offering for association members. Discuss member locations, app support, payment, enrollment and your association’s communication role."
      },
      {
        "href": "/us/partners/businesses-organizations/unions/",
        "title": "Unions",
        "description": "Discuss a voluntary union member dental offering, with app support, a U.S. discount network and clear responsibilities alongside existing benefits."
      }
    ]
  }
] as const;

export const US_PARTNER_GROUPS = [
  {
    "href": "/us/partners/brokers-consultants/",
    "title": "Brokers & consultants",
    "description": "Help a client compare an offering or scope an evaluation.",
    "items": [
      {
        "href": "/us/partners/brokers-consultants/brokers/",
        "title": "Brokers",
        "description": "Discuss a client offering with DentaSmart. Compare member locations, existing insurance, app benefits and network fees before agreeing on responsibilities."
      },
      {
        "href": "/us/partners/brokers-consultants/consultants/",
        "title": "Consultants",
        "description": "Scope a proposed dental benefit evaluation for your client. Compare member needs, existing insurance, app benefits and the separate network payment model."
      }
    ]
  },
  {
    "href": "/us/partners/dentists-dsos/",
    "title": "Dentists & DSOs",
    "description": "Discuss a patient-support workflow for one clinic or a practice group.",
    "items": [
      {
        "href": "/us/partners/dentists-dsos/dental-clinics/",
        "title": "Independent dental clinics",
        "description": "Explore a DentaSmart partnership for an independent dental clinic, with patient-held reports, Treatment Plan Review and a clearly scoped pilot."
      },
      {
        "href": "/us/partners/dentists-dsos/dsos/",
        "title": "Dental support organizations",
        "description": "Explore a DentaSmart partnership for your dental support organization. Discuss patient questions, practice responsibilities and a proposed multi-location pilot."
      }
    ]
  }
] as const;

export const US_CUSTOMER_PAGES = [
  {
    "path": "/us/partners/businesses-organizations/employers",
    "title": "Employee Dental Benefits for Employers and Businesses",
    "description": "Explore dental support for businesses with 1–19 or 20–200 employees. Discuss a first dental benefit, app support alongside insurance and employer contributions.",
    "heading": "Dental support for your employees",
    "intro": "We focus on businesses with 1–19 or 20–200 employees. Explore a first dental benefit or app support alongside insurance, then confirm contributions and enrollment before rollout."
  },
  {
    "path": "/us/partners/businesses-organizations/self-funded-employers",
    "title": "Dental Benefit Pilots for Self-Funded Employers",
    "description": "Discuss a measured DentaSmart pilot for a self-funded dental plan, with an agreed claims baseline, TPA responsibilities and aggregate measures before launch.",
    "heading": "Test a dental benefit with a measured pilot",
    "intro": "Your team needs to weigh dental spending alongside the care members receive. A defined pilot may fit when you want to evaluate app support without promising lower payouts or replacing existing benefits."
  },
  {
    "path": "/us/partners/businesses-organizations/associations",
    "title": "Voluntary Dental Member Benefits for Associations",
    "description": "Explore a voluntary dental offering for association members. Discuss member locations, app support, payment, enrollment and your association’s communication role.",
    "heading": "Dental support for association members",
    "intro": "Members may live in different states and have different dental needs. Before adding a voluntary offering, check who it could serve, what members pay and what your association would explain."
  },
  {
    "path": "/us/partners/businesses-organizations/unions",
    "title": "Voluntary Dental Benefits for Union Members",
    "description": "Discuss a voluntary union member dental offering, with app support, a U.S. discount network and clear responsibilities alongside existing benefits.",
    "heading": "Voluntary dental support for union members",
    "intro": "Members may have different dental benefits depending on their employer. Your union needs a clear account of what an optional offering adds, what members pay and who answers their questions."
  }
] as const;

export const US_PARTNER_PAGES = [
  {
    "path": "/us/partners/brokers-consultants/brokers",
    "title": "Dental Benefit Partnerships for Brokers",
    "description": "Discuss a client offering with DentaSmart. Compare member locations, existing insurance, app benefits and network fees before agreeing on responsibilities.",
    "heading": "Dental benefit partnerships for brokers",
    "intro": "Help clients explain what members receive, what they pay and how an offering fits existing benefits. Agree on duties, enrollment and support before presenting a proposal."
  },
  {
    "path": "/us/partners/brokers-consultants/consultants",
    "title": "Dental Benefits Partnerships for Consultants",
    "description": "Scope a proposed dental benefit evaluation for your client. Compare member needs, existing insurance, app benefits and the separate network payment model.",
    "heading": "Evaluate a dental benefit for your client",
    "intro": "Your client needs a clear reason to consider another benefit. Start with the member need, the existing insurance terms and the question an evaluation should answer."
  },
  {
    "path": "/us/partners/dentists-dsos/dental-clinics",
    "title": "Partnerships for Independent Dental Clinics",
    "description": "Explore a DentaSmart partnership for an independent dental clinic, with patient-held reports, Treatment Plan Review and a clearly scoped pilot.",
    "heading": "App support for patient conversations",
    "intro": "Explore support for patient questions between visits or during treatment-plan discussions. Start with one use, the staff time it needs and clear consent before a pilot."
  },
  {
    "path": "/us/partners/dentists-dsos/dsos",
    "title": "Dental Support Organization Partnerships",
    "description": "Explore a DentaSmart partnership for your dental support organization. Discuss patient questions, practice responsibilities and a proposed multi-location pilot.",
    "heading": "App support across your dental practices",
    "intro": "Dental support organizations (DSOs) help practices with business tasks. Explore app support for patient questions across practices, with agreed clinical roles, patient consent and costs before a pilot."
  }
] as const;

export const US_CUSTOMER_PAGE_CONTENT = {
  "/us/partners/businesses-organizations/employers": {
    "heading": "Dental support for your employees",
    "intro": "We focus on businesses with 1–19 or 20–200 employees. Explore a first dental benefit or app support alongside insurance, then confirm contributions and enrollment before rollout.",
    "answerTitle": "When does an employee offering fit?",
    "answer": "Talk with DentaSmart when you want to discuss an employee membership benefit. Other business sizes can also contact us. The DentaSmart Benefits Plan combines Complete Care app benefits with access to the Nationwide Discounted Dental Network with 90,000+ dentists. It is a discount membership, not insurance. Any employer rollout needs operational confirmation before employees enroll.",
    "steps": [
      {
        "title": "1. Describe your workforce",
        "text": "Email support@dentasmart.ai with employee locations, an estimated membership count and whether you offer dental insurance. Keep employee health data out of this first discussion. Contact alone does not start an employee offering."
      },
      {
        "title": "2. Set the contribution",
        "text": "Discuss how much of the membership your business would pay. The documented employer model allows contributions from 0% to 100%. Agree on payment responsibilities before making an employee offer."
      },
      {
        "title": "3. Confirm the rollout",
        "text": "Review the documented organization-purchase or shared-payment model, QR employee enrollment and any employee remainder. Confirm operational readiness, employee communications and support responsibilities with DentaSmart before launch."
      }
    ],
    "sections": [
      {
        "title": "If you do not offer dental benefits",
        "text": "Discuss whether a membership fits your workforce and budget. Employer contributions pay for membership, not dental treatment. Employees pay participating offices directly for care. Office participation, fees and savings vary, so employees should verify the office and fee before treatment."
      },
      {
        "title": "If you already offer insurance",
        "text": "Consider app support alongside the existing benefit. Keep the insurance terms and separate membership costs clear in employee communications. A DentaSmart assessment report does not decide insurance coverage or replace an in-person exam."
      },
      {
        "title": "What employees can submit",
        "text": "An assessment requires at least one valid mouth photo or supported dental X-ray. A treatment plan or estimate is optional for Treatment Plan Review and is insufficient alone. Licensed dentists review and approve every generated assessment report before delivery."
      }
    ],
    "payoffTitle": "A clearly defined employee offering",
    "payoff": "An employee offering could give employees access to app support and participating-office discounts, with a membership contribution your business has agreed to fund. Savings and health outcomes are not guaranteed.",
    "primaryCta": "Discuss your group’s needs",
    "primaryHref": "#business-discussion",
    "faqs": [
      {
        "question": "Can employees pay part of the membership?",
        "answer": "The documented model allows an employee remainder after the employer contribution. Payment and enrollment arrangements still need operational confirmation."
      },
      {
        "question": "Does membership pay dental treatment bills?",
        "answer": "No. Members pay participating dental offices directly. Employer contributions cover membership, not treatment."
      },
      {
        "question": "Where is the Benefits Plan available?",
        "answer": "It is U.S.-only, excluding Vermont, Utah and Washington. The standalone app is available internationally on iOS and Android without the network."
      },
      {
        "question": "Are Dr. Din chat replies dentist-reviewed?",
        "answer": "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din replies are AI-generated and not individually dentist-reviewed. Reports depend on submitted information. They do not replace emergency care; patients and treating dentists decide care."
      },
      {
        "question": "Should we send employee dental records?",
        "answer": "No. Start with workforce locations, membership counts and benefit goals. Do not include employee health information in the benefits inquiry."
      }
    ],
    "visualRole": "An employer-focused contribution and enrollment discussion diagram, clearly labeled as a documented model requiring operational confirmation; no active portal, patient records or pricing grid.",
    "seoIntent": "Help employers and businesses evaluating an employee dental membership or app support alongside insurance understand fit, contribution choices and rollout questions."
  },
  "/us/partners/businesses-organizations/self-funded-employers": {
    "heading": "Test a dental benefit with a measured pilot",
    "intro": "Your team needs to weigh dental spending alongside the care members receive. A defined pilot may fit when you want to evaluate app support without promising lower payouts or replacing existing benefits.",
    "answerTitle": "When does a self-funded pilot fit?",
    "answer": "Discuss a DentaSmart pilot when your self-funded plan can agree on a claims baseline, a pilot period and who may provide approved aggregate data. Before proceeding, define the third-party administrator’s (TPA’s) role and how you will judge the results.",
    "steps": [
      {
        "title": "Agree on the question",
        "text": "Choose the eligible group, pilot period and measures with DentaSmart. Document the claims baseline before the pilot begins."
      },
      {
        "title": "Assign responsibilities",
        "text": "Agree on the employer’s and TPA’s roles, the approved aggregate data owner, member communications and support before any proposed launch."
      },
      {
        "title": "Review the evidence",
        "text": "Compare the agreed measures with the baseline. Review member experience alongside spending before deciding whether to continue, change or stop the pilot."
      }
    ],
    "sections": [
      {
        "title": "Choose measures before starting",
        "text": "Possible measures include participation, completed reviews, treatment mix, member experience and annual payout per eligible person. Agree on definitions and available data first. Lower payouts are not a promised result."
      },
      {
        "title": "Give members a defined review option",
        "text": "Every generated assessment report is reviewed and approved by licensed dentists before delivery. Reports depend on submitted information and do not replace an in-person exam or emergency care. Patients and treating dentists decide care."
      },
      {
        "title": "Set data boundaries",
        "text": "DentaSmart has no automatic claim access. Agree who can provide aggregate pilot results. Patient-held submissions and reports do not mean automatic sharing with an employer, TPA or clinic."
      }
    ],
    "payoffTitle": "Evidence for your next benefits decision",
    "payoff": "A measured pilot could help your team understand member use, experience and spending during the agreed period. Results may support a further test or a decision to stop; savings are not guaranteed.",
    "primaryCta": "Discuss your group’s needs",
    "primaryHref": "#business-discussion",
    "faqs": [
      {
        "question": "Will DentaSmart replace our plan or adjudicate claims?",
        "answer": "The proposal is a defined pilot. It does not establish plan replacement, underwriting or claims-adjudication services."
      },
      {
        "question": "What does a member submit for a review?",
        "answer": "At least one valid mouth photo or supported dental X-ray is required. For Treatment Plan Review, a proposed plan or estimate is optional and is insufficient alone."
      },
      {
        "question": "What if we discuss the Benefits Plan?",
        "answer": "It combines Complete Care app benefits with a discounted dental network. This is a discount membership, not insurance. Members pay participating offices directly; fees and savings vary. Verify the office and fee."
      },
      {
        "question": "Where is the network available?",
        "answer": "The Benefits Plan is U.S.-only, excluding Vermont, Utah and Washington. The standalone app is available internationally on iOS and Android without the network."
      },
      {
        "question": "How do we start?",
        "answer": "Email support@dentasmart.ai with your pilot goals. Leave out member health information. A discussion does not start an offering or enroll members; operational arrangements require agreement."
      }
    ],
    "visualRole": "Show a proposed pilot outline: agreed baseline, assigned employer and TPA responsibilities, then aggregate results review. Avoid simulated claims dashboards, savings forecasts or imagery suggesting access to member health records.",
    "seoIntent": "Serve self-funded employers evaluating a measured dental benefit pilot, with clear baseline, TPA, aggregate-data and member-review boundaries rather than insurance replacement or claims-savings promises."
  },
  "/us/partners/businesses-organizations/associations": {
    "heading": "Dental support for association members",
    "intro": "Members may live in different states and have different dental needs. Before adding a voluntary offering, check who it could serve, what members pay and what your association would explain.",
    "answerTitle": "When a member offering may fit",
    "answer": "Discuss DentaSmart when your association wants to explore voluntary dental support for members. Start with member needs and locations, then agree on the proposed payment, enrollment and support arrangements before sharing an offer.",
    "steps": [
      {
        "title": "Describe your membership",
        "text": "Outline member locations, dental support needs and how your association communicates with members. Keep personal health information out of this discussion."
      },
      {
        "title": "Agree on responsibilities",
        "text": "Discuss who would pay, explain the offer, handle enrollment questions and provide support. These arrangements need agreement; an employer rollout model is not confirmed for associations."
      },
      {
        "title": "Contact DentaSmart",
        "text": "Email support@dentasmart.ai with your proposal. A discussion does not start an offering or enroll members. Confirm the details before announcing availability."
      }
    ],
    "sections": [
      {
        "title": "Give members clear information",
        "text": "Your association’s communication role belongs in the proposal. Agree on what members would receive, how to explain costs and limits, and where questions should go. Members need enough information to decide whether to join."
      },
      {
        "title": "Explain the app and network separately",
        "text": "The Benefits Plan combines Complete Care app benefits with access to the Nationwide Discounted Dental Network with 90,000+ dentists. Members pay participating dental offices directly for treatment. Participation, fees and savings vary; members should verify the office and fee."
      },
      {
        "title": "Keep care decisions with members and dentists",
        "text": "Licensed dentists review and approve every generated assessment report before delivery. Reports depend on submitted information and do not replace an in-person exam or emergency care. Patients and treating dentists decide care."
      }
    ],
    "payoffTitle": "An offering members can assess for themselves",
    "payoff": "A well-defined proposal could give your association a voluntary dental option to explain to members, with clear costs and support responsibilities. Participation and savings are not guaranteed.",
    "primaryCta": "Discuss your group’s needs",
    "primaryHref": "#business-discussion",
    "faqs": [
      {
        "question": "Is the Benefits Plan dental insurance?",
        "answer": "It is a discount membership, not insurance. Membership payment does not pay for dental treatment."
      },
      {
        "question": "Can members in every location use the network?",
        "answer": "The Benefits Plan and network are U.S.-only, excluding Vermont, Utah and Washington. The standalone app is available internationally on iOS and Android without the network."
      },
      {
        "question": "Can the association pay for members?",
        "answer": "Propose the payment arrangement you want to discuss. Association payment and enrollment processes require agreement; no association portal or QR enrollment arrangement is confirmed."
      },
      {
        "question": "What does a member submit for an assessment?",
        "answer": "At least one valid mouth photo or supported dental X-ray is required. A treatment plan or estimate is optional for Treatment Plan Review and is insufficient alone."
      },
      {
        "question": "Does a dentist review app chat replies?",
        "answer": "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din chat replies are AI-generated and are not individually dentist-reviewed. Generated assessment reports receive licensed-dentist review and approval before delivery."
      }
    ],
    "visualRole": "Show association member communications or a neutral member discussion. Avoid implied endorsements, active enrollment portals or unconfirmed association program screens.",
    "seoIntent": "Help association decision-makers evaluate a voluntary dental member offering, distinguish app and discount-network benefits, and discuss proposed communication, payment, enrollment and support responsibilities."
  },
  "/us/partners/businesses-organizations/unions": {
    "heading": "Voluntary dental support for union members",
    "intro": "Members may have different dental benefits depending on their employer. Your union needs a clear account of what an optional offering adds, what members pay and who answers their questions.",
    "answerTitle": "When a union member offering may fit",
    "answer": "Discuss DentaSmart when your union wants to explore voluntary dental app support alongside members’ existing benefits. The discussion should cover member needs, locations, proposed payment, enrollment and support before anyone is invited to join.",
    "steps": [
      {
        "title": "Describe members’ needs",
        "text": "Your union outlines member locations, existing dental benefits and the questions members need help with. Bring general information, without members’ health records."
      },
      {
        "title": "Agree on the proposed offering",
        "text": "Discuss with DentaSmart who would pay, how members would enroll and who would handle communications and support. These arrangements need agreement."
      },
      {
        "title": "Review before inviting members",
        "text": "Your union and DentaSmart should confirm responsibilities and member-facing explanations before proceeding. A discussion alone does not start an offering or enroll members."
      }
    ],
    "sections": [
      {
        "title": "Start with existing benefits",
        "text": "Review how the proposed offering would sit alongside members’ current dental benefits. Explain the separate membership and treatment costs. Do not present the proposal as a change to negotiated coverage or a promised bargaining outcome."
      },
      {
        "title": "Explain what members could use",
        "text": "DentaSmart Benefits Plan combines Complete Care app benefits with access to the Nationwide Discounted Dental Network with 90,000+ dentists. It is a discount membership, not insurance. Members pay participating dental offices directly for treatment. Office participation, fees and savings vary; members should verify the office and fee."
      },
      {
        "title": "Keep care decisions with members and dentists",
        "text": "Licensed dentists review and approve every generated assessment report before delivery. Reports depend on submitted information and do not replace an in-person exam or emergency care. Members and their treating dentists decide care."
      }
    ],
    "payoffTitle": "A clearer choice for members",
    "payoff": "A well-defined offering could give members another way to prepare for dental conversations. Your union would have agreed responsibilities for explaining the option, without promising savings, treatment results or changes to existing coverage.",
    "primaryCta": "Discuss your group’s needs",
    "primaryHref": "#business-discussion",
    "faqs": [
      {
        "question": "Would this replace members’ dental insurance?",
        "answer": "The proposed offering should be reviewed alongside existing benefits. The Benefits Plan is a separate discount membership and does not provide insurance coverage."
      },
      {
        "question": "What does a member need for an assessment?",
        "answer": "At least one valid mouth photo or supported dental X-ray is required. A treatment plan or estimate is optional for Treatment Plan Review and is not enough alone."
      },
      {
        "question": "Where is the Benefits Plan available?",
        "answer": "The network and Benefits Plan are U.S.-only, excluding Vermont, Utah and Washington. The standalone app is available internationally on iOS and Android without the network."
      },
      {
        "question": "Is union payment or enrollment already set up?",
        "answer": "No union payment or enrollment arrangement is confirmed. Any proposed union contribution, member payment, enrollment process and support duties need to be discussed and agreed."
      },
      {
        "question": "How do we start a discussion?",
        "answer": "Email support@dentasmart.ai with your union’s general needs and member locations. Keep patient details and health records out of the first contact."
      }
    ],
    "visualRole": "Support a union buyer’s review of a proposed voluntary offering with a simple member-needs, responsibilities and review sequence. Avoid price grids, insurance-replacement imagery or visuals implying an active union program.",
    "seoIntent": "Help union decision-makers evaluating voluntary dental benefits understand when to discuss DentaSmart, how the offering relates to existing benefits and which payment, enrollment and support responsibilities still require agreement."
  }
} as const satisfies Record<string, UsPageContent>;

export const US_PARTNER_PAGE_CONTENT = {
  "/us/partners/brokers-consultants/brokers": {
    "heading": "Dental benefit partnerships for brokers",
    "intro": "Help clients explain what members receive, what they pay and how an offering fits existing benefits. Agree on duties, enrollment and support before presenting a proposal.",
    "answerTitle": "When a partnership may fit",
    "answer": "Talk with DentaSmart when a client wants to consider app-based dental support or a discount membership. Compare the client's needs, eligible member locations and existing insurance terms. A proposed offering needs agreed commercial duties, enrollment and support arrangements before you present it as ready for members.",
    "steps": [
      {
        "title": "Describe the client need",
        "text": "Bring the client's benefit goals, member locations and existing insurance terms. Leave personal health information out of the first discussion."
      },
      {
        "title": "Compare the costs and limits",
        "text": "Review app benefits, network eligibility and the separate membership and treatment payments. Check participating offices and fees relevant to the client."
      },
      {
        "title": "Agree who does what",
        "text": "Before proceeding, agree on commercial duties, who explains the offering, who handles enrollment questions and where members get support."
      }
    ],
    "sections": [
      {
        "title": "Explain what members can use",
        "text": "An assessment requires at least one valid mouth photo or supported dental X-ray. Licensed dentists review and approve every generated assessment report before delivery. Reports depend on the information submitted and do not replace an in-person exam or emergency care. Patients and treating dentists decide care."
      },
      {
        "title": "Keep the payment model clear",
        "text": "The DentaSmart Benefits Plan combines Complete Care app benefits with access to the Nationwide Discounted Dental Network with 90,000+ dentists. Members pay participating dental offices directly for treatment. Membership payments do not pay those treatment bills. Participation, fees and savings vary."
      },
      {
        "title": "Check the fit before presenting it",
        "text": "Read the client's existing insurance terms alongside the proposed offering. Confirm what you can tell members about benefits and costs. Commercial duties and enrollment or support arrangements need agreement; a partnership discussion does not establish them."
      }
    ],
    "payoffTitle": "A client offering you can explain",
    "payoff": "The discussion may give you a clearer basis for recommending an offering, or deciding it does not fit. Members should know the benefits, limits and payments before joining.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "Is the Benefits Plan dental insurance?",
        "answer": "No. It is a discount membership, not insurance. Check the client's existing insurance terms separately."
      },
      {
        "question": "Where is the Benefits Plan available?",
        "answer": "The network and Benefits Plan are U.S.-only, excluding Vermont, Utah and Washington. The standalone app is available internationally on iOS and Android without the network."
      },
      {
        "question": "Can members ask questions in the app?",
        "answer": "Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din chat replies are AI-generated and are not individually reviewed by dentists. Dentist-approved assessment reports are separate."
      },
      {
        "question": "Can we promise a treatment saving?",
        "answer": "No fixed saving is assured. Verify the participating office and fee before describing a potential discount to members."
      },
      {
        "question": "How do we start a discussion?",
        "answer": "Email support@dentasmart.ai with the client's needs and member locations. A discussion does not activate a partnership or enroll anyone."
      }
    ],
    "visualRole": "Show a broker comparing a proposed client offering with existing benefits, member locations and payment responsibilities. Avoid household pricing, sales dashboards or imagery implying an active broker program.",
    "seoIntent": "Help brokers evaluating a DentaSmart client offering understand when to discuss a partnership, what members receive and which commercial and support duties require agreement."
  },
  "/us/partners/brokers-consultants/consultants": {
    "heading": "Evaluate a dental benefit for your client",
    "intro": "Your client needs a clear reason to consider another benefit. Start with the member need, the existing insurance terms and the question an evaluation should answer.",
    "answerTitle": "When does a consultant partnership fit?",
    "answer": "Discuss a partnership with DentaSmart when your client wants to evaluate app support alongside existing dental benefits or explore a discount membership. Consultants can help scope a defined evaluation or proposed pilot. Agree on its purpose, member locations and responsibilities before recommending a rollout.",
    "steps": [
      {
        "title": "Define the client question",
        "text": "Describe the member need and review existing insurance terms. Identify eligible locations without sharing real patient data."
      },
      {
        "title": "Set the proposed scope",
        "text": "Agree on what to evaluate, the review period and who will assess the findings. Discuss membership payment, enrollment and support responsibilities."
      },
      {
        "title": "Agree before proceeding",
        "text": "Confirm commercial duties and operational arrangements with DentaSmart and your client. A discussion does not activate a partnership or enroll members."
      }
    ],
    "sections": [
      {
        "title": "Compare the payment models",
        "text": "The Benefits Plan combines Complete Care app benefits with access to the Nationwide Discounted Dental Network with 90,000+ dentists. It is a discount membership, not insurance. Members pay participating offices directly for treatment. Office participation, fees and savings vary; verify the office and fee."
      },
      {
        "title": "Keep clinical limits clear",
        "text": "Licensed dentists review and approve every generated assessment report before delivery. Reports depend on submitted information and replace neither an in-person exam nor emergency care. Patients and treating dentists decide care. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din chat replies are AI-generated and are not individually dentist-reviewed."
      },
      {
        "title": "Separate evaluation from administration",
        "text": "A consultant can help define the evaluation. Client approval, commercial duties and enrollment or support arrangements still need agreement. Keep the proposal within that scope rather than assuming an administration service or access to claims."
      }
    ],
    "payoffTitle": "A clearer basis for a recommendation",
    "payoff": "A defined evaluation may help your client decide whether the offering fits its members and what would need to change before rollout. It cannot promise savings or health outcomes.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "Can we evaluate it alongside insurance?",
        "answer": "Yes. Compare the client's existing insurance terms with the separate app and discount-network payment model. Membership does not determine insurance coverage."
      },
      {
        "question": "Which member locations are eligible?",
        "answer": "The Benefits Plan and network are U.S.-only, excluding Vermont, Utah and Washington. The standalone app is available internationally on iOS and Android without the network."
      },
      {
        "question": "What evidence does an assessment require?",
        "answer": "At least one valid mouth photo or supported dental X-ray. A treatment plan or estimate is optional for Treatment Plan Review and is insufficient alone."
      },
      {
        "question": "Are pilot enrollment arrangements already available?",
        "answer": "Enrollment and support arrangements require agreement for the proposed evaluation. Do not assume a consultant portal or an automatic enrollment process."
      },
      {
        "question": "How do we start the discussion?",
        "answer": "Email support@dentasmart.ai with the client question and proposed scope. Leave out patient records and personal health details."
      }
    ],
    "visualRole": "Show a proposed consultant-led evaluation with separate roles for the consultant, client decision-maker and DentaSmart. Avoid portal screenshots, active pilot claims, savings charts or implied integrations.",
    "seoIntent": "Serve consultants assessing a dental benefit partnership or defined client evaluation, with clear app, discount membership, eligibility and responsibility boundaries."
  },
  "/us/partners/dentists-dsos/dental-clinics": {
    "heading": "App support for patient conversations",
    "intro": "Explore support for patient questions between visits or during treatment-plan discussions. Start with one use, the staff time it needs and clear consent before a pilot.",
    "answerTitle": "When does a clinic partnership fit?",
    "answer": "DentaSmart can support treatment discussions through patient-held submitted history and dentist-reviewed assessment reports, including Treatment Plan Review. A clinic partnership could scope clinic-first routing or review by your clinic's licensed dentists. These are proposals to agree before a pilot, not settings available today.",
    "steps": [
      {
        "title": "Choose one patient need",
        "text": "Agree whether to focus on treatment discussions or between-visit questions. Describe your practice's needs without sending real patient records in the first discussion."
      },
      {
        "title": "Assign the work",
        "text": "Before a pilot, agree who handles consent, clinical review, patient questions and follow-up. Name the staff involved and confirm what time they can commit."
      },
      {
        "title": "Set the pilot terms",
        "text": "Confirm costs, technical fit and patient choice. Agree what to test and how your practice will decide whether to continue."
      }
    ],
    "sections": [
      {
        "title": "Keep treatment decisions with patients and dentists",
        "text": "Reports depend on submitted information and do not replace an in-person exam or emergency care. Treating dentists and patients decide care. A report can inform that conversation without deciding treatment necessity."
      },
      {
        "title": "Discuss how patients reach your clinic",
        "text": "You could propose routing questions to your clinic first. Agree which questions your team would handle, how patients would consent and how they would retain their choice of care."
      },
      {
        "title": "Work through costs before committing",
        "text": "Discuss sponsorship, fees for each review or a set payment per patient. Co-branding would also need agreement. A software partnership is separate from verified participation in the discount network."
      }
    ],
    "payoffTitle": "Test whether the support fits your practice",
    "payoff": "A small pilot could help you judge whether reports and app questions support useful patient conversations within your team's capacity. More bookings, treatment acceptance or revenue are not promised.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "What does a patient need for Treatment Plan Review?",
        "answer": "At least one valid mouth photo or supported dental X-ray is required. A treatment plan or estimate is optional and is not enough on its own."
      },
      {
        "question": "Who reviews DentaSmart reports?",
        "answer": "Licensed dentists review and approve every generated assessment report before delivery. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din chat replies are AI-generated and are not individually dentist-reviewed."
      },
      {
        "question": "Will our clinic automatically receive patient records?",
        "answer": "No. Patient-held submitted history and reports do not give your clinic automatic access. Any proposed sharing needs an agreed consent process."
      },
      {
        "question": "Can DentaSmart connect to our practice software?",
        "answer": "No practice-software integration is established here. Discuss technical fit before planning a pilot; do not assume records will transfer between systems."
      },
      {
        "question": "How do we start a discussion?",
        "answer": "Email support@dentasmart.ai with your practice's proposed use. Leave out patient data. Contact does not activate a partnership or enroll your clinic in the network."
      }
    ],
    "visualRole": "Show an independent clinic owner and patient discussing a patient-held report. Avoid identifiable health information, software-connection diagrams, network badges or visuals suggesting an active clinic program.",
    "seoIntent": "Serve independent dental clinic owners assessing a DentaSmart partnership for treatment discussions and between-visit app support. Explain current report capabilities separately from proposed clinic workflows, payment arrangements and pilot responsibilities."
  },
  "/us/partners/dentists-dsos/dsos": {
    "heading": "App support across your dental practices",
    "intro": "Dental support organizations (DSOs) help practices with business tasks. Explore app support for patient questions across practices, with agreed clinical roles, patient consent and costs before a pilot.",
    "answerTitle": "What could a DSO partnership involve?",
    "answer": "DentaSmart offers patient-held submitted history, dentist-reviewed assessment reports and Treatment Plan Review to support treatment discussions. Patients can also ask app questions between visits. A DSO could discuss a proposed pilot that defines clinical oversight, practice involvement and patient choice before any rollout.",
    "steps": [
      {
        "title": "Choose the use case",
        "text": "Identify the patient questions and practices you want to include. Name the DSO decision-maker and a clinical lead for the discussion."
      },
      {
        "title": "Agree on responsibilities",
        "text": "Discuss who would review reports, handle patient questions and provide support. Agree on consent, staffing, costs and technical fit before a pilot."
      },
      {
        "title": "Define the pilot",
        "text": "Set the proposed scope and review points together. A discussion does not activate a partnership or enroll a provider."
      }
    ],
    "sections": [
      {
        "title": "Clinical oversight across practices",
        "text": "You could propose clinic-owned licensed-dentist review or clinic-first routing. These arrangements need agreement; they are not current settings. Discuss how DSO oversight and each practice’s clinical responsibilities would work together."
      },
      {
        "title": "Costs and partnership options",
        "text": "Potential co-branding, sponsorship, fee-for-service or capitated arrangements are options to scope. Before proceeding, agree who would pay, what work each party would do and whether the proposed arrangement fits the participating practices."
      },
      {
        "title": "Keep patients in the decision",
        "text": "Patient-held history and reports do not give practices automatic record access. Agree on consent and preserve patient choice. Reports depend on submitted information and do not replace an in-person exam or emergency care. Patients and treating dentists decide care."
      }
    ],
    "payoffTitle": "A clearer basis for a pilot",
    "payoff": "A well-defined pilot could help your DSO assess whether app-supported treatment discussions fit its practices. It would not promise patient volume, treatment acceptance or a financial return.",
    "primaryCta": "Discuss a partnership",
    "primaryHref": "#partner-discussion",
    "faqs": [
      {
        "question": "What does Treatment Plan Review require?",
        "answer": "At least one valid mouth photo or supported dental X-ray is required. A treatment plan or estimate is optional and is not enough alone."
      },
      {
        "question": "Who reviews the app’s responses?",
        "answer": "Licensed dentists review and approve every generated assessment report before delivery. Dr. Din is your Personal AI Dentist, available 24/7. It uses dentistry knowledge and your available dental history, analysis and reports to help explain your oral health. Dr. Din chat replies are AI-generated and are not individually dentist-reviewed."
      },
      {
        "question": "Can we connect our practice systems?",
        "answer": "No system integration is established. Any technical requirements would need review before a proposed pilot."
      },
      {
        "question": "Does a partnership include discount-network participation?",
        "answer": "Software partnership discussions are separate from verified discount-network participation. Neither establishes the other."
      },
      {
        "question": "How do we start a discussion?",
        "answer": "Email support@dentasmart.ai with your DSO’s goals and proposed practice scope. Keep real patient data out of the initial discussion."
      }
    ],
    "visualRole": "Use a neutral multi-practice discussion visual to distinguish DSO oversight from practice-level clinical responsibilities. Do not depict a live dashboard, connected records or an active rollout.",
    "seoIntent": "Help DSO decision-makers exploring a DentaSmart software partnership understand when a multi-practice pilot may fit, which responsibilities need agreement and how to begin a discussion."
  }
} as const satisfies Record<string, UsPageContent>;

/** Customer classification is independent of the retained /partners/ URL segment. */
export function isUsCustomerPath(path: string): boolean {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  return US_CUSTOMER_GROUPS.some(group => {
    const base = group.href.replace(/\/$/, "");
    return clean === base || clean.startsWith(`${base}/`);
  });
}
