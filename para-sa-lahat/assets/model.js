/* =============================================================================
   MODEL.js — single source of truth for the whole site.
   The simulator page, the model page and the validator all read from THIS file,
   so the published rule ledger can never drift away from the engine.

   HOW TO EDIT (for the group):
   1. Add/remove an option: edit VARIABLES. Every option needs effects with at
      least one positive and one negative number (that is the "no free lunch" rule).
   2. Change a weight: edit the `effects` object. Weights are integers, not %.
   3. Add an interaction: copy an entry in INTERACTIONS. Its `pair` must be a
      combination of two variables no other interaction already uses.
   4. Then run:  node assets/validate.mjs
   All numbers are HYPOTHETICAL illustrative index points. Nothing here predicts
   a real outcome. No AI runs at load time; there are no network calls.
   ============================================================================= */
(function () {
  "use strict";

  /* ---------------------------------------------------------------------------
     1. CONSEQUENCE INDICATORS (8) — each is a distinct consequence.
     All start at 50 = "no evidence of improvement over a neutral baseline".
     Higher = better on every indicator, including environment (see note).
     ------------------------------------------------------------------------- */
  var AREAS = {
    equity:       { label: "Equity & Social Justice",                 color: "teal"   },
    governance:   { label: "Technology Governance & Responsible Innovation", color: "indigo" },
    sustainability:{ label: "Computing & Sustainability",              color: "moss"   },
    other:        { label: "Other dimension",                          color: "clay"   }
  };

  var INDICATORS = [
    {
      id: "reach", mam: "Educational equity and inclusion: whether all learners can use the platform fairly, regardless of location, income, language, or ability", label: "Reach Equity", area: "equity", ruleId: "I1",
      short: "Can the most isolated learner actually use it on a normal school day?",
      high: "Last-mile, island, low-income and IP learners can log in, charge and work without leaving their community.",
      low: "The platform works mainly for already-connected, already-served schools.",
      sources: ["R1", "R3", "R10", "R11", "R18", "R22", "R30", "R31"]
    },
    {
      id: "inclusion", mam: "Educational equity and inclusion; Learning effectiveness: whether the platform actually improves learning outcomes and engagement", label: "Learning Inclusion", area: "equity", ruleId: "I2",
      short: "Can different learners actually learn once they are connected?",
      high: "Language, accessibility, multigrade realities and teacher capacity match the learners in front of the screen.",
      low: "Access exists but the content, language or pace excludes many learners.",
      sources: ["R10", "R11", "R14", "R15", "R16", "R17", "R23", "R30", "R31", "R32"]
    },
    {
      id: "accountability", mam: "Governance and accountability: who is responsible for decisions, oversight, and fixing failures", label: "Accountability & Redress", area: "governance", ruleId: "I3",
      short: "Can anyone see why a decision was made, challenge it and get it fixed?",
      high: "Published rules, independent audit, named owners, appeal routes and human review exist.",
      low: "Decisions arrive from a closed system with no log, no owner and no appeal.",
      sources: ["R5", "R6", "R9", "R10", "R13", "R23", "R36", "R37"]
    },
    {
      id: "privacy", mam: "Data privacy and digital rights: protection of student information and the right to control how it is used", label: "Privacy & Digital Rights", area: "governance", ruleId: "I4",
      short: "How much control do children and families keep over their data?",
      high: "Minimal collection, clear consent and retention limits, encryption and working security controls.",
      low: "Continuous or biometric-adjacent telemetry, shared accounts, unpatched systems, no meaningful recourse.",
      sources: ["R5", "R6", "R7", "R8", "R9", "R20", "R24", "R25", "R34", "R36", "R37", "R38", "R39"]
    },
    {
      id: "fairness", label: "Algorithmic Fairness", area: "governance", ruleId: "I5",
      short: "Can automated decisions be contested, and do they avoid systematic disadvantage?",
      high: "No high-stakes automation, or AI suggestions with a trained teacher who can override and log a decision.",
      low: "Automated placement, grading or proctoring runs unchecked on learners the model was never validated for.",
      sources: ["R10", "R12", "R13"]
    },
    {
      id: "environment", mam: "Environmental sustainability: e-waste, energy use, and the platform's overall footprint", label: "Environmental Stewardship", area: "sustainability", ruleId: "I6",
      short: "Lifecycle burden of energy, devices and replacement. HIGHER = LOWER burden.",
      high: "Renewable power, long device life, repair instead of replacement, little always-on compute.",
      low: "Diesel, short refresh cycles, unrepairable hardware, e-waste and heavy video/AI compute.",
      sources: ["R2", "R3", "R4", "R10", "R11", "R28", "R40", "R41"]
    },
    {
      id: "durability", mam: "Financial and operational sustainability: whether costs and day-to-day operations can be sustained over time", label: "Financial & Operational Sustainability", area: "sustainability", ruleId: "I7",
      short: "Will the platform still work, be patched and be paid for in year five?",
      high: "Funded maintenance, local repair capacity, open standards, budgeted refresh and power.",
      low: "A three-year contract cliff, lock-in, unfunded upkeep or a dependency on a budget that stops.",
      sources: ["R2", "R10", "R11", "R13", "R21", "R33", "R34", "R35", "R39"]
    },
    {
      id: "workload", label: "Teacher Workload & Wellbeing", area: "other", ruleId: "I8",
      short: "Net effect on teachers' time, stress and professional agency.",
      high: "Support, coaching and tools give time back; teachers keep professional judgement.",
      low: "Syncing, troubleshooting, data entry, translation and appeals land on already-stretched teachers.",
      sources: ["R10", "R16", "R17", "R19"]
    }
  ];

  /* ---------------------------------------------------------------------------
     2. DECISION VARIABLES (10) — each has three meaningful options.
     Original group list of 8 is kept, with two renames and two additions:
       V1 Access and sync            -> Connectivity & Sync Architecture
       V2 Devices                    kept
       V3 Power Source               kept
       V4 Platform Design & Language -> Language, Accessibility & Content
       V5 Teacher Training           kept
       V6 Student Data               kept
       V7 (ADDED) Automated Decisions & AI
       V8 (ADDED) Governance, Transparency & Redress
       V9 Platform Maintenance      -> Maintenance, Security & Ownership
       V10 Rollout priority          kept
     ------------------------------------------------------------------------- */
  var VARIABLES = [
    {
      id: "connectivity", mam: "Access and sync: internet or offline availability, and how data syncs when a connection is restored", ruleId: "V1", cluster: "Reach & infrastructure",
      label: "Connectivity & Sync Architecture",
      question: "What happens when the signal disappears?",
      why: "A unified platform can be unified in code and still be unusable in an off-grid school. Architecture is an equity decision, not just a technical one.",
      assumption: "Assumes no new national backbone is built within the simulated period; sync conflicts are rare enough to resolve automatically.",
      sources: ["R9", "R10", "R11", "R18", "R19", "R22"],
      options: [
        {
          id: "cloud", label: "Cloud-only", hint: "Live connection required for every lesson",
          effects: { reach: -18, inclusion: -4, environment: 4, durability: -6, workload: -2, privacy: -2 },
          why: "Cheapest to build and lightest on local hardware, but UNESCO estimates only 40% of primary schools worldwide are connected, and remote schooling failed to reach 72% of the poorest learners.",
          gains: "Urban schools and the central platform team get one clean, current dataset.",
          loses: "Last-mile learners lose the platform entirely whenever the link drops.",
          sources: ["R9", "R10", "R11"]
        },
        {
          id: "offline", label: "Offline-first", hint: "Lessons cached; progress syncs when a connection appears",
          effects: { reach: 10, inclusion: 2, durability: 6, environment: -2, workload: -4, privacy: 2 },
          why: "UNICEF deployed offline Learning Passport hubs in typhoon-hit Philippine multigrade schools precisely so content works with zero internet; local caching also reduces continuous telemetry.",
          gains: "Isolated schools keep a functioning school day without a live link.",
          loses: "Teachers absorb sync conflicts and cache maintenance; local storage adds hardware.",
          sources: ["R18", "R19", "R10"]
        },
        {
          id: "hub", label: "Community hub + offline-first", hint: "Local server/mesh at the barangay, syncs in batches",
          effects: { reach: 16, inclusion: 4, durability: 4, environment: -8, workload: -6, privacy: 3, accountability: 2 },
          why: "A local hub serves many devices over a LAN with no internet, and keeps a visible local record; UNICEF's Philippine pilot was the first large-scale offline hub deployment.",
          gains: "Whole communities, including multigrade and island schools, share one working system.",
          loses: "More hardware to power, secure, clean and replace; someone local must own it.",
          sources: ["R18", "R19", "R11"]
        }
      ]
    },
    {
      id: "devices", mam: "Devices: hardware students and teachers use (phones, tablets, laptops), including availability and condition", ruleId: "V2", cluster: "Reach & infrastructure",
      label: "Device Model",
      question: "Who is expected to own the screen?",
      why: "Device policy decides whether the platform is a public good or a fee that families pay invisibly.",
      assumption: "Assumes a five-year horizon with no external device donation; repair capacity is set separately by V9.",
      sources: ["R2", "R10", "R11", "R13", "R22"],
      options: [
        {
          id: "byod", label: "Bring your own device", hint: "Families supply phones or tablets",
          effects: { reach: -14, inclusion: -6, environment: 6, durability: 4, workload: -6, privacy: -2 },
          why: "In South-East Asia the richest students are almost eight times more likely to be connected at home than the poorest, so ownership-based access reproduces the gap. It does avoid a new hardware fleet and its upkeep.",
          gains: "The budget avoids buying a fleet; no school repair inventory is needed.",
          loses: "Poorest learners, and teachers who must support a dozen different device types.",
          sources: ["R11", "R10"]
        },
        {
          id: "shared", label: "Shared school sets (1:5)", hint: "Charging carts, booked by class",
          effects: { reach: 4, inclusion: 2, environment: -2, durability: 2, workload: -4, privacy: 1 },
          why: "Shared sets spread a smaller hardware footprint across many learners, but UNESCO documents that devices without pedagogical integration produce no learning gain; scheduling becomes teacher work.",
          gains: "Every class gets some hands-on time at a manageable hardware cost.",
          loses: "Teachers manage rosters, charging and breakages; individual practice time shrinks.",
          sources: ["R2", "R10", "R11"]
        },
        {
          id: "one2one", label: "1:1 rugged devices", hint: "One per learner, with a repair and replacement fund",
          effects: { reach: 12, inclusion: 8, environment: -12, durability: 6, workload: -2, privacy: -2 },
          why: "Individual devices remove the sharing bottleneck, but manufacturing and e-waste dominate the lifecycle burden; UNESCO notes extending laptop life by one year is a large emissions saving, so this option only performs well with real repair capacity (see X6).",
          gains: "Learners in remote schools get the same continuous access as urban learners.",
          loses: "The environment, and the budget that must keep funding replacements.",
          sources: ["R10", "R11", "R2", "R28"]
        }
      ]
    },
    {
      id: "power", mam: "Power source: reliable electricity, or alternatives such as solar and battery", ruleId: "V3", cluster: "Reach & infrastructure",
      label: "Power Source",
      question: "What keeps the screens on after the grid ends?",
      why: "DepEd's own definition of a last-mile school includes having no electricity; power is therefore a precondition for every other decision.",
      assumption: "Assumes solar is sized for charging but batteries need replacement after typhoons; no new grid extension in the simulated period.",
      sources: ["R1", "R2", "R3", "R4", "R10", "R22"],
      options: [
        {
          id: "grid", label: "Grid where available", hint: "No provision for off-grid sites",
          effects: { reach: -10, inclusion: -2, environment: 6, durability: -4, workload: -2 },
          why: "Avoids diesel emissions and local generator work, but leaves the 7,144 schools DepEd identified as needing immediate support without power.",
          gains: "Connected regions get the cleanest, least effortful supply.",
          loses: "Off-grid schools, and the classes that lose days to outages.",
          sources: ["R1", "R3", "R10"]
        },
        {
          id: "diesel", label: "Diesel generator backup", hint: "Fuel delivered to each site",
          effects: { reach: 4, environment: -16, durability: 2, workload: -4 },
          why: "Reliable and fast to install, but the largest lifecycle burden here; fuel logistics in island and mountain schools are fragile and recurring.",
          gains: "Schools that need certainty during storms or long outages.",
          loses: "The environment, local air quality, and staff who handle fuel logistics.",
          sources: ["R10", "R11", "R3"]
        },
        {
          id: "solar", label: "Solar + battery", hint: "Sized for charging; typhoon-hardened",
          effects: { reach: 10, inclusion: 2, environment: 12, durability: -4, workload: -6 },
          why: "DepEd's Last Mile Schools Program explicitly installs solar panels in unenergised schools and the 2025 NEA pilot used solar battery systems. Batteries, theft risk and storm damage still create a funded-maintenance dependency.",
          gains: "Off-grid learners and the local environment.",
          loses: "Schools that must maintain, secure and eventually replace batteries.",
          sources: ["R1", "R2", "R3", "R4"]
        }
      ]
    },
    {
      id: "language", mam: "Platform design and language: interface usability and the languages and dialects supported", ruleId: "V4", cluster: "Learners, teachers & content",
      label: "Language, Accessibility & Content",
      question: "Whose language is the platform built in?",
      why: "This is the sharpest real trade-off in the set: Philippine law (RA 12027, 2024) now reverts K-3 instruction to Filipino and English, while DepEd's IPEd framework requires culture- and language-responsive materials for indigenous learners. Both cannot be fully satisfied by one content decision.",
      assumption: "Assumes a national content team with finite translation capacity; accessibility means captions, screen-reader support, adjustable text and offline-friendly media.",
      sources: ["R10", "R14", "R15", "R16", "R17", "R23", "R27"],
      options: [
        {
          id: "english", label: "English-first vendor content", hint: "One standard catalogue, universal design not included",
          effects: { inclusion: -14, reach: -2, durability: 6, workload: 4, accountability: -2, fairness: -4, environment: 2 },
          why: "Cheapest and easiest to maintain, but 92% of the OER Commons global library is in English and nearly 90% of higher-education OER repositories were created in Europe or North America; content produced by dominant groups travels badly.",
          gains: "Procurement timelines, vendor budgets and the central content team.",
          loses: "IP learners, early-grade learners, learners with disabilities, and teachers in multilingual classes.",
          sources: ["R10", "R16"]
        },
        {
          id: "filipino", label: "Filipino + English", hint: "Aligned with RA 12027 (2024) and the MATATAG curriculum",
          effects: { inclusion: 2, durability: 4, workload: -2, fairness: 2, accountability: 2 },
          why: "Matches current national policy: DO 010 s. 2024 keeps the first language as medium in K-3 while RA 12027 reverts the default to Filipino and English with regional languages supplementary. Legally safe and cheaper to localise than full community co-design, but teachers in multilingual classes still bridge the gap informally.",
          gains: "Legal compliance and a single, maintainable content pipeline.",
          loses: "Learners whose first language is neither Filipino nor English, and the teachers who translate on the fly.",
          sources: ["R14", "R15", "R10"]
        },
        {
          id: "local", label: "Co-designed local-language + UD", hint: "IP communities co-author; captions, screen-reader, low-bandwidth",
          effects: { inclusion: 16, reach: 4, workload: -12, durability: -6, accountability: 6, fairness: 6 },
          why: "DepEd Order 32 s. 2015 requires institutionalised partnership with IP communities and mother-tongue-based learning materials; DepEd served 2.5 million IP learners in 2021. The cost is real: co-design, validation and multi-language upkeep.",
          gains: "IP, multilingual and disabled learners; communities become authors, not recipients.",
          loses: "Teacher time and the long-term content-maintenance budget.",
          sources: ["R16", "R17", "R14", "R10", "R27"]
        }
      ]
    },
    {
      id: "training", mam: "Teacher training and support: onboarding, ongoing training, and help when problems come up", ruleId: "V5", cluster: "Learners, teachers & content",
      label: "Teacher Training & Support",
      question: "Who fixes the lesson when the technology does not fit?",
      why: "UNESCO's central finding is that distributing hardware without trained teachers produces no learning gain. Support also determines whether any human can actually oversee an automated decision (X4).",
      assumption: "Assumes mentors are locally hired and salaried; recurring salary is modelled as a longevity risk, not as a benefit with no cost.",
      sources: ["R10", "R11", "R16", "R19", "R26", "R23"],
      options: [
        {
          id: "oneoff", label: "One-off launch training", hint: "A workshop before go-live, then self-service docs",
          effects: { inclusion: -10, workload: -10, durability: -8, accountability: -2, fairness: -2, reach: -2, environment: 2 },
          why: "Lowest immediate cost and travel, but UNESCO reports teachers often feel unprepared and only half of countries have standards for teacher ICT skills; DepEd's own IPEd programme had to retool thousands of teachers.",
          gains: "The launch budget and schedule.",
          loses: "Teachers, and the learners whose classes quietly stop using the platform.",
          sources: ["R10", "R16", "R17"]
        },
        {
          id: "termly", label: "Termly coaching + helpdesk", hint: "Three cycles a year plus a reachable support desk",
          effects: { inclusion: 8, workload: 4, durability: 6, accountability: 4, fairness: 4, reach: 2, environment: -2 },
          why: "A repeatable, fundable middle path. UNICEF's Philippine offline pilot trained 345 teachers and 37 division staff, showing that training is part of the deployment, not an afterthought.",
          gains: "Teachers gain confidence and a place to escalate problems.",
          loses: "Some travel emissions and a modest recurring budget line.",
          sources: ["R19", "R10", "R11", "R26"]
        },
        {
          id: "mentor", label: "Full-time local mentors", hint: "Embedded mentors and peer learning communities",
          effects: { inclusion: 14, workload: 10, durability: -4, accountability: 4, fairness: 6, reach: 4, environment: -6, privacy: 2 },
          why: "Best support and professional agency, but a permanent salary bill is the classic hidden long-term cost UNESCO warns about: if the budget stops, the capability disappears. We therefore score longevity lower than for termly coaching.",
          gains: "Teachers and local schools gain a named, skilled person they know.",
          loses: "The five-year budget, and the environment through embedded staff travel.",
          sources: ["R10", "R11", "R19"]
        }
      ]
    },
    {
      id: "data", mam: "Student data: the records collected, stored, and shared (profiles, progress, performance)", ruleId: "V6", cluster: "Learners, teachers & content",
      label: "Student Data & Consent",
      question: "How much of a child does the platform record?",
      why: "Learner records are sensitive personal information under the Data Privacy Act; RA 10929 goes further and forbids even anonymous traffic-data collection on free public Wi-Fi. Collection is a rights decision before it is an analytics decision.",
      assumption: "Assumes parental consent is obtainable and that 'attention/camera monitoring' means automated proctoring signals, not stored raw video indefinitely.",
      sources: ["R5", "R6", "R7", "R8", "R9", "R20", "R24", "R25"],
      options: [
        {
          id: "minimal", label: "Minimal", hint: "Enrolment + progress only, short retention",
          effects: { privacy: 16, accountability: 4, fairness: 4, inclusion: -4, workload: 2, environment: 2 },
          why: "Direct application of the DPA principles of transparency, legitimate purpose and proportionality, and the NPC's 'Do Not Over-Collect' guidance to DepEd. The cost is less ability to target support.",
          gains: "Children, parents and schools who keep control of their records.",
          loses: "Analysts and teachers who lose fine-grained early-warning signals.",
          sources: ["R5", "R6", "R8", "R9", "R20", "R25"]
        },
        {
          id: "analytics", label: "Detailed learning analytics", hint: "Item-level progress, attendance, time-on-task",
          effects: { privacy: -6, accountability: 2, fairness: -2, inclusion: 6, workload: -4, environment: -4, reach: 2 },
          why: "Better targeting of support and a useful audit trail, but NPC guidance requires a child privacy impact assessment and a declared purpose before this scale of processing; storage also has a footprint.",
          gains: "Teachers who can spot a struggling learner earlier.",
          loses: "Families whose consent becomes a one-click formality; data-entry time returns to teachers.",
          sources: ["R5", "R7", "R8", "R10"]
        },
        {
          id: "telemetry", label: "Full telemetry", hint: "Attention / camera-based monitoring, behavioural signals",
          effects: { privacy: -22, accountability: -4, fairness: -8, inclusion: 8, workload: -8, environment: -8, reach: -2 },
          why: "UNESCO found 89% of 163 edtech products recommended during COVID-19 could survey children, and only 16% of countries explicitly guarantee data privacy in education by law. Rich signals also demand bandwidth that last-mile schools lack.",
          gains: "A dashboard that promises instant, personalised feedback at scale.",
          loses: "Children's digital rights, and learners misread by an attention model.",
          sources: ["R10", "R7", "R9", "R5"]
        }
      ]
    },
    {
      id: "ai", ruleId: "V7", cluster: "Rules, code & time",
      label: "Automated Decisions & AI",
      question: "Is a person still responsible for the decision?",
      why: "AI is applied here as a governed decision path, not as decoration: the option changes who decides placement, grading and proctoring, and it interacts with teacher capacity (X4) and governance (X7).",
      assumption: "Assumes no model has been validated on Philippine indigenous-language learners; the age-13 floor in UNESCO's guidance is treated as a design constraint, not an indicator.",
      sources: ["R12", "R10", "R13"],
      options: [
        {
          id: "none", label: "No automated decisions", hint: "Teachers place, mark and assess",
          effects: { fairness: 8, accountability: 4, privacy: 4, inclusion: -4, workload: -8, environment: 6 },
          why: "Maximum human agency and no inference compute, but personalisation at scale disappears and marking returns to teachers. UNESCO's guidance puts human agency and teacher judgement first.",
          gains: "Learners who can always ask a person why a decision was made.",
          loses: "Teachers' time, and learners who would benefit from instant feedback.",
          sources: ["R12", "R13"]
        },
        {
          id: "assist", label: "AI suggests, teacher approves", hint: "Every suggestion logged and overridable",
          effects: { fairness: 4, accountability: 2, inclusion: 6, workload: 4, environment: -4, privacy: -2 },
          why: "A human-in-the-loop design consistent with UNESCO's human-centred guidance; logs make the decision auditable. Inference still consumes energy and some additional data.",
          gains: "Teachers keep authority while getting help with feedback volume.",
          loses: "The energy budget, and the possibility that approval becomes a rubber stamp.",
          sources: ["R12", "R10"]
        },
        {
          id: "auto", label: "Automated placement & proctoring", hint: "Grading and streaming run without review",
          effects: { fairness: -16, accountability: -8, privacy: -6, inclusion: 10, workload: 12, environment: -10 },
          why: "Frees enormous teacher time and gives instant feedback, but UNESCO warned that GenAI reflects Global North norms and surveyed fewer than 10% of schools with any institutional policy; unvalidated high-stakes decisions are exactly the emergent harm ACM 1.2 asks professionals to anticipate.",
          gains: "Administrators and teachers get scale and speed.",
          loses: "Learners misclassified by a model never validated on their language or context.",
          sources: ["R12", "R10", "R13"]
        }
      ]
    },
    {
      id: "governance", ruleId: "V8", cluster: "Rules, code & time",
      label: "Governance, Transparency & Redress",
      question: "Who can say no to the platform?",
      why: "The professor's governance dimension needed to be a decision, not only a score. This variable sets whether rules are published, whether an independent audit exists, and whether a family has an appeal route.",
      assumption: "Assumes community councils are genuinely resourced; without budget they become unpaid labour, which is why this option carries a workload penalty.",
      sources: ["R5", "R6", "R9", "R10", "R13", "R16", "R23"],
      options: [
        {
          id: "vendor", label: "Vendor-run, closed rules", hint: "Fast deployment, no published logic or logs",
          effects: { accountability: -18, privacy: -6, fairness: -4, durability: -6, reach: 2, workload: 2 },
          why: "Fastest to launch and lightest on reporting duties, but UNESCO found much edtech evidence is vendor-funded and only 11% of surveyed US districts requested peer-reviewed evidence before adoption; RA 10929 explicitly bans exclusivity arrangements.",
          gains: "The implementation timetable and the vendor.",
          loses: "Families, teachers and DepEd, who cannot inspect or contest a decision.",
          sources: ["R9", "R10", "R13"]
        },
        {
          id: "published", label: "Published rules + annual audit", hint: "DepEd owns the rulebook; independent review yearly",
          effects: { accountability: 12, privacy: 4, fairness: 4, durability: 4, workload: -4, reach: 2 },
          why: "Makes the rule table itself a public artefact, mirroring what this website does; DPA data-subject rights (access, rectification, objection) only work when a named controller and a process exist.",
          gains: "Anyone who wants to check why a score or a decision changed.",
          loses: "School staff who must produce audit evidence each year.",
          sources: ["R5", "R6", "R10", "R13"]
        },
        {
          id: "co", label: "Co-governed + appeals", hint: "School/community councils, published rules, appeal route",
          effects: { accountability: 18, privacy: 6, fairness: 8, inclusion: 4, durability: 2, reach: 4, workload: -10, environment: -2 },
          why: "DepEd Order 32 s. 2015 institutionalises partnership with IP communities; ACM 1.1 asks that the needs of the least advantaged get increased attention. The price is substantial meeting and appeals time.",
          gains: "Communities gain a real veto and a route to correction.",
          loses: "Teachers and parent volunteers whose evenings the council consumes.",
          sources: ["R16", "R5", "R13"]
        }
      ]
    },
    {
      id: "maintenance", mam: "Platform maintenance: updates, bug fixes, hosting, and long-term technical upkeep", ruleId: "V9", cluster: "Rules, code & time",
      label: "Maintenance, Security & Ownership",
      question: "What happens in year four, when the contract ends?",
      why: "The group's 'Platform Maintenance' variable, expanded to carry software development and cybersecurity: patching, encryption, access control, open standards, repairability and the total cost of ownership all live here.",
      assumption: "Assumes a five-year horizon; a three-year vendor contract therefore has a measurable cliff. Security posture is treated as a property of the maintenance model, not a separate promise.",
      sources: ["R2", "R6", "R8", "R9", "R10", "R11", "R13", "R21"],
      options: [
        {
          id: "locked", label: "Proprietary, 3-year contract", hint: "Vendor patches and hosts; no local source access",
          effects: { durability: -8, privacy: 2, accountability: -6, environment: -4, workload: 4, inclusion: 2 },
          why: "A vendor security SLA reduces immediate local burden, but UNESCO notes edtech products change on average every 36 months and two-thirds of US education software licences were never used; lock-in makes year four a re-procurement cliff.",
          gains: "School IT staff are spared patching for three years.",
          loses: "Future budgets, and anyone who needs to inspect or migrate the system.",
          sources: ["R10", "R11", "R13"]
        },
        {
          id: "open", label: "Open standards, funded local upkeep", hint: "Budgeted patching, MFA, encryption, repair, local admins",
          effects: { durability: 14, privacy: 10, accountability: 6, environment: 4, workload: -6, inclusion: 2, fairness: 2, reach: 2 },
          why: "Applies the NPC's minimum security measures (MFA, AES-256, penetration testing, log monitoring, breach procedures) and the DPA IRR Rules VI-VII. Repair extends device life (most of that gain appears in X6, when there is a fleet to repair), and RA 10929 §7 discourages exclusive lock-in. Local admins still carry the work.",
          gains: "Year-five users, children's records, and the e-waste balance.",
          loses: "Local IT staff who own patching and repair as extra duties.",
          sources: ["R6", "R8", "R9", "R10", "R11"]
        },
        {
          id: "adhoc", label: "Unfunded, ad hoc", hint: "Schools patch, share accounts and improvise",
          effects: { durability: -16, privacy: -12, accountability: -4, environment: 6, workload: -12, reach: -4, inclusion: -4 },
          why: "The documented failure mode: Thailand's tablet programme saw roughly 30% of devices broken with a maintenance agreement unfulfilled; UNESCO notes 5% of ransomware attacks target education while few teacher programmes cover cybersecurity. Unpatched systems with shared accounts are a breach waiting to happen. The one positive is deliberately uncomfortable: buying nothing this year avoids the embodied carbon of new hardware. That is a short-horizon accounting artefact, not sustainability, and X6 removes it when a fleet was already bought.",
          gains: "This year's budget, briefly — and a flattering short-term carbon figure because nothing was purchased.",
          loses: "Everyone after the first failure, especially children's records.",
          sources: ["R11", "R10", "R6", "R8"]
        }
      ]
    },
    {
      id: "rollout", ruleId: "V10", cluster: "Rules, code & time",
      label: "Rollout Priority",
      question: "Who is served first when the budget cannot reach everyone?",
      why: "An ethically decisive variable: sequencing the same platform differently changes who benefits first, even with identical technology. ACM 1.1 explicitly asks that the least advantaged receive increased attention and priority.",
      assumption: "Assumes a fixed first-year budget, so prioritising harder sites means fewer total schools served in year one.",
      sources: ["R1", "R3", "R4", "R11", "R13", "R22"],
      options: [
        {
          id: "urban", label: "Connected urban schools first", hint: "Fastest coverage numbers, lowest unit cost",
          effects: { reach: -16, inclusion: 2, durability: 6, environment: 4, accountability: 2, workload: 2, fairness: -2 },
          why: "Easy to deliver and cheap per school, and it produces impressive early coverage statistics; but it widens the gap UNESCO documents between connected and rural schools.",
          gains: "Already-served schools, and the programme's first-year dashboard.",
          loses: "Isolated and IP communities, who wait longest for the least cost-effective sites.",
          sources: ["R11", "R1", "R13"]
        },
        {
          id: "equal", label: "Equal per region", hint: "A formula allocation across all divisions",
          effects: { reach: 2, durability: 4, environment: 2, accountability: 4, fairness: 2, inclusion: -2 },
          why: "Procedurally defensible and easy to audit, but equal shares of unequal need do not produce equal access: a last-mile school needs solar, a hub and localised content just to receive the same share as an urban school.",
          gains: "Every region gets something; the formula is easy to defend publicly.",
          loses: "The hardest schools, whose equal share is not enough.",
          sources: ["R1", "R11"]
        },
        {
          id: "lastmile", label: "Last-mile, IP & island schools first", hint: "Hardest sites funded first, even at higher cost",
          effects: { reach: 18, inclusion: 6, fairness: 8, accountability: 4, environment: -8, durability: -8, workload: -8, privacy: 2 },
          why: "DepEd defines last-mile schools by no electricity, over an hour's travel, multigrade classes and more than 75% IP learners; the 2025 electrification drive uses 'Walang iiwan' (nobody left behind). Solar, satellite and transport make it the most expensive and logistically fragile sequence.",
          gains: "The learners the system has historically reached last.",
          loses: "First-year coverage totals, the environment, and field staff workload.",
          sources: ["R1", "R3", "R4", "R11", "R13"]
        }
      ]
    }
  ];

  /* ---------------------------------------------------------------------------
     3. VARIABLE INTERACTIONS (8) — each uses a DIFFERENT pair of variables.
     One variable's effect genuinely depends on another's value.
     ------------------------------------------------------------------------- */
  var INTERACTIONS = [
    {
      id: "X1", pair: ["connectivity", "power"], name: "Charging is a precondition for syncing",
      why: "Offline-first or a community hub only delivers its reach gain if the devices can actually charge. DepEd's last-mile schools are defined partly by having no electricity, so offline software on an unpowered device is inert. Where solar or a generator exists, the same architecture works dramatically better.",
      assumption: "Assumes the sync model itself is sound and that power is available on school days; does not model battery degradation over years.",
      sources: ["R1", "R3", "R18", "R19"],
      branches: [
        { match: { connectivity: ["offline", "hub"], power: ["solar", "diesel"] }, label: "Offline-first + dependable off-grid power", effects: { reach: 8, inclusion: 2 },
          reason: "The 2025 Agusan del Norte pilot paired solar battery power with DICT connectivity; UNICEF paired offline hubs with solar in Zimbabwe. Together they unlock the offline architecture." },
        { match: { connectivity: ["offline", "hub"], power: ["grid"] }, label: "Offline-first without off-grid power", effects: { reach: -6, durability: -2 },
          reason: "The software is offline-ready but the hardware is dark, so the expected equity gain partly disappears and the deployment becomes harder to sustain." }
      ]
    },
    {
      id: "X2", pair: ["devices", "rollout"], name: "Ownership requirements compound disadvantage",
      why: "Prioritising the poorest schools while requiring families to supply devices cancels the intended equity gain. Conversely, giving the hardest schools their own devices produces a gain neither decision achieves alone. This is cumulative advantage, not two independent effects.",
      assumption: "Assumes no device subsidy or lending pool; if a subsidy existed, the penalty would not apply.",
      sources: ["R1", "R11", "R16"],
      branches: [
        { match: { devices: ["byod"], rollout: ["lastmile"] }, label: "BYOD + last-mile first", effects: { reach: -12, fairness: -4 },
          reason: "DepEd reports more than 75% IP learners in last-mile schools; UNESCO SEA finds the richest students almost eight times more likely to be connected at home. The two disadvantages multiply." },
        { match: { devices: ["one2one"], rollout: ["lastmile"] }, label: "1:1 devices + last-mile first", effects: { reach: 4, inclusion: 2 },
          reason: "Removing the ownership barrier lets a last-mile-first sequence actually reach the learners it was designed for." }
      ]
    },
    {
      id: "X3", pair: ["data", "governance"], name: "Oversight changes (but does not erase) the harm of collection",
      why: "The same telemetry is far more dangerous under closed vendor rules, because no one can see or contest its use. A co-governed system with appeals mitigates some harm through enforceable rights, but the DPA's proportionality principle still forbids excessive collection: oversight cannot make it proportionate.",
      assumption: "Assumes audit and appeal bodies have real authority; treats mitigation as partial, never full restoration.",
      sources: ["R5", "R7", "R9", "R13"],
      branches: [
        { match: { data: ["telemetry"], governance: ["vendor"] }, label: "Full telemetry + closed vendor rules", effects: { privacy: -12, accountability: -6 },
          reason: "RA 10929 §9 bans collecting even anonymous traffic data on free public internet; the DPA §16 rights are unusable when the controller is opaque." },
        { match: { data: ["telemetry"], governance: ["co"] }, label: "Full telemetry + appeals and councils", effects: { privacy: 4, accountability: 2 },
          reason: "Child-oriented transparency (NPC Advisory 2024-03) and a working appeal route recover some control, but the data still exists." }
      ]
    },
    {
      id: "X4", pair: ["ai", "training"], name: "Human oversight needs trained humans",
      why: "A teacher can only contest an automated placement if they have the time, confidence and training to recognise an error. UNESCO's GenAI guidance pairs human-centred AI with teacher training as one package; without training, 'human in the loop' is a rubber stamp.",
      assumption: "Assumes teachers are given formal authority to override, not merely a button.",
      sources: ["R12", "R10", "R13", "R26"],
      branches: [
        { match: { ai: ["auto"], training: ["oneoff"] }, label: "Full automation + one-off training", effects: { fairness: -10, accountability: -4 },
          reason: "No one is prepared to detect a bad automated decision; ACM 1.2 asks professionals to consider emergent harms from data aggregation." },
        { match: { ai: ["assist"], training: ["termly", "mentor"] }, label: "AI suggestions + trained teachers", effects: { fairness: 4, inclusion: 2 },
          reason: "Coached teachers can read, challenge and improve a suggestion, turning a nominal override into real oversight." }
      ]
    },
    {
      id: "X5", pair: ["maintenance", "data"], name: "Unpatched systems magnify data harm (cybersecurity)",
      why: "Collecting detailed or behavioural data on a system with no patching, shared accounts and no log monitoring multiplies breach risk. The DPA IRR Rules VI-VII and NPC guidance require organisational, physical and technical safeguards; UNESCO notes education is a ransomware target. Strong security controls mitigate but cannot justify excessive collection.",
      assumption: "Assumes 'ad hoc' implies missing MFA, encryption and patching; assumes no breach has happened yet, only elevated risk.",
      sources: ["R6", "R8", "R10", "R5", "R25"],
      branches: [
        { match: { maintenance: ["adhoc"], data: ["analytics", "telemetry"] }, label: "Rich data on unfunded infrastructure", effects: { privacy: -10, accountability: -2 },
          reason: "More data on a weaker system is a larger exposure, and there is no named owner for breach notification." },
        { match: { maintenance: ["open"], data: ["telemetry"] }, label: "Rich data with funded security controls", effects: { privacy: 4 },
          reason: "MFA, encryption, penetration testing and monitored logs reduce exposure, though the proportionality problem remains." }
      ]
    },
    {
      id: "X6", pair: ["maintenance", "devices"], name: "Repair capacity decides whether 1:1 devices become e-waste",
      why: "The environmental cost of a 1:1 fleet is not fixed at purchase; it depends on whether someone can repair it. UNESCO estimates extending all EU laptop lifetimes by one year is comparable to taking nearly a million cars off the road, while the Thai tablet programme lost roughly 30% of devices to breakage with an unfulfilled maintenance contract.",
      assumption: "Assumes spares and local repair skills exist under 'open'; assumes no take-back scheme under 'ad hoc'.",
      sources: ["R10", "R11", "R13", "R28"],
      branches: [
        { match: { maintenance: ["open"], devices: ["one2one"] }, label: "1:1 fleet with funded repair", effects: { environment: 10, durability: 4 },
          reason: "Repair and patching convert a high-embodied-carbon fleet into a long-lived one. This is the model's clearest positive synergy." },
        { match: { maintenance: ["open"], devices: ["shared"] }, label: "Shared sets with funded repair", effects: { environment: 4, durability: 2 },
          reason: "A smaller fleet still benefits from repair, though there is less hardware to save." },
        { match: { maintenance: ["adhoc"], devices: ["one2one"] }, label: "1:1 fleet with no maintenance", effects: { environment: -8, durability: -4 },
          reason: "Broken devices are replaced early or abandoned. This also cancels the short-term 'we bought nothing' gain that unfunded maintenance otherwise shows." },
        { match: { maintenance: ["adhoc"], devices: ["shared"] }, label: "Shared sets with no maintenance", effects: { environment: -4 },
          reason: "A broken shared cart takes a whole class offline, so the apparent short-term gain disappears faster." }
      ]
    },
    {
      id: "X7", pair: ["governance", "ai"], name: "You cannot appeal a decision nobody can explain",
      why: "Automated decisions under closed vendor rules remove both explanation and recourse at once. ACM 1.3 requires full disclosure of system limitations; the DPA gives data subjects a right to object. Published rules plus a real appeals body restore some contestability.",
      assumption: "Assumes audit logs survive vendor changes and are readable by non-technical reviewers.",
      sources: ["R13", "R10", "R12", "R5"],
      branches: [
        { match: { governance: ["vendor"], ai: ["assist", "auto"] }, label: "Automated decisions behind closed rules", effects: { accountability: -8, fairness: -4 },
          reason: "UNESCO found most edtech evidence is vendor-supplied, so the affected family has neither the logic nor an independent check." },
        { match: { governance: ["co"], ai: ["assist"] }, label: "AI suggestions under co-governance", effects: { accountability: 4, fairness: 4 },
          reason: "A logged, overridable suggestion reviewed by a community council is contestable in practice." }
      ]
    },
    {
      id: "X8", pair: ["language", "training"], name: "Local-language content needs prepared teachers",
      why: "Co-designed mother-tongue and IPEd materials only work when teachers are oriented to use them; DepEd's IPEd framework explicitly pairs community partnership with teacher retooling, and UNESCO shows hardware or content without pedagogy fails. Untrained teachers turn good materials into extra preparation work.",
      assumption: "Assumes the materials themselves are quality-assured; this interaction is about teacher readiness, not content quality.",
      sources: ["R16", "R17", "R10", "R15"],
      branches: [
        { match: { language: ["local"], training: ["oneoff"] }, label: "Co-designed content + one-off training", effects: { inclusion: -6, workload: -4 },
          reason: "Teachers cannot scaffold in a language they were never prepared to teach in; localisation becomes a burden." },
        { match: { language: ["local"], training: ["termly", "mentor"] }, label: "Co-designed content + ongoing coaching", effects: { inclusion: 4 },
          reason: "Coaching turns community-authored materials into usable lessons, which is why DepEd retooled thousands of IPEd teachers." }
      ]
    }
  ];

  /* ---------------------------------------------------------------------------
     4. NON-COMPENSATORY CONSTRAINTS (rights-based, NOT additive scores)
     These flags do not change any number. They exist because a purely additive
     model would let a high reach score "pay for" a rights violation.
     ------------------------------------------------------------------------- */
  var CONSTRAINTS = [
    { id: "C1", test: function (s) { return s.privacy < 35; }, label: "Rights floor breached: privacy",
      text: "Privacy & Digital Rights is below 35. Under a rights-based reading of the Data Privacy Act, this is not offset by gains elsewhere.",
      sources: ["R5", "R7"] },
    { id: "C2", test: function (s) { return s.fairness < 30; }, label: "Rights floor breached: contestability",
      text: "Algorithmic Fairness is below 30. High-stakes decisions that no one can challenge are a procedural wrong, not merely a low score.",
      sources: ["R12", "R13"] },
    { id: "C3", test: function (s) { return s.reach < 40; }, label: "Least-advantaged principle breached",
      text: "Reach Equity is below 40. ACM 1.1 asks that the needs of the least advantaged receive increased attention and priority; a platform that works only for already-connected schools fails the project's own purpose.",
      sources: ["R13", "R1", "R11"] }
  ];

  /* Display-only ethical lenses. They change emphasis, never a number. */
  var LENSES = [
    { id: "all", label: "All eight", note: "The complete set. No single overall verdict is produced.",
      focus: INDICATORS.map(function (i) { return i.id; }) },
    { id: "utilitarian", label: "Aggregate welfare", note: "Utilitarian reading: the descriptive mean of all eight indices. Shown only as context, never as a verdict.",
      focus: INDICATORS.map(function (i) { return i.id; }) },
    { id: "rights", label: "Rights & duties", note: "Deontological reading: children's data, contestability and redress cannot be traded away.",
      focus: ["privacy", "fairness", "accountability"] },
    { id: "justice", label: "Justice as fairness", note: "Rawlsian / ACM 1.1 reading: look first at who is worst off, including the teachers who carry the work.",
      focus: ["reach", "inclusion", "workload"] },
    { id: "professional", label: "Professional responsibility", note: "ACM 1.1, 1.2, 1.3 and 3.7: full disclosure, avoiding harm, and special care for systems that become public infrastructure.",
      focus: ["durability", "accountability", "environment"] }
  ];

  /* Starting configurations. These are bundles of decisions, NOT story branches. */
  var PRESETS = [
    { id: "P1", label: "Fast national coverage", state: [0, 0, 0, 0, 0, 1, 1, 0, 0, 0],
      note: "Cheapest, quickest launch: cloud-only, BYOD, urban schools first." },
    { id: "P2", label: "Last-mile first, low-data", state: [2, 2, 2, 2, 1, 0, 0, 2, 1, 2],
      note: "Community hubs, solar, co-designed content, minimal data, no automation." },
    { id: "P3", label: "High-tech, high-surveillance", state: [0, 2, 1, 1, 1, 2, 2, 0, 0, 1],
      note: "Maximum telemetry and automation on diesel-backed proprietary infrastructure." },
    { id: "P4", label: "Repairable & funded", state: [1, 1, 2, 1, 1, 0, 1, 1, 1, 1],
      note: "Offline-first, shared devices, published rules, open standards, termly coaching." }
  ];
  var DEFAULT_STATE = PRESETS[3].state.slice();

  /* ---------------------------------------------------------------------------
     5. REFERENCES — real, verifiable sources. Rule ids cite these.
     ------------------------------------------------------------------------- */
  var REFERENCES = [
    { id: "R1", type: "Government policy", year: 2019,
      cite: "Department of Education (Philippines). DepEd's Last Mile Schools Program to address gaps in isolated, disadvantaged areas. Press release, 22 July 2019.",
      url: "https://www.deped.gov.ph/2019/07/22/depeds-last-mile-schools-program-to-address-gaps-in-",
      usedFor: "Definition of last-mile schools: no electricity, >1 hour travel, multigrade, >75% IP learners; ~7,144 schools." },
    { id: "R2", type: "Government programme profile", year: 2024,
      cite: "Department of Education. Major Projects, Programs and Activities Profile FY 2024 (Last Mile Schools; DepEd Computerization Program, DO 16 s. 2023).",
      url: "https://www.deped.gov.ph/wp-content/uploads/Major-Projects-Program-and-Activities-Profile-FY-2024.pdf",
      usedFor: "Solar panels for off-grid schools; national device provision programmes." },
    { id: "R3", type: "Government news", year: 2025,
      cite: "Philippine Information Agency. Gov't brings electricity, internet to last-mile Agusan Norte school (NEA electrification + DICT Free Wi-Fi + solar battery).",
      url: "https://pia.gov.ph/news/govt-brings-electricity-internet-to-last-mile-agusan-norte-school/",
      usedFor: "Solar battery pilot; target of 100% last-mile school electrification by 2028." },
    { id: "R4", type: "Government news", year: 2025,
      cite: "Philippine Information Agency. PBBM's Last Mile Schools Program ensures education in remote communities (solar + connectivity to 11 schools; tablet deliveries).",
      url: "https://pia.gov.ph/press-release/pbbms-last-mile-schools-program-ensures-education-in-remote-communities",
      usedFor: "Real cases of pairing solar power, connectivity and devices." },
    { id: "R5", type: "Statute", year: 2012,
      cite: "Republic of the Philippines. Republic Act No. 10173, Data Privacy Act of 2012, especially §§11-13, 16, 20.",
      url: "https://privacy.gov.ph/data-privacy-act/",
      usedFor: "Transparency, legitimate purpose, proportionality; data-subject rights; security obligation." },
    { id: "R6", type: "Regulation", year: 2016,
      cite: "National Privacy Commission. Implementing Rules and Regulations of RA 10173 (Rules VI-VII on security measures; Rule IX on breach notification).",
      url: "https://www.privacy.gov.ph/wp-content/uploads/2016/08/10173-IRR-25-Aug-2016.pdf",
      usedFor: "Organisational, physical and technical security measures; breach duties." },
    { id: "R7", type: "Regulator advisory", year: 2024,
      cite: "National Privacy Commission. Advisory No. 2024-03, Guidelines on Child-Oriented Transparency, 17 December 2024.",
      url: "https://privacy.gov.ph/wp-content/uploads/2024/12/Advisory-2024.12.17-Guidelines-on-Child-Oriented-Transparency-w-SGD.pdf",
      usedFor: "Best interests of the child, child privacy impact assessment, plain-language notices." },
    { id: "R8", type: "Regulator briefing", year: 2026,
      cite: "DepEd Caraga. NPC underscores responsible data handling in DepEd during the 2025 National Planning Conference ('Do Not Over-Collect'; minimum security measures).",
      url: "https://caraga.deped.gov.ph/news/news-release-f09d97a1f09d97aef09d9881f09d97b6f09d97bcf09d97bbf09d97aef09d97b9-f09d97a3f09d97bff09d97b6f09d9883f09d97aef09d97b0f09d9886",
      usedFor: "Proportionality, MFA, AES-256, penetration testing, log monitoring. VERIFY PUBLICATION DATE before submission: the article notes the 2025 conference was postponed into 2026." },
    { id: "R9", type: "Statute", year: 2017,
      cite: "Republic of the Philippines. Republic Act No. 10929, Free Internet Access in Public Places Act, §§4, 7, 9, 11.",
      url: "https://www.senate.gov.ph/republic_acts/ra%2010929.pdf",
      usedFor: "Public basic education institutions as covered sites; ban on exclusivity arrangements; §9 ban on collecting even anonymous traffic data; child protection." },
    { id: "R10", type: "International report", year: 2023,
      cite: "UNESCO. Global Education Monitoring Report 2023: Technology in education: A tool on whose terms?",
      url: "https://gem-report-2023.unesco.org/",
      usedFor: "40% of primary schools connected; 72% of poorest unreached; devices without pedagogy fail; 36-month product cycle; long-term costs; 89% of 163 edtech products could survey children; only 16% of countries guarantee education data privacy; laptop-life extension emissions; 5% of ransomware attacks target education." },
    { id: "R11", type: "International regional report", year: 2023,
      cite: "UNESCO GEM Report Team & SEAMEO. 2023 Southeast Asia Report: Technology in education — A tool on whose terms?",
      url: "https://www.unesco.org/gem-report/en/node/668",
      usedFor: "Richest students ~8x more likely connected at home; only half of rural primary schools connected; TCO where initial investment is ~25%; Thai tablet breakage ~30%; Philippine ICT coordinators and impact evaluation; e-waste policy gap." },
    { id: "R12", type: "International guidance", year: 2023,
      cite: "UNESCO. Guidance for generative AI in education and research; and UNESCO press release, Governments must quickly regulate generative AI in schools, 7 September 2023.",
      url: "https://www.unesco.org/en/articles/unesco-governments-must-quickly-regulate-generative-ai-schools",
      usedFor: "Human-centred approach, age limit of 13, teacher training, Global North bias in training data, <10% of schools had institutional AI policies." },
    { id: "R13", type: "Professional code", year: 2018,
      cite: "Association for Computing Machinery. ACM Code of Ethics and Professional Conduct (2018), principles 1.1, 1.2, 1.3 and 3.7.",
      url: "https://ethics.acm.org",
      usedFor: "Public good, priority to the least advantaged, avoid harm, full disclosure of limitations, special care for infrastructure systems." },
    { id: "R14", type: "Statute / government explainer", year: 2024,
      cite: "Republic Act No. 12027 (lapsed into law 10 October 2024), discontinuing mother tongue as medium of instruction K-3; PIA explainer and DepEd notice on the draft IRR.",
      url: "https://pia.gov.ph/news/new-law-ends-use-of-mother-tongue-as-instruction-medium-for-kindergarten-to-grade-3/",
      usedFor: "Current legal default of Filipino and English, with regional languages supplementary and optional mother-tongue use in monolingual classes." },
    { id: "R15", type: "Government FAQ", year: 2024,
      cite: "Department of Education. Frequently Asked Questions on the Policy Guidelines on the Implementation of the MATATAG Curriculum (DO 010, s. 2024).",
      url: "https://www.deped.gov.ph/wp-content/uploads/FAQs-ON-THE-MATATAG-CURRICULUM.pdf",
      usedFor: "First language remains medium of teaching in K-3; Mother Tongue no longer a separate learning area in the 2016 BEC." },
    { id: "R16", type: "Department order", year: 2015,
      cite: "Department of Education. DepEd Order No. 32, s. 2015: Adopting the Indigenous Peoples Education Curriculum Framework.",
      url: "https://www.deped.gov.ph/wp-content/uploads/2015/07/DO_s2015_32.pdf",
      usedFor: "Institutionalised partnership with IP communities, culture-responsive content, teacher orientation, mother-tongue-based materials." },
    { id: "R17", type: "Government programme report", year: 2021,
      cite: "Department of Education. DepEd marks 1st decade of Indigenous Peoples Education Program with 2.5M learners served.",
      url: "https://deped.gov.ph/2021/10/08/deped-marks-1st-decade-of-indigenous-peoples-education-program",
      usedFor: "2.529 million IP learners in 42,176 public schools; use of local language and elders as teachers." },
    { id: "R18", type: "Field case", year: 2023,
      cite: "UNICEF Philippines. The Learning Passport: Helping learners get back on track in typhoon-affected schools (offline hub devices in Dinagat Islands and Southern Leyte).",
      url: "https://unicef.org/philippines/stories/learning-passport-helping-learners-get-back-track-typhoon-affected-schools",
      usedFor: "Offline LAN hub serving content with zero internet; teacher professional-development effects." },
    { id: "R19", type: "Field case", year: 2023,
      cite: "UNICEF. Bridging learning gaps: Improving digital learning access for offline and hard-to-reach communities (Offline Learning Passport 2023 update).",
      url: "https://www.unicef.org/learningpassport/stories/bridging-learning-gaps-improving-digital-learning-access-offline-and-hard-reach-communities",
      usedFor: "77 Philippine hubs, 345 teachers and 37 DepEd division staff trained; solar paired with offline hubs elsewhere." },
    { id: "R20", type: "Regulator opinion", year: 2025,
      cite: "National Privacy Commission. Privacy Policy Office Advisory Opinion No. 2025-017, Re: Right to access school records, 26 December 2025.",
      url: "https://privacy.gov.ph/wp-content/uploads/2026/01/NPC-Advisory-Opinion-No.-2025-017_Redactedv2.pdf",
      usedFor: "Learner records are sensitive personal information; minors exercise rights through parents/guardians." },
    { id: "R21", type: "Government plan", year: 2025, from: "sir",
      cite: "Department of Education. Quality Basic Education Development Plan 2025-2035, Annex 5: Advancing Digitalization in the Philippine Basic Education System.",
      url: "https://www.deped.gov.ph/wp-content/uploads/Quality-Basic-Education-Development-Plan-QBEDP-2025-to-2035-29-July-2025.pdf",
      usedFor: "Philippine education digitalization context: infrastructure, equipment, platforms, data systems, governance, and sustainability." },
    { id: "R22", type: "Department order", year: 2022, from: "sir",
      cite: "Department of Education. DepEd Order No. 024, s. 2022: Adoption of the Basic Education Development Plan 2030.",
      url: "https://www.deped.gov.ph/wp-content/uploads/2022/05/DO_s2022_024.pdf",
      usedFor: "Identifies hardware, supportive digital devices, electricity, internet bandwidth, and the needs of rural and remote schools." },
    { id: "R23", type: "International report", year: 2023, from: "sir",
      cite: "UNESCO. Recommendations from the 2023 Global Education Monitoring Report.",
      url: "https://gem-report-2023.unesco.org/recommendations/",
      usedFor: "Context-appropriate design; teacher and learner participation in design, monitoring and evaluation; training; multiple languages; support for marginalized learners." },
    { id: "R24", type: "Regulator advisory", year: 2020, from: "sir",
      cite: "National Privacy Commission, Data Privacy Council Education Sector. Education Sector Advisory No. 2020-1.",
      url: "https://privacy.gov.ph/wp-content/uploads/2023/05/DP-Council-Education-Sector-Advisory-No.-2020-1.pdf",
      usedFor: "Online-learning data protection principles, accountability of schools, and the treatment of education information." },
    { id: "R25", type: "Regulator guidance", year: "n.d.", from: "sir",
      cite: "National Privacy Commission. Online learning guidelines issued to help protect student privacy and reduce data breaches in schools.",
      url: "https://privacy.gov.ph/online-learning-guidelines-issued-to-help-protect-student-privacy-and-reduce-data-breaches-in-schools/",
      usedFor: "LMS platforms, student records, grades, recordings, security and data sharing; fairness when learners have technical difficulties." },
    { id: "R26", type: "International framework", year: "n.d.", from: "sir",
      cite: "UNESCO. ICT Competency Framework for Teachers.",
      url: "https://www.unesco.org/en/digital-competencies-skills/ict-cft",
      usedFor: "Teacher digital competencies and professional development." },
    { id: "R27", type: "Technical standard", year: "n.d.", from: "sir",
      cite: "W3C. Web Content Accessibility Guidelines (WCAG) 2.2.",
      url: "https://www.w3.org/TR/WCAG/",
      usedFor: "International technical guidance for accessible web content and interfaces." },
    { id: "R28", type: "International report", year: 2024, from: "sir",
      cite: "ITU and UNITAR. The Global E-waste Monitor 2024.",
      url: "https://www.itu.int/en/ITU-D/Environment/Pages/Publications/The-Global-E-waste-Monitor-2024.aspx",
      usedFor: "Growing global e-waste and the gap between e-waste generated and formally collected and recycled; device lifecycle." },
    { id: "R29", type: "Journal article", year: 2024, from: "princess",
      cite: "Maro, S. H., Kondoro, A. W., Mtebe, J. S., Proctor, J., Komba, A., & Haßler, B. Exploring the feasibility of deploying technology enhanced school-based teacher continuous professional development in internet-limited environments in Tanzania. International Review of Research in Open and Distributed Learning, 25(2).",
      url: "https://www.irrodl.org/index.php/irrodl/article/download/7428/6063/45404",
      usedFor: "Raspberry Pi and tablets as offline local servers hosting an LMS in eight Tanzanian schools; no significant difference in performance or cost." },
    { id: "R30", type: "Working paper (preprint)", year: 2026, from: "princess",
      cite: "Swai, C., Hennessy, S., Chachage, K., Koomar, S., Adam, T., & Mtenzi, F. Leveraging technology for scaling teacher professional development: Insights into usage, challenges, and opportunities in rural Tanzania. EdTech Hub.",
      url: "https://docs.edtechhub.org/lib/FDJ3ET3C/download/L3MX4TS8",
      usedFor: "Unreliable electricity, limited connectivity and data costs as barriers; teachers with devices could not engage consistently; school-level peer support and ICT champions." },
    { id: "R31", type: "Systematic review", year: 2026, from: "princess",
      cite: "Contreras Rivera, L., Puma Mamani, I., Paz Campaña, A. E., & Urraca Vergara, E. M. Educación pública, equidad y acceso digital: revisión sistemática de políticas inclusivas en entornos de aprendizaje híbrido. Revista InveCom, 6(3). https://doi.org/10.5281/zenodo.17490252",
      url: "https://ve.scielo.org/scielo.php?script=sci_arttext&pid=S2739-00632026000303052&lng=es&nrm=iso",
      usedFor: "24 studies (PRISMA): rural, Indigenous, disabled and low-connectivity learners most affected; devices and platforms fall short without inclusive policy, teacher training and culturally relevant curriculum." },
    { id: "R32", type: "Journal article", year: 2025, from: "princess",
      cite: "Sinha, S. Teacher professional development in technology-enhanced learning environments: Successful models for Indian educators to succeed in digital classrooms. Indian Journal of Educational Technology, 7(2).",
      url: "https://journals.ncert.gov.in/IJET/article/download/1423/388",
      usedFor: "Kerala ICT case findings: 37% higher technology integration with professional learning communities; 52% higher implementation for teacher-led programmes." },
    { id: "R33", type: "Practitioner guide", year: "n.d.", from: "princess",
      cite: "State Educational Technology Directors Association (SETDA). Transformative digital learning: A guide to implementation. Operations.",
      url: "https://digitallearning.setda.org/operations/",
      usedFor: "Total cost of ownership items; paying annual licences after a grant ends; service plans in purchasing contracts." },
    { id: "R34", type: "Vendor article", year: 2026, from: "princess",
      cite: "Wetmore, J. Going digital? The build-or-buy decision in 2026. Content2Classroom.",
      url: "https://www.content2classroom.com/insight/going-digital-the-build-or-buy-decision-in-2026",
      usedFor: "Practitioner guidance: custom platform cost almost always underestimated; data minimization; FERPA, COPPA and WCAG compliance never stops." },
    { id: "R35", type: "Working paper", year: 2026, from: "princess",
      cite: "Yarrow, N., Trucano, M., Rodon, G., De Simone, M., & Bentil, E. Costing AI use in education in low- and middle-income countries (Education & Skills Working Paper No. 27). World Bank.",
      url: "https://documents1.worldbank.org/curated/en/099317007132640857/pdf/IDU-1709a634-79e8-45b6-8f67-1e1c901644d7.pdf",
      usedFor: "Pilots underfund upkeep, retraining, device replacement, data governance and upgrades; recurring costs dominate at scale; baseline data and legal tasks." },
    { id: "R36", type: "International report", year: 2025, from: "princess",
      cite: "Day, E., Byrne, J., & Penagos, M. Data governance for EdTech. UNICEF Innocenti – Global Office of Research and Foresight.",
      url: "https://www.unicef.org/innocenti/media/11611/file/UNICEF-Innocenti-Data-Governance-Education-Technology-2025.pdf",
      usedFor: "Schools as data controllers lacking expertise; redress pathways for children and families; children's views in risk assessments." },
    { id: "R37", type: "Parliamentary evidence", year: 2026, from: "princess",
      cite: "SafeScreens. Written evidence AIE0167 to the House of Commons Education Committee inquiry on the use of artificial intelligence and EdTech in education.",
      url: "https://committees.parliament.uk/writtenevidence/165148/html/",
      usedFor: "Weak limits on pupil data use in contracts; schools lack capacity to audit suppliers; parental consent, certification and participatory governance." },
    { id: "R38", type: "Working paper", year: 2022, from: "princess",
      cite: "Hillman, V. Edtech procurement matters: It needs a coherent solution, clear governance and market standards (Social Policy Working Paper 02-22). London School of Economics and Political Science.",
      url: "https://www.lse.ac.uk/social-policy/Assets/Documents/PDF/working-paper-series/02-22-Hillman.pdf",
      usedFor: "Privacy checks in procurement are voluntary and often after purchase; case for minimum standards." },
    { id: "R39", type: "International report", year: 2026, from: "princess",
      cite: "UNICEF & EdTech Hub. Shaping the future of digital education: A global conversation on how to move beyond digital as usual.",
      url: "https://www.unicef.org/digitaleducation/media/3551/file/J0804%20UNICEF%20x%20EdTech%20Hub_Global_Report_WEB_AW.pdf.pdf",
      usedFor: "High-privacy defaults and minimized data collection before tools reach schools; recurring costs need domestic budgets before donor financing ends." },
    { id: "R40", type: "Commentary", year: 2018, from: "princess",
      cite: "Selwyn, N. EdTech is killing us all: Facing up to the environmental consequences of digital education. Monash Lens, 25 October 2018.",
      url: "https://lens.monash.edu/edtech-is-killing-us-all/",
      usedFor: "70 to 80% of a device's lifetime energy is used in manufacture; e-waste pollution in some of the poorest regions." },
    { id: "R41", type: "Report", year: "n.d.", from: "princess",
      cite: "Environmental impact of EdTech: The hidden costs of digital learning. EdTech Hub evidence library.",
      url: "https://docs.edtechhub.org/lib/3U5G6LR3",
      usedFor: "Energy, carbon and e-waste costs of edtech; e-waste falls disproportionately on vulnerable communities." }
  ];

  /* ---------------------------------------------------------------------------
     6. ENGINE — deterministic, additive, clamped. No randomness, no AI, no I/O.
     ------------------------------------------------------------------------- */
  function clamp(n) { return Math.max(0, Math.min(100, n)); }

  function matches(condition, state) {
    for (var varId in condition) {
      if (!Object.prototype.hasOwnProperty.call(condition, varId)) continue;
      var idx = -1;
      for (var i = 0; i < VARIABLES.length; i++) if (VARIABLES[i].id === varId) { idx = i; break; }
      if (idx < 0) return false;
      var chosen = VARIABLES[idx].options[state[idx]];
      if (!chosen || condition[varId].indexOf(chosen.id) === -1) return false;
    }
    return true;
  }

  function compute(state) {
    var raw = {}, trace = {}, i;
    for (i = 0; i < INDICATORS.length; i++) { raw[INDICATORS[i].id] = 50; trace[INDICATORS[i].id] = []; }

    var decisions = [], fired = [], x, b, k;

    for (i = 0; i < VARIABLES.length; i++) {
      var v = VARIABLES[i];
      var opt = v.options[state[i]] || v.options[0];
      decisions.push({ variable: v, option: opt });
      for (k in opt.effects) {
        if (!Object.prototype.hasOwnProperty.call(opt.effects, k)) continue;
        var d = opt.effects[k];
        if (!d || raw[k] === undefined) continue;
        raw[k] += d;
        trace[k].push({ kind: "base", ruleId: v.ruleId, label: v.label + " → " + opt.label, delta: d, sources: opt.sources || v.sources });
      }
    }

    for (x = 0; x < INTERACTIONS.length; x++) {
      var inter = INTERACTIONS[x];
      for (b = 0; b < inter.branches.length; b++) {
        var branch = inter.branches[b];
        if (!matches(branch.match, state)) continue;
        fired.push({ interaction: inter, branch: branch });
        for (k in branch.effects) {
          if (!Object.prototype.hasOwnProperty.call(branch.effects, k)) continue;
          var e = branch.effects[k];
          if (!e || raw[k] === undefined) continue;
          raw[k] += e;
          trace[k].push({ kind: "interaction", ruleId: inter.id, label: inter.id + " · " + branch.label, delta: e, sources: inter.sources });
        }
      }
    }

    var scores = {}, capped = {};
    for (i = 0; i < INDICATORS.length; i++) {
      var id = INDICATORS[i].id;
      capped[id] = raw[id] > 100 || raw[id] < 0;
      scores[id] = clamp(raw[id]);
    }

    var flags = [];
    for (i = 0; i < CONSTRAINTS.length; i++) if (CONSTRAINTS[i].test(scores)) flags.push(CONSTRAINTS[i]);

    var mean = Math.round(INDICATORS.reduce(function (a, ind) { return a + scores[ind.id]; }, 0) / INDICATORS.length);

    return {
      state: state.slice(), scores: scores, raw: raw, capped: capped, trace: trace,
      decisions: decisions, fired: fired, flags: flags, mean: mean
    };
  }

  /* Everything the site needs, in one object. */
  globalThis.MODEL = {
    AREAS: AREAS, INDICATORS: INDICATORS, VARIABLES: VARIABLES, INTERACTIONS: INTERACTIONS,
    CONSTRAINTS: CONSTRAINTS, LENSES: LENSES, PRESETS: PRESETS, DEFAULT_STATE: DEFAULT_STATE,
    REFERENCES: REFERENCES, compute: compute, clamp: clamp,
    BASELINE: 50,
    WEIGHT_TIERS: [
      { size: "±2 – ±6", meaning: "Indirect or secondary consequence; one supporting source, or a mechanism argued by analogy." },
      { size: "±8 – ±12", meaning: "Direct, well-documented mechanism; at least one primary source (law, DepEd/UNESCO/UNICEF report)." },
      { size: "±14 – ±22", meaning: "Several converging sources or an explicit legal requirement; used sparingly so no single choice can dominate." }
    ]
  };

  if (typeof module !== "undefined" && module.exports) module.exports = globalThis.MODEL;
})();
