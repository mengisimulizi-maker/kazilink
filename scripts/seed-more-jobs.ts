/**
 * CATALOG EXPANSION SEED (development sample data).
 * Adds verified employers and realistic listings across every category so the
 * marketplace demonstrates real depth: pagination, filters, New badges,
 * featured rotation and a live admin review queue.
 * Idempotent: skips if the expansion marker employer already exists.
 * Run: npx tsx scripts/seed-more-jobs.ts
 */
import "dotenv/config";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { db, pool } from "../src/db";
import { users, employers, jobCategories, jobs } from "../src/db/schema";
import { eq } from "drizzle-orm";

const scrypt = promisify(scryptCb) as (p: string, s: string, n: number) => Promise<Buffer>;
async function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);
const days = (n: number) => new Date(Date.now() + n * 24 * 3600 * 1000);
const hoursAgo = (n: number) => new Date(Date.now() - n * 3600 * 1000);

type JobDef = {
  emp: string; cat: string; title: string; loc: string;
  type: "full_time" | "part_time" | "contract" | "internship" | "temporary" | "remote";
  exp: "entry" | "mid" | "senior" | "executive";
  edu: "any" | "certificate" | "diploma" | "degree" | "masters" | "phd";
  min: number; max: number; skills: string; d: string; r: string; age: number; featured?: boolean;
};

const EMPLOYERS = [
  { key: "tembo", name: "Tembo Construction Group", industry: "Construction & Engineering", email: "hr@temboconstruction.co.tz", phone: "+255700000010", location: "Dar es Salaam", website: "https://temboconstruction.co.tz",
    description: "Tembo Construction Group delivers roads, commercial buildings and water infrastructure across Tanzania. 300+ staff, ISO-certified processes, and a pipeline of public and private projects through 2030." },
  { key: "bahari", name: "Bahari Hotels & Resorts", industry: "Hospitality & Tourism", email: "careers@baharihotels.co.tz", phone: "+255700000011", location: "Zanzibar", website: "https://baharihotels.co.tz",
    description: "Bahari Hotels & Resorts operates three beach resorts and a city hotel in Zanzibar and Dar es Salaam. We employ 220 people and are known for warm service and serious staff development." },
  { key: "mwanza", name: "Mwanza Medical Centre", industry: "Healthcare", email: "jobs@mwarzamedical.co.tz", phone: "+255700000012", location: "Mwanza", website: "https://mwarzamedical.co.tz",
    description: "Mwanza Medical Centre is a 120-bed private hospital serving the Lake Zone with surgery, maternity, paediatrics and diagnostics. We invest heavily in clinical training and modern equipment." },
  { key: "kibo", name: "Kibo Foods Distributors", industry: "FMCG & Distribution", email: "hr@kibofoods.co.tz", phone: "+255700000013", location: "Dodoma", website: "https://kibofoods.co.tz",
    description: "Kibo Foods distributes staple and packaged foods to 4,000+ retailers across central Tanzania from depots in Dodoma, Singida and Morogoro. Growing 30% year on year." },
  { key: "pwani", name: "Pwani Community Bank", industry: "Banking & Finance", email: "careers@pwanibank.co.tz", phone: "+255700000014", location: "Dar es Salaam", website: "https://pwanibank.co.tz",
    description: "Pwani Community Bank is a licensed microfinance bank with 14 branches serving SMEs and coastal communities. Digital-first, people-first, and proudly Tanzanian." },
  { key: "elimu", name: "Elimu Bora Schools", industry: "Education", email: "hr@elimubora.co.tz", phone: "+255700000015", location: "Arusha", website: "https://elimubora.co.tz",
    description: "Elimu Bora Schools runs a nursery, primary and secondary campus in Arusha with 900 students and a reputation for excellent results and happy teachers." },
  { key: "uhuru", name: "Uhuru Safari Expeditions", industry: "Tourism & Travel", email: "jobs@uhurusafari.co.tz", phone: "+255700000016", location: "Arusha", website: "https://uhurusafari.co.tz",
    description: "Uhuru Safari Expeditions runs premium small-group safaris across the northern circuit — Serengeti, Ngorongoro, Tarangire and Manyara. 40 guides, 25 vehicles, 5-star reviews." },
  { key: "bongo", name: "Bongo Tech Solutions", industry: "Technology & IT", email: "careers@bongotech.co.tz", phone: "+255700000017", location: "Dar es Salaam", website: "https://bongotech.co.tz",
    description: "Bongo Tech Solutions builds payments, logistics and agritech software used by 200+ businesses in East Africa. Remote-friendly, 45 engineers, serious about craft." },
  { key: "nishati", name: "Nishati Power Services", industry: "Energy & Utilities", email: "hr@nishatipower.co.tz", phone: "+255700000018", location: "Mbeya", website: "https://nishatipower.co.tz",
    description: "Nishati Power Services installs and maintains solar mini-grids and industrial backup power across the southern highlands. 80 technicians and engineers, growing fast." },
] as const;

const JOBS: JobDef[] = [
  // ── Technology & IT ─────────────────────────────────────────────────────────
  { emp: "bongo", cat: "technology-it", title: "Senior Software Engineer (Payments)", loc: "Dar es Salaam (Hybrid)", type: "full_time", exp: "senior", edu: "degree", min: 3500000, max: 5500000, age: 5, featured: true,
    skills: "Node.js, PostgreSQL, TypeScript, Payment APIs, System design",
    d: "Own the services that move money for 200+ businesses. You will design and ship payment integrations, lead code reviews, and mentor a squad of four engineers in a calm, craft-focused team.",
    r: "• Design and ship payment service features end-to-end\n• Lead code reviews and technical design sessions\n• Mentor mid-level engineers\n• Own reliability for your services" },
  { emp: "bongo", cat: "technology-it", title: "Frontend Developer (React)", loc: "Remote — Tanzania", type: "remote", exp: "mid", edu: "degree", min: 1800000, max: 2800000, age: 14,
    skills: "React, TypeScript, Tailwind CSS, REST APIs",
    d: "Build the dashboards our merchants live in all day. You will turn Figma designs into fast, accessible interfaces and work directly with product and backend engineers.",
    r: "• Ship React features weekly\n• Keep our component library healthy\n• Profile and fix performance issues" },
  { emp: "bongo", cat: "technology-it", title: "DevOps Engineer", loc: "Remote — Tanzania", type: "remote", exp: "mid", edu: "degree", min: 2200000, max: 3400000, age: 52,
    skills: "AWS, Docker, Kubernetes, Terraform, CI/CD",
    d: "Keep our production platform boring — in the best way. You will own CI/CD, infrastructure as code, and observability for a payments platform that cannot afford surprises.",
    r: "• Maintain Kubernetes clusters and Terraform stacks\n• Improve deployment pipelines\n• Own alerting and on-call tooling" },
  { emp: "bongo", cat: "technology-it", title: "QA Analyst", loc: "Dar es Salaam", type: "full_time", exp: "mid", edu: "diploma", min: 1200000, max: 1800000, age: 90,
    skills: "Test planning, Cypress, Postman, SQL",
    d: "Guard the quality of releases used by thousands of merchants. You will design test plans, grow our automated suite, and work embedded in a product squad.",
    r: "• Write and maintain automated tests\n• Run regression before releases\n• Reproduce and document defects clearly" },
  { emp: "bongo", cat: "technology-it", title: "IT Support Technician", loc: "Dar es Salaam", type: "full_time", exp: "entry", edu: "diploma", min: 700000, max: 1000000, age: 130,
    skills: "Windows, Networks, Helpdesk, Google Workspace",
    d: "Be the friendly first line of support for our 45-person office and remote staff. Laptops, accounts, networks, printers — you keep everyone productive.",
    r: "• Resolve helpdesk tickets\n• Manage device setup and accounts\n• Maintain office network and meeting rooms" },
  { emp: "bongo", cat: "technology-it", title: "Product Manager — Agritech", loc: "Dar es Salaam (Hybrid)", type: "full_time", exp: "senior", edu: "degree", min: 3000000, max: 4500000, age: 170,
    skills: "Product discovery, Roadmapping, Analytics, Agile",
    d: "Own our agritech product line used by farmer cooperatives. You will run discovery with users in the field, define the roadmap, and ship with a dedicated squad.",
    r: "• Run user discovery and prioritise the roadmap\n• Define specs and acceptance criteria\n• Track adoption and outcome metrics" },
  { emp: "tembo", cat: "technology-it", title: "BIM / CAD Technician", loc: "Dar es Salaam", type: "contract", exp: "mid", edu: "diploma", min: 1300000, max: 2000000, age: 210,
    skills: "AutoCAD, Revit, BIM coordination",
    d: "Produce and coordinate construction drawings for our building projects. You will work alongside architects and site engineers from tender through handover.",
    r: "• Model and detail in Revit\n• Coordinate consultant drawings\n• Maintain drawing registers" },

  // ── Healthcare ──────────────────────────────────────────────────────────────
  { emp: "mwanza", cat: "healthcare", title: "Registered Nurse — Maternity", loc: "Mwanza", type: "full_time", exp: "mid", edu: "diploma", min: 1100000, max: 1600000, age: 8,
    skills: "Midwifery, Patient care, BEmONC, Record keeping",
    d: "Join a busy, well-equipped maternity unit delivering 150+ babies a month. Supportive seniors, modern theatres, and funded continuing education every year.",
    r: "• Provide antenatal, delivery and postnatal care\n• Monitor patients and escalate promptly\n• Maintain accurate clinical records" },
  { emp: "mwanza", cat: "healthcare", title: "Clinical Officer — Outpatients", loc: "Mwanza", type: "full_time", exp: "mid", edu: "diploma", min: 1400000, max: 2000000, age: 40,
    skills: "Diagnosis, Treatment, Minor procedures, EMR",
    d: "Run outpatient clinics with consultant backup and a functioning lab next door. We keep consultations unhurried and evidence-based.",
    r: "• Assess and manage outpatients\n• Order and interpret investigations\n• Refer appropriately and follow up" },
  { emp: "mwanza", cat: "healthcare", title: "Pharmacist", loc: "Mwanza", type: "full_time", exp: "mid", edu: "degree", min: 1600000, max: 2300000, age: 75,
    skills: "Dispensing, Stock management, Pharmacovigilance",
    d: "Lead our hospital pharmacy: dispensing quality, stock discipline, and counselling patients properly. Registered with the Pharmacy Council required.",
    r: "• Supervise dispensing and counselling\n• Manage stock and expiries\n• Support antimicrobial stewardship" },
  { emp: "mwanza", cat: "healthcare", title: "Laboratory Technologist", loc: "Mwanza", type: "full_time", exp: "entry", edu: "diploma", min: 800000, max: 1200000, age: 120,
    skills: "Haematology, Microscopy, QC, Sample handling",
    d: "Work in our accredited lab running haematology, biochemistry and microscopy benches with modern analysers and real quality control.",
    r: "• Process and analyse samples\n• Run daily QC and calibrations\n• Report critical results promptly" },
  { emp: "mwanza", cat: "healthcare", title: "Hospital Administrator", loc: "Mwanza", type: "full_time", exp: "senior", edu: "masters", min: 2800000, max: 4000000, age: 160,
    skills: "Health administration, Budgeting, HR, NHIF claims",
    d: "Run the non-clinical side of a 120-bed hospital: revenue cycle, NHIF claims, procurement, HR and facilities. You will report to the Medical Director.",
    r: "• Own budgets and revenue cycle\n• Manage claims and payer relations\n• Lead admin teams and facilities" },
  { emp: "mwanza", cat: "healthcare", title: "Physiotherapist", loc: "Mwanza", type: "part_time", exp: "mid", edu: "diploma", min: 900000, max: 1300000, age: 230,
    skills: "Rehabilitation, Orthopaedics, Sports injury",
    d: "Grow our physiotherapy clinic — post-surgical rehab, sports injuries and chronic pain. Three sessions per week to start, with room to expand.",
    r: "• Assess and treat patients\n• Design rehab programmes\n• Keep treatment notes and progress reports" },

  // ── Finance & Accounting ────────────────────────────────────────────────────
  { emp: "pwani", cat: "finance-accounting", title: "Branch Manager — Kigamboni", loc: "Dar es Salaam", type: "full_time", exp: "senior", edu: "degree", min: 2500000, max: 3800000, age: 10,
    skills: "Branch operations, Credit, Team leadership, Compliance",
    d: "Lead our newest branch: grow the loan book responsibly, coach a team of eight, and keep operations audit-clean. Microfinance experience is a strong plus.",
    r: "• Own branch P&L and portfolio quality\n• Coach and manage staff\n• Ensure regulatory compliance" },
  { emp: "pwani", cat: "finance-accounting", title: "Loan Officer — SME", loc: "Dar es Salaam", type: "full_time", exp: "mid", edu: "degree", min: 1000000, max: 1600000, age: 60,
    skills: "Credit appraisal, Client visits, Portfolio management",
    d: "Assess and manage SME loans in Kariakoo and Ilala. You will visit businesses, analyse cash flows, and defend your files at credit committee.",
    r: "• Source and appraise loan applications\n• Monitor portfolio and collections\n• Prepare committee papers" },
  { emp: "pwani", cat: "finance-accounting", title: "Bank Teller", loc: "Dar es Salaam", type: "full_time", exp: "entry", edu: "certificate", min: 550000, max: 750000, age: 100,
    skills: "Cash handling, Customer service, Accuracy",
    d: "Be the face of the bank for everyday customers. Full training provided; we promote tellers into operations and credit roles every year.",
    r: "• Process deposits and withdrawals accurately\n• Balance daily cash\n• Serve customers warmly" },
  { emp: "pwani", cat: "finance-accounting", title: "Internal Auditor", loc: "Dar es Salaam", type: "full_time", exp: "mid", edu: "degree", min: 1800000, max: 2600000, age: 150,
    skills: "Risk assessment, Audit planning, Report writing",
    d: "Audit branches and head-office processes end-to-end. You will report to the Audit Committee and help us stay ahead of risk as we grow.",
    r: "• Execute the annual audit plan\n• Test controls and document findings\n• Track remediation to closure" },
  { emp: "kibo", cat: "finance-accounting", title: "Credit Controller", loc: "Dodoma", type: "full_time", exp: "mid", edu: "degree", min: 1200000, max: 1700000, age: 200,
    skills: "Receivables, Reconciliation, Excel, ERP",
    d: "Own the receivables ledger for 4,000 retail accounts. Firm, fair follow-up and clean reconciliations keep our cash cycle healthy.",
    r: "• Manage aged debt and collections\n• Reconcile customer accounts\n• Report weekly cash forecasts" },

  // ── Education ───────────────────────────────────────────────────────────────
  { emp: "elimu", cat: "education", title: "Secondary Mathematics Teacher", loc: "Arusha", type: "full_time", exp: "mid", edu: "degree", min: 1100000, max: 1700000, age: 18,
    skills: "NECTA curriculum, IGCSE maths, Assessment",
    d: "Teach O-level mathematics in a school that celebrates great teaching. Small classes, real resources, and funded professional development.",
    r: "• Plan and deliver engaging lessons\n• Track and report student progress\n• Support maths club and olympiads" },
  { emp: "elimu", cat: "education", title: "Primary Class Teacher", loc: "Arusha", type: "full_time", exp: "mid", edu: "diploma", min: 800000, max: 1200000, age: 70,
    skills: "Primary pedagogy, Literacy, Numeracy",
    d: "Take ownership of a primary class with a teaching assistant. We follow a structured literacy and numeracy programme with coaching every term.",
    r: "• Deliver the primary curriculum\n• Assess and support every learner\n• Communicate with parents" },
  { emp: "elimu", cat: "education", title: "Early Childhood Teacher", loc: "Arusha", type: "full_time", exp: "entry", edu: "certificate", min: 600000, max: 850000, age: 110,
    skills: "Montessori basics, Play-based learning, Patience",
    d: "Create a joyful, safe nursery classroom for our youngest learners. Training in our play-based curriculum provided before term starts.",
    r: "• Plan play-based learning activities\n• Care for children's wellbeing\n• Keep parents informed daily" },
  { emp: "elimu", cat: "education", title: "School Bursar", loc: "Arusha", type: "full_time", exp: "senior", edu: "degree", min: 1600000, max: 2200000, age: 180,
    skills: "School finance, Fee management, Budgeting",
    d: "Manage fees, payroll and budgets for a 900-student school. You will modernise our fee collection and report to the Board each term.",
    r: "• Manage fee billing and collection\n• Run payroll and budgets\n• Prepare board finance reports" },
  { emp: "elimu", cat: "education", title: "ICT Teacher & Lab Administrator", loc: "Arusha", type: "full_time", exp: "mid", edu: "degree", min: 1000000, max: 1500000, age: 260,
    skills: "Computer science, Networking, Scratch/Python",
    d: "Teach secondary ICT and run our two computer labs. Introduce students to real programming with Scratch and Python.",
    r: "• Teach ICT across forms 1–4\n• Maintain labs and network\n• Run the coding club" },

  // ── Engineering ─────────────────────────────────────────────────────────────
  { emp: "tembo", cat: "engineering", title: "Civil Site Engineer — Roads", loc: "Dodoma", type: "full_time", exp: "mid", edu: "degree", min: 1800000, max: 2800000, age: 6,
    skills: "Road construction, Setting out, QA/QC, ERB registration",
    d: "Run day-to-day engineering on a 40km road upgrade. You will manage setting out, quality checks and progress reporting with a seasoned project manager backing you.",
    r: "• Supervise site works and subcontractors\n• Enforce QA/QC and safety\n• Report progress and quantities" },
  { emp: "tembo", cat: "engineering", title: "Quantity Surveyor", loc: "Dar es Salaam", type: "full_time", exp: "mid", edu: "degree", min: 1700000, max: 2500000, age: 48,
    skills: "BOQs, Cost planning, Contracts, Valuations",
    d: "Own cost control from tender to final account on building projects. Prepare BOQs, value subcontractor work, and keep margins honest.",
    r: "• Prepare BOQs and cost plans\n• Value work and manage variations\n• Close out final accounts" },
  { emp: "tembo", cat: "engineering", title: "Health & Safety Officer (HSE)", loc: "Dodoma", type: "full_time", exp: "mid", edu: "diploma", min: 1200000, max: 1800000, age: 95,
    skills: "OSHA compliance, Risk assessment, Toolbox talks",
    d: "Keep our road project safe and compliant. Daily inspections, incident-free culture, and paperwork that stands up to any audit.",
    r: "• Conduct inspections and toolbox talks\n• Investigate incidents and near-misses\n• Maintain HSE records" },
  { emp: "tembo", cat: "engineering", title: "Structural Engineer", loc: "Dar es Salaam", type: "full_time", exp: "senior", edu: "degree", min: 3000000, max: 4500000, age: 140,
    skills: "RC/steel design, ETABS, Codes, ERB",
    d: "Lead structural design for multi-storey commercial buildings. You will sign off calculations, mentor juniors, and coordinate with architects.",
    r: "• Design and verify structures\n• Review junior engineers' work\n• Resolve site technical queries" },
  { emp: "nishati", cat: "engineering", title: "Solar Installation Technician", loc: "Mbeya", type: "contract", exp: "entry", edu: "certificate", min: 650000, max: 950000, age: 22,
    skills: "PV mounting, Wiring, Inverters, Safety",
    d: "Install rooftop and mini-grid solar across the southern highlands. Paid certification training in your first month; travel allowances provided.",
    r: "• Mount and wire PV systems\n• Test and commission installations\n• Follow site safety procedures" },
  { emp: "nishati", cat: "engineering", title: "Electrical Engineer — Mini-grids", loc: "Mbeya", type: "full_time", exp: "mid", edu: "degree", min: 2000000, max: 3000000, age: 190,
    skills: "Power systems, PV design, Protection, SCADA",
    d: "Design and maintain solar mini-grids serving rural communities. Real responsibility from day one, with a senior engineer mentoring your growth.",
    r: "• Design mini-grid electrical systems\n• Supervise commissioning\n• Analyse faults and performance" },

  // ── Transport & Logistics ───────────────────────────────────────────────────
  { emp: "kibo", cat: "transport-logistics", title: "Long-Haul Truck Driver — Central Corridor", loc: "Dodoma", type: "full_time", exp: "mid", edu: "any", min: 800000, max: 1200000, age: 12,
    skills: "Class C+E licence, Defensive driving, Route knowledge",
    d: "Drive well-maintained trucks on Dodoma–Dar and Dodoma–Mwanza routes. Fixed schedules, per-diem allowances, and a fleet that gets serviced on time.",
    r: "• Deliver loads safely and on schedule\n• Complete trip and fuel records\n• Perform daily vehicle checks" },
  { emp: "kibo", cat: "transport-logistics", title: "Warehouse Supervisor", loc: "Morogoro", type: "full_time", exp: "mid", edu: "diploma", min: 1000000, max: 1500000, age: 55,
    skills: "Stock control, FIFO, Team supervision, WMS",
    d: "Run our Morogoro depot: receiving, storage, picking and dispatch for 600 SKUs. Lead a team of ten with clean stock discipline.",
    r: "• Supervise depot operations\n• Own stock accuracy and FIFO\n• Report daily dispatch KPIs" },
  { emp: "kibo", cat: "transport-logistics", title: "Supply Chain Analyst", loc: "Dodoma", type: "full_time", exp: "mid", edu: "degree", min: 1400000, max: 2000000, age: 105,
    skills: "Forecasting, Excel/SQL, Inventory planning",
    d: "Forecast demand across three depots and keep 4,000 retailers in stock without drowning in inventory. Your analysis will directly shape purchasing.",
    r: "• Build demand forecasts\n• Set reorder levels and safety stock\n• Report fill-rate and ageing KPIs" },
  { emp: "tembo", cat: "transport-logistics", title: "Heavy Equipment Operator — Excavator", loc: "Dodoma", type: "full_time", exp: "mid", edu: "certificate", min: 900000, max: 1400000, age: 155,
    skills: "Excavator operation, Earthworks, Maintenance checks",
    d: "Operate a 20-ton excavator on our road project. Experienced operators who treat machines with respect thrive here.",
    r: "• Operate excavator for earthworks\n• Perform daily machine checks\n• Follow site safety rules" },
  { emp: "kibo", cat: "transport-logistics", title: "Dispatch Coordinator", loc: "Dodoma", type: "full_time", exp: "entry", edu: "diploma", min: 700000, max: 1000000, age: 240,
    skills: "Scheduling, Communication, MS Office",
    d: "Plan daily delivery routes and coordinate drivers and loaders. A sharp entry-level role at the heart of our operation.",
    r: "• Schedule dispatches and routes\n• Track deliveries to completion\n• Keep dispatch records accurate" },

  // ── Sales & Marketing ───────────────────────────────────────────────────────
  { emp: "kibo", cat: "sales-marketing", title: "Regional Sales Manager — Lake Zone", loc: "Mwanza", type: "full_time", exp: "senior", edu: "degree", min: 2500000, max: 3800000, age: 16, featured: true,
    skills: "FMCG sales, Distributor management, Team leadership",
    d: "Own the Lake Zone: grow retailer coverage from 900 to 1,500 outlets and lead a team of six reps. Uncapped performance bonus on top of salary.",
    r: "• Set and hit regional sales targets\n• Coach and manage sales reps\n• Manage key distributor relationships" },
  { emp: "kibo", cat: "sales-marketing", title: "Sales Representative — FMCG", loc: "Singida", type: "full_time", exp: "entry", edu: "certificate", min: 600000, max: 900000, age: 65,
    skills: "Field sales, Merchandising, Customer relationships",
    d: "Visit retail outlets on a fixed beat, take orders and keep shelves looking great. Motorbike and fuel provided; commission from month one.",
    r: "• Cover your daily outlet beat\n• Take orders and merchandise\n• Report market feedback" },
  { emp: "bongo", cat: "sales-marketing", title: "Digital Marketing Executive", loc: "Dar es Salaam (Hybrid)", type: "full_time", exp: "mid", edu: "degree", min: 1300000, max: 1900000, age: 115,
    skills: "Meta/Google Ads, SEO, Content, Analytics",
    d: "Grow our merchant pipeline through performance marketing and content. Real budget, real attribution, and freedom to experiment.",
    r: "• Run and optimise paid campaigns\n• Produce content with design\n• Report CAC and funnel metrics" },
  { emp: "bahari", cat: "sales-marketing", title: "Reservations & Events Sales Executive", loc: "Zanzibar", type: "full_time", exp: "mid", edu: "diploma", min: 1000000, max: 1500000, age: 175,
    skills: "Hospitality sales, CRM, English, Negotiation",
    d: "Convert enquiries into bookings for our resorts and sell weddings and corporate retreats. Warm leads, beautiful product, strong commissions.",
    r: "• Handle reservations enquiries\n• Sell events and group packages\n• Maintain the CRM pipeline" },
  { emp: "uhuru", cat: "sales-marketing", title: "Brand Ambassador — Tourism Trade", loc: "Arusha", type: "part_time", exp: "entry", edu: "any", min: 500000, max: 700000, age: 280,
    skills: "Communication, Social media, Events",
    d: "Represent Uhuru Safaris at travel trade events and on our social channels. Perfect for a charismatic storyteller who loves the bush.",
    r: "• Staff trade-event stands\n• Create social content from tours\n• Collect and share guest stories" },

  // ── Hospitality & Tourism ───────────────────────────────────────────────────
  { emp: "bahari", cat: "hospitality-tourism", title: "Executive Chef", loc: "Zanzibar", type: "full_time", exp: "senior", edu: "diploma", min: 3000000, max: 4500000, age: 20, featured: true,
    skills: "Menu engineering, Swahili & intl cuisine, Kitchen leadership",
    d: "Lead the kitchens of our flagship beach resort — 120 covers, two restaurants. Build menus that celebrate Zanzibar's produce and mentor a brigade of 18.",
    r: "• Design menus and control food cost\n• Lead and train kitchen staff\n• Own HACCP and quality standards" },
  { emp: "bahari", cat: "hospitality-tourism", title: "Front Desk Agent", loc: "Zanzibar", type: "full_time", exp: "entry", edu: "certificate", min: 550000, max: 800000, age: 45,
    skills: "Guest service, PMS, English, Cash handling",
    d: "Welcome guests to paradise and make check-in effortless. Full PMS training provided; night shifts rotated fairly with allowances.",
    r: "• Check guests in and out\n• Handle enquiries and concierge requests\n• Balance shift cash" },
  { emp: "bahari", cat: "hospitality-tourism", title: "Housekeeping Supervisor", loc: "Zanzibar", type: "full_time", exp: "mid", edu: "certificate", min: 800000, max: 1100000, age: 85,
    skills: "Room standards, Team scheduling, Inspection",
    d: "Keep 80 rooms and public areas at five-star standard. Lead a team of 14 attendants with clear checklists and fair schedules.",
    r: "• Inspect rooms to standard\n• Schedule and train attendants\n• Manage linen and supplies" },
  { emp: "uhuru", cat: "hospitality-tourism", title: "Safari Guide — Driver Guide", loc: "Arusha", type: "full_time", exp: "mid", edu: "certificate", min: 1200000, max: 1800000, age: 30,
    skills: "Wildlife knowledge, 4x4 driving, English, First aid",
    d: "Guide small-group safaris across the northern circuit. Excellent tips, well-maintained Land Cruisers, and schedules that respect rest days.",
    r: "• Lead game drives safely\n• Interpret wildlife for guests\n• Keep vehicles trip-ready" },
  { emp: "uhuru", cat: "hospitality-tourism", title: "Safari Operations Consultant", loc: "Arusha", type: "full_time", exp: "mid", edu: "degree", min: 1300000, max: 1900000, age: 135,
    skills: "Itinerary design, Quotations, Tour operators, English",
    d: "Design unforgettable itineraries and coordinate lodges, flights and permits. You will turn enquiries into flawless trips.",
    r: "• Build custom itineraries and quotes\n• Book lodges and logistics\n• Support guests before and during travel" },
  { emp: "bahari", cat: "hospitality-tourism", title: "Restaurant Manager", loc: "Dar es Salaam", type: "full_time", exp: "senior", edu: "diploma", min: 1800000, max: 2600000, age: 205,
    skills: "F&B management, Service standards, Rostering, P&L",
    d: "Run our city-hotel restaurant — breakfast through dinner, 90 covers. Own service standards, staffing and the numbers.",
    r: "• Lead daily service\n• Manage rosters and training\n• Own F&B cost and revenue targets" },
];

async function main() {
  const marker = await db.select({ id: users.id }).from(users).where(eq(users.email, EMPLOYERS[0].email)).limit(1);
  if (marker.length > 0) {
    console.log("✓ Catalog expansion already applied. Skipping — existing data untouched.");
    return;
  }
  console.log("Adding catalog expansion (development sample data)…");

  const cats = await db.select().from(jobCategories);
  const catId = new Map(cats.map((c) => [c.slug, c.id]));
  const pw = await hash("Employer@2026!");
  const empId = new Map<string, number>();

  for (const e of EMPLOYERS) {
    const u = (await db.insert(users).values({
      fullName: `${e.name} HR`, email: e.email, phone: e.phone, passwordHash: pw,
      role: "employer", location: e.location, emailVerifiedAt: new Date(),
    }).returning())[0];
    const er = (await db.insert(employers).values({
      userId: u.id, companyName: e.name, industry: e.industry, description: e.description,
      website: e.website, location: e.location, phone: e.phone,
      status: "approved", reviewedAt: new Date(),
    }).returning())[0];
    empId.set(e.key, er.id);
  }

  let published = 0;
  for (let i = 0; i < JOBS.length; i++) {
    const j = JOBS[i];
    const categoryId = catId.get(j.cat);
    const employerId = empId.get(j.emp);
    if (!categoryId || !employerId) throw new Error(`Missing category/employer for ${j.title}`);
    await db.insert(jobs).values({
      employerId, categoryId, title: j.title,
      slug: `${slugify(j.title)}-${randomBytes(3).toString("hex")}`,
      location: j.loc, employmentType: j.type, experienceLevel: j.exp, educationLevel: j.edu,
      salaryMin: j.min, salaryMax: j.max, skills: j.skills, description: j.d, responsibilities: j.r,
      applicationInstructions: "Apply through KaziLink with an updated CV. Only shortlisted candidates will be contacted.",
      deadline: days(21 + (i % 50)), status: "published", isFeatured: !!j.featured,
      publishedAt: hoursAgo(j.age), views: 15 + ((i * 37) % 380),
    });
    published++;
  }

  // Two listings awaiting admin review, so the moderation queue stays demonstrable.
  const bongoId = empId.get("bongo")!;
  const pwaniId = empId.get("pwani")!;
  await db.insert(jobs).values([
    { employerId: bongoId, categoryId: catId.get("technology-it")!, title: "Junior Data Analyst (Review Queue)",
      slug: `junior-data-analyst-review-${randomBytes(3).toString("hex")}`, location: "Dar es Salaam",
      employmentType: "full_time", experienceLevel: "entry", educationLevel: "degree",
      salaryMin: 900000, salaryMax: 1300000, skills: "SQL, Excel, Power BI",
      description: "Support the analytics team with reporting and dashboards. This sample listing is intentionally parked in the admin moderation queue.",
      responsibilities: "• Build weekly reports\n• Maintain dashboards", deadline: days(40), status: "pending" },
    { employerId: pwaniId, categoryId: catId.get("finance-accounting")!, title: "Compliance Officer (Review Queue)",
      slug: `compliance-officer-review-${randomBytes(3).toString("hex")}`, location: "Dar es Salaam",
      employmentType: "full_time", experienceLevel: "senior", educationLevel: "degree",
      salaryMin: 2600000, salaryMax: 3600000, skills: "AML, BOT regulations, Risk",
      description: "Own the bank's compliance framework and regulator relationships. This sample listing is intentionally parked in the admin moderation queue.",
      responsibilities: "• Maintain compliance register\n• Liaise with regulators", deadline: days(40), status: "pending" },
  ]);

  const total = await db.select({ n: jobs.id }).from(jobs);
  console.log(`\n✓ Catalog expansion complete: ${EMPLOYERS.length} verified employers, ${published} published jobs, 2 pending review.`);
  console.log(`  Total job rows now: ${total.length}`);
  console.log("  New employer logins use password: Employer@2026! (e.g. careers@bongotech.co.tz)");
}

main()
  .then(() => pool.end())
  .catch((e) => { console.error(e); process.exit(1); });