/**
 * CATALOG EXPANSION — WAVE 2 (development sample data).
 * Adds 8 verified employers and ~50 listings across new regions
 * (Tanga, Lindi/Mtwara, Kigoma, Pemba, Rukwa, Morogoro, Moshi),
 * plus internships, temporary and remote roles for filter depth.
 * Idempotent: skips if the wave-2 marker employer already exists.
 * Run: npx tsx scripts/seed-more-jobs-2.ts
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

const NEW_EMPLOYERS = [
  { name: "Kilwa Gas & Energy", industry: "Energy & Utilities", email: "hr@kilwagas.co.tz", phone: "+255700000020", location: "Lindi", website: "https://kilwagas.co.tz",
    description: "Kilwa Gas & Energy operates gas processing support services and industrial power plants along the southern coast. 150 staff, world-class safety culture, LNG-corridor growth." },
  { name: "Ziwa Fisheries Ltd", industry: "Fisheries & Food Processing", email: "hr@ziwafisheries.co.tz", phone: "+255700000021", location: "Mwanza", website: "https://ziwafisheries.co.tz",
    description: "Ziwa Fisheries harvests, processes and exports Lake Victoria perch and tilapia to 9 markets. HACCP-certified plant, 180 employees, cold chain from lake to airport." },
  { name: "Sumbawanga AgriCo", industry: "Agriculture & Commodities", email: "hr@sumbawangaagric.co.tz", phone: "+255700000022", location: "Sumbawanga", website: "https://sumbawangaagric.co.tz",
    description: "Sumbawanga AgriCo aggregates maize, sunflower and beans from 12,000 smallholder farmers across Rukwa, running warehouses, a mill and a growing commodity desk." },
  { name: "Tanga Port Logistics", industry: "Ports & Shipping", email: "hr@tangaportlogistics.co.tz", phone: "+255700000023", location: "Tanga", website: "https://tangaportlogistics.co.tz",
    description: "Tanga Port Logistics provides clearing, forwarding and bonded warehousing at Tanga port. 90 staff moving 40,000 TEU a year for regional importers and exporters." },
  { name: "Kigoma Lake Hospital", industry: "Healthcare", email: "jobs@kigomahospital.co.tz", phone: "+255700000024", location: "Kigoma", website: "https://kigomahospital.co.tz",
    description: "Kigoma Lake Hospital is an 80-bed mission-partnered hospital serving western Tanzania, with surgery, maternity, HIV care and a growing diagnostic centre." },
  { name: "Mlimani International School", industry: "Education", email: "hr@mlimani.school", phone: "+255700000025", location: "Moshi", website: "https://mlimani.school",
    description: "Mlimani International School offers Cambridge and NECTA streams to 650 day and boarding students on the slopes of Kilimanjaro. Small classes, big ambitions." },
  { name: "Pemba Spice Tours", industry: "Tourism & Travel", email: "jobs@pembaspice.co.tz", phone: "+255700000026", location: "Chake Chake, Pemba", website: "https://pembaspice.co.tz",
    description: "Pemba Spice Tours runs spice-farm walks, dive trips and eco-lodge stays on Pemba Island. Small team, huge reviews, authentic Zanzibar beyond the crowds." },
  { name: "Morogoro Textiles Ltd", industry: "Manufacturing", email: "hr@morogorotextiles.co.tz", phone: "+255700000027", location: "Morogoro", website: "https://morogorotextiles.co.tz",
    description: "Morogoro Textiles spins and weaves cotton for East African garment makers. 400 employees, modern looms, and an export order book stretching into 2028." },
] as const;

const JOBS: JobDef[] = [
  // ── Technology & IT ─────────────────────────────────────────────────────────
  { emp: "Bongo Tech Solutions", cat: "technology-it", title: "Mobile Developer (Flutter)", loc: "Remote — Tanzania", type: "remote", exp: "mid", edu: "degree", min: 2000000, max: 3200000, age: 3, featured: true,
    skills: "Flutter, Dart, REST, Offline-first, App stores",
    d: "Build the merchant app used in markets from Kariakoo to Mwanza — offline-first, fast on low-end devices, and delightful. Ship to both stores every two weeks.",
    r: "• Ship Flutter features end-to-end\n• Optimise for low-end devices and patchy networks\n• Own release trains to both stores" },
  { emp: "Bongo Tech Solutions", cat: "technology-it", title: "Backend Engineer (Python)", loc: "Dar es Salaam (Hybrid)", type: "full_time", exp: "mid", edu: "degree", min: 2000000, max: 3000000, age: 28,
    skills: "Python, FastAPI, PostgreSQL, Celery, Redis",
    d: "Grow our agritech APIs: pricing feeds, cooperative payouts and weather integrations. Clean code, real tests, and farmers who notice when it works.",
    r: "• Design and ship FastAPI services\n• Maintain background job pipelines\n• Write tests and docs as you go" },
  { emp: "Tanga Port Logistics", cat: "technology-it", title: "Systems Administrator", loc: "Tanga", type: "full_time", exp: "mid", edu: "diploma", min: 1200000, max: 1800000, age: 66,
    skills: "Windows Server, VMware, Backups, CCTV, Networks",
    d: "Keep port-office systems and the bonded warehouse network running around the clock. You are the go-to for 90 users and the customs interface.",
    r: "• Administer servers and backups\n• Support customs-system connectivity\n• Maintain warehouse Wi-Fi and CCTV" },
  { emp: "Bongo Tech Solutions", cat: "technology-it", title: "ERP Implementation Consultant", loc: "Dar es Salaam", type: "contract", exp: "senior", edu: "degree", min: 3000000, max: 4200000, age: 120,
    skills: "Odoo/SAP B1, Requirements, Training, Data migration",
    d: "Lead ERP rollouts for manufacturing and distribution clients. Six-month contract with extension likelihood; travel across Tanzania included.",
    r: "• Gather requirements and configure modules\n• Migrate data and run UAT\n• Train client teams" },
  { emp: "Morogoro Textiles Ltd", cat: "technology-it", title: "IT Graduate Trainee", loc: "Morogoro", type: "internship", exp: "entry", edu: "degree", min: 400000, max: 550000, age: 9,
    skills: "Basic networks, MS Office, Eagerness to learn",
    d: "Twelve-month structured traineeship across helpdesk, ERP support and factory systems. Mentorship from day one; strong performers are absorbed permanently.",
    r: "• Rotate through IT support functions\n• Complete monthly learning milestones\n• Support factory system rollouts" },
  { emp: "Kilwa Gas & Energy", cat: "technology-it", title: "Network & SCADA Engineer", loc: "Lindi", type: "full_time", exp: "senior", edu: "degree", min: 3200000, max: 4600000, age: 150,
    skills: "Industrial networks, SCADA, Firewalls, IEC 62443",
    d: "Own the industrial network between plant control systems and business IT — segmented, monitored and hardened to international standards.",
    r: "• Maintain OT network segmentation\n• Monitor SCADA communications\n• Lead cyber-hardening projects" },
  { emp: "Kigoma Lake Hospital", cat: "technology-it", title: "Health Records & Data Clerk", loc: "Kigoma", type: "full_time", exp: "entry", edu: "certificate", min: 450000, max: 650000, age: 200,
    skills: "EMR entry, Accuracy, Confidentiality, Excel",
    d: "Keep our electronic records complete and confidential. Careful data entry that clinicians trust, with training on our EMR provided.",
    r: "• Enter and verify patient records\n• Produce weekly clinic statistics\n• Guard data confidentiality" },

  // ── Healthcare ──────────────────────────────────────────────────────────────
  { emp: "Kigoma Lake Hospital", cat: "healthcare", title: "Medical Doctor — General Practice", loc: "Kigoma", type: "full_time", exp: "mid", edu: "degree", min: 2800000, max: 4000000, age: 7, featured: true,
    skills: "General medicine, MTC registration, Emergencies",
    d: "Serve a grateful catchment of 300,000 people with consultant backup, a functioning lab and theatre. Accommodation and annual CME allowance included.",
    r: "• Run outpatient and ward rounds\n• Manage emergencies and referrals\n• Supervise clinical officers" },
  { emp: "Kigoma Lake Hospital", cat: "healthcare", title: "Nurse Anaesthetist", loc: "Kigoma", type: "full_time", exp: "mid", edu: "diploma", min: 1500000, max: 2100000, age: 42,
    skills: "Anaesthesia, Theatre care, Resuscitation",
    d: "Support our growing surgical service — C-sections, orthopaedics and general surgery. Modern theatre, predictable rosters, supportive surgeons.",
    r: "• Provide anaesthetic care\n• Monitor recovery and pain control\n• Maintain theatre readiness" },
  { emp: "Ziwa Fisheries Ltd", cat: "healthcare", title: "Occupational Health Officer", loc: "Mwanza", type: "full_time", exp: "mid", edu: "diploma", min: 1200000, max: 1700000, age: 88,
    skills: "Occupational health, First aid training, HSE",
    d: "Look after 180 plant workers: screenings, injury prevention, first-aid training and food-handler certification. A visible, hands-on role.",
    r: "• Run staff health screenings\n• Train first-aid teams\n• Manage food-handler certificates" },
  { emp: "Sumbawanga AgriCo", cat: "healthcare", title: "Community Health Nurse", loc: "Sumbawanga", type: "full_time", exp: "entry", edu: "diploma", min: 800000, max: 1100000, age: 130,
    skills: "Primary care, Health education, Outreach",
    d: "Staff our farmer-clinic two days a week and run community outreach on malaria, nutrition and water safety across the depot villages.",
    r: "• Provide primary care at the clinic\n• Deliver community health education\n• Keep outreach records" },
  { emp: "Kigoma Lake Hospital", cat: "healthcare", title: "Radiographer", loc: "Kigoma", type: "full_time", exp: "mid", edu: "diploma", min: 1100000, max: 1600000, age: 170,
    skills: "X-ray, Ultrasound basics, Radiation safety",
    d: "Run our imaging room — digital X-ray and ultrasound support — with clear protocols and equipment that actually gets maintained.",
    r: "• Perform diagnostic imaging\n• Maintain radiation safety standards\n• Keep imaging records" },
  { emp: "Mwanza Medical Centre", cat: "healthcare", title: "Dental Therapist", loc: "Mwanza", type: "full_time", exp: "mid", edu: "diploma", min: 1200000, max: 1700000, age: 210,
    skills: "Dental therapy, Extractions, Oral health education",
    d: "Grow our dental clinic with a new chair and full instrument set. Preventive care, fillings and extractions with specialist referral backup.",
    r: "• Provide dental therapy\n• Run oral-health education\n• Maintain sterilisation standards" },
  { emp: "Kigoma Lake Hospital", cat: "healthcare", title: "Pharmacy Assistant", loc: "Kigoma", type: "full_time", exp: "entry", edu: "certificate", min: 550000, max: 800000, age: 260,
    skills: "Dispensing support, Stock cards, MSD ordering",
    d: "Support the pharmacist with dispensing, MSD orders and stock discipline. A solid foundation role with sponsorship options for further study.",
    r: "• Assist dispensing and labelling\n• Maintain stock cards\n• Prepare MSD orders" },

  // ── Finance & Accounting ────────────────────────────────────────────────────
  { emp: "Morogoro Textiles Ltd", cat: "finance-accounting", title: "Finance Manager", loc: "Morogoro", type: "full_time", exp: "senior", edu: "degree", min: 3000000, max: 4500000, age: 15,
    skills: "IFRS, Cost accounting, Treasury, CPA(T)",
    d: "Own the finance function of a 400-person manufacturer: reporting, costing, treasury and a team of five. CPA(T) required; export experience a plus.",
    r: "• Lead monthly close and IFRS reporting\n• Own product costing and margins\n• Manage banking and FX exposure" },
  { emp: "Morogoro Textiles Ltd", cat: "finance-accounting", title: "Cost Accountant", loc: "Morogoro", type: "full_time", exp: "mid", edu: "degree", min: 1500000, max: 2200000, age: 58,
    skills: "Standard costing, Variance analysis, ERP",
    d: "Track every shilling through spinning and weaving: standards, variances and yield reporting that production actually uses.",
    r: "• Maintain standard costs\n• Analyse production variances\n• Report weekly yield economics" },
  { emp: "Tanga Port Logistics", cat: "finance-accounting", title: "Payroll & Admin Officer", loc: "Tanga", type: "full_time", exp: "mid", edu: "diploma", min: 1000000, max: 1400000, age: 100,
    skills: "Payroll, NSSF/PAYE, HR records",
    d: "Run payroll for 90 staff plus the admin desk: statutory filings, leave records and office logistics. Precision and discretion matter.",
    r: "• Process monthly payroll\n• File PAYE/NSSF returns\n• Manage HR and admin records" },
  { emp: "Kilwa Gas & Energy", cat: "finance-accounting", title: "Treasury Analyst", loc: "Dar es Salaam", type: "full_time", exp: "mid", edu: "degree", min: 1800000, max: 2600000, age: 145,
    skills: "Cash forecasting, FX, Banking relationships",
    d: "Manage daily cash positions and FX for gas-corridor projects. You will forecast, hedge and keep treasury operations audit-clean.",
    r: "• Forecast cash and manage positions\n• Execute FX transactions\n• Reconcile treasury accounts" },
  { emp: "Sumbawanga AgriCo", cat: "finance-accounting", title: "Microfinance Field Officer", loc: "Sumbawanga", type: "full_time", exp: "entry", edu: "certificate", min: 600000, max: 900000, age: 190,
    skills: "Farmer lending, Group methods, Field visits",
    d: "Deliver input loans to farmer groups across Rukwa: appraisals, disbursements in kind and harvest-season recovery. Motorbike provided.",
    r: "• Appraise farmer loan applications\n• Manage group disbursements\n• Recover at harvest" },
  { emp: "Ziwa Fisheries Ltd", cat: "finance-accounting", title: "Accounts Intern", loc: "Mwanza", type: "internship", exp: "entry", edu: "degree", min: 350000, max: 450000, age: 30,
    skills: "Bookkeeping basics, Excel, Attention to detail",
    d: "Six-month internship in a real finance team: invoicing, reconciliations and export documentation. Structured mentorship and a certificate on completion.",
    r: "• Support invoicing and filing\n• Assist bank reconciliations\n• Learn export documentation" },

  // ── Education ───────────────────────────────────────────────────────────────
  { emp: "Mlimani International School", cat: "education", title: "English Teacher — Cambridge IGCSE", loc: "Moshi", type: "full_time", exp: "mid", edu: "degree", min: 1300000, max: 1900000, age: 11,
    skills: "IGCSE English, Literature, Assessment",
    d: "Teach Cambridge IGCSE English in small classes of motivated students. Cambridge experience preferred; marking support and CPD funded.",
    r: "• Deliver IGCSE English lessons\n• Prepare students for exams\n• Lead reading and debate clubs" },
  { emp: "Mlimani International School", cat: "education", title: "Physics Teacher — A Level", loc: "Moshi", type: "full_time", exp: "senior", edu: "degree", min: 1800000, max: 2600000, age: 50,
    skills: "A-level Physics, Practical labs, Cambridge",
    d: "Own A-level physics with a well-equipped lab and students aiming at top universities. Experience with Cambridge practical papers essential.",
    r: "• Teach A-level physics\n• Run practical lab sessions\n• Mentor science olympiad teams" },
  { emp: "Mlimani International School", cat: "education", title: "Boarding Matron", loc: "Moshi", type: "full_time", exp: "mid", edu: "diploma", min: 700000, max: 1000000, age: 95,
    skills: "Pastoral care, Boarding routines, First aid",
    d: "Create a warm, safe home for 120 boarders: routines, wellbeing and the little things that make school feel like family. Live-in accommodation provided.",
    r: "• Supervise boarding routines\n• Support student wellbeing\n• Coordinate with parents and nurses" },
  { emp: "Mlimani International School", cat: "education", title: "PE & Sports Coach", loc: "Moshi", type: "full_time", exp: "mid", edu: "diploma", min: 800000, max: 1200000, age: 140,
    skills: "Athletics, Football, Swimming, Coaching",
    d: "Run PE across the school and coach football and athletics teams on our mountain-view fields. Swimming lessons at the partner pool included.",
    r: "• Deliver PE curriculum\n• Coach competitive teams\n• Organise sports days" },
  { emp: "Mlimani International School", cat: "education", title: "School Counsellor", loc: "Moshi", type: "part_time", exp: "mid", edu: "degree", min: 900000, max: 1300000, age: 185,
    skills: "Counselling, Adolescent psychology, Safeguarding",
    d: "Support student wellbeing three days a week: counselling, safeguarding and parent workshops in a school that takes mental health seriously.",
    r: "• Provide student counselling\n• Lead safeguarding practice\n• Run parent wellbeing workshops" },
  { emp: "Mlimani International School", cat: "education", title: "Kindergarten Assistant", loc: "Moshi", type: "full_time", exp: "entry", edu: "certificate", min: 500000, max: 700000, age: 240,
    skills: "Early years support, Patience, Creativity",
    d: "Support our kindergarten teachers with play, routines and the endless energy of four-year-olds. Training in our early-years approach provided.",
    r: "• Assist classroom activities\n• Support care routines\n• Prepare learning materials" },

  // ── Engineering ─────────────────────────────────────────────────────────────
  { emp: "Morogoro Textiles Ltd", cat: "engineering", title: "Mechanical Maintenance Engineer", loc: "Morogoro", type: "full_time", exp: "mid", edu: "degree", min: 1900000, max: 2800000, age: 20,
    skills: "Preventive maintenance, Hydraulics, Looms, CMMS",
    d: "Keep 120 modern looms spinning: preventive schedules, breakdown response and reliability projects that lift output every quarter.",
    r: "• Own preventive maintenance plans\n• Lead breakdown response\n• Drive reliability improvements" },
  { emp: "Morogoro Textiles Ltd", cat: "engineering", title: "Textile Production Supervisor", loc: "Morogoro", type: "full_time", exp: "mid", edu: "diploma", min: 1300000, max: 1900000, age: 75,
    skills: "Weaving processes, Shift management, Quality",
    d: "Run a weaving shift of 35 operators: efficiency, quality and safety on the floor. Textile or industrial training background preferred.",
    r: "• Manage shift output and quality\n• Coach operators\n• Enforce safety standards" },
  { emp: "Tanga Port Logistics", cat: "engineering", title: "Marine / Port Equipment Engineer", loc: "Tanga", type: "full_time", exp: "senior", edu: "degree", min: 2800000, max: 4000000, age: 110,
    skills: "Reach stackers, Cranes, Hydraulics, Planned maintenance",
    d: "Own the availability of reach stackers, forklifts and yard equipment. Every hour of uptime you protect moves cargo across the region.",
    r: "• Plan equipment maintenance\n• Diagnose hydraulic/drive faults\n• Manage spares and vendors" },
  { emp: "Kilwa Gas & Energy", cat: "engineering", title: "Electrical Supervisor — Plant", loc: "Lindi", type: "full_time", exp: "senior", edu: "degree", min: 3000000, max: 4300000, age: 160,
    skills: "HV/LV systems, Permits to work, Generators, ATEX",
    d: "Supervise electrical maintenance in a live gas-support facility: permits, isolations and a team that goes home safe every day.",
    r: "• Supervise electrical maintenance\n• Own permit-to-work compliance\n• Lead emergency response drills" },
  { emp: "Ziwa Fisheries Ltd", cat: "engineering", title: "Refrigeration Technician — Cold Chain", loc: "Mwanza", type: "full_time", exp: "mid", edu: "diploma", min: 1100000, max: 1600000, age: 205,
    skills: "Ammonia/Freon systems, Cold rooms, HACCP",
    d: "Keep blast freezers and cold rooms at export-grade temperatures. The cold chain you protect feeds our reputation in nine markets.",
    r: "• Maintain refrigeration plant\n• Monitor temperature logs\n• Respond to cold-chain alarms" },
  { emp: "Tanga Port Logistics", cat: "engineering", title: "Welder & Fabricator", loc: "Tanga", type: "contract", exp: "mid", edu: "certificate", min: 800000, max: 1200000, age: 250,
    skills: "Arc/MIG welding, Steel fabrication, Safety",
    d: "Fabricate and repair warehouse structures, gates and equipment frames on a 12-month renewable contract with steady work.",
    r: "• Weld and fabricate to drawings\n• Repair yard equipment frames\n• Follow hot-work safety rules" },
  { emp: "Tembo Construction Group", cat: "engineering", title: "QS Graduate Trainee", loc: "Dar es Salaam", type: "internship", exp: "entry", edu: "degree", min: 400000, max: 600000, age: 35,
    skills: "Measurement basics, Excel, Eagerness",
    d: "Learn quantity surveying on live building projects: taking off quantities, valuations and site visits with a senior QS mentoring you.",
    r: "• Assist measurements and BOQs\n• Attend valuation site visits\n• Complete training logbook" },

  // ── Transport & Logistics ───────────────────────────────────────────────────
  { emp: "Tanga Port Logistics", cat: "transport-logistics", title: "Port Operations Coordinator", loc: "Tanga", type: "full_time", exp: "mid", edu: "degree", min: 1500000, max: 2200000, age: 13,
    skills: "Port procedures, TANCIS, Scheduling, Client comms",
    d: "Coordinate container clearances end-to-end: shipping lines, TANCIS declarations, transport and clients who need honest ETAs.",
    r: "• Coordinate clearance workflows\n• Track containers and demurrage\n• Update clients proactively" },
  { emp: "Ziwa Fisheries Ltd", cat: "transport-logistics", title: "Cold Chain Driver — Airport Runs", loc: "Mwanza", type: "full_time", exp: "mid", edu: "any", min: 850000, max: 1200000, age: 55,
    skills: "Refrigerated trucks, Time discipline, Logbooks",
    d: "Drive temperature-controlled fish exports from plant to airport on tight flight schedules. Precision timing with a well-kept truck.",
    r: "• Deliver cold-chain loads on schedule\n• Maintain temperature logs\n• Perform vehicle checks" },
  { emp: "Tanga Port Logistics", cat: "transport-logistics", title: "Shipping Documentation Clerk", loc: "Tanga", type: "full_time", exp: "entry", edu: "certificate", min: 600000, max: 850000, age: 98,
    skills: "Bills of lading, Customs forms, Accuracy",
    d: "Prepare and check shipping documents where a typo costs real money. Full training on customs and carrier paperwork provided.",
    r: "• Draft and verify shipping docs\n• File declarations accurately\n• Liaise with carriers" },
  { emp: "Kibo Foods Distributors", cat: "transport-logistics", title: "Logistics Graduate Intern", loc: "Dodoma", type: "internship", exp: "entry", edu: "degree", min: 350000, max: 500000, age: 25,
    skills: "Excel, Analysis basics, Communication",
    d: "Six-month internship rotating through dispatch, warehouse and planning. Real projects, real mentors, and a pipeline to permanent roles.",
    r: "• Rotate across logistics functions\n• Deliver an improvement project\n• Track KPI dashboards" },
  { emp: "Bongo Tech Solutions", cat: "transport-logistics", title: "E-commerce Dispatch Planner", loc: "Remote — Tanzania", type: "remote", exp: "mid", edu: "degree", min: 1300000, max: 1900000, age: 135,
    skills: "Route optimisation, Last-mile ops, Spreadsheets",
    d: "Plan last-mile delivery waves for our merchant network across Dar and Mwanza. Balance cost, speed and rider capacity from your laptop.",
    r: "• Plan daily delivery waves\n• Optimise routes and rider loads\n• Report fulfilment metrics" },
  { emp: "Ziwa Fisheries Ltd", cat: "transport-logistics", title: "Lake Transport Boat Captain", loc: "Mwanza", type: "full_time", exp: "mid", edu: "certificate", min: 900000, max: 1400000, age: 180,
    skills: "Marine licence, Lake navigation, Safety",
    d: "Captain our collection boats on Lake Victoria: fish pickup from island camps, safe navigation and crew leadership. Marine licence required.",
    r: "• Navigate collection routes safely\n• Manage crew and catch handling\n• Maintain vessel logs" },

  // ── Sales & Marketing ───────────────────────────────────────────────────────
  { emp: "Sumbawanga AgriCo", cat: "sales-marketing", title: "Commodity Trader — Grains", loc: "Sumbawanga", type: "full_time", exp: "senior", edu: "degree", min: 2200000, max: 3500000, age: 18,
    skills: "Grain markets, Negotiation, Contract basics",
    d: "Buy and sell maize, beans and sunflower at scale: farmer aggregation, miller contracts and regional arbitrage. Performance bonus on margin.",
    r: "• Negotiate purchase and sale contracts\n• Manage position and quality risk\n• Grow farmer supply networks" },
  { emp: "Pemba Spice Tours", cat: "sales-marketing", title: "Export Sales Coordinator — Spices", loc: "Chake Chake, Pemba", type: "full_time", exp: "mid", edu: "degree", min: 1200000, max: 1800000, age: 62,
    skills: "Export docs, B2B sales, English, Organic cert",
    d: "Sell our partner farms' cloves, cinnamon and vanilla to specialty buyers abroad. Samples, contracts and shipping — the full journey.",
    r: "• Develop international buyers\n• Prepare export documentation\n• Coordinate quality and shipping" },
  { emp: "Morogoro Textiles Ltd", cat: "sales-marketing", title: "Showroom Sales Associate", loc: "Morogoro", type: "full_time", exp: "entry", edu: "certificate", min: 550000, max: 800000, age: 105,
    skills: "Retail sales, Fabric knowledge a plus, Service",
    d: "Serve fabric buyers and tailors in our showroom: cuts, colours and honest advice. Commission on every metre sold.",
    r: "• Serve showroom customers\n• Manage stock displays\n• Process orders and payments" },
  { emp: "Tanga Port Logistics", cat: "sales-marketing", title: "Key Account Executive — Clearing", loc: "Tanga", type: "full_time", exp: "mid", edu: "degree", min: 1500000, max: 2300000, age: 150,
    skills: "B2B account management, Logistics pricing",
    d: "Own relationships with importers and manufacturers: quotes, service reviews and growing share of their cargo. Uncapped commission.",
    r: "• Manage key client accounts\n• Prepare competitive quotations\n• Grow cargo volumes" },
  { emp: "Bongo Tech Solutions", cat: "sales-marketing", title: "Telesales Agent — Merchant Onboarding", loc: "Dar es Salaam", type: "temporary", exp: "entry", edu: "any", min: 500000, max: 750000, age: 220,
    skills: "Phone manner, CRM, Swahili & English",
    d: "Three-month campaign (extendable) calling merchant leads to book onboarding demos. Scripts, CRM and coaching provided; bonuses per signup.",
    r: "• Call and qualify merchant leads\n• Book onboarding demos\n• Keep CRM notes clean" },
  { emp: "Ziwa Fisheries Ltd", cat: "sales-marketing", title: "Market Development Officer — Export", loc: "Mwanza", type: "full_time", exp: "mid", edu: "degree", min: 1600000, max: 2400000, age: 270,
    skills: "Export markets, Trade fairs, English, Analysis",
    d: "Open new markets for our perch and tilapia fillets: buyer research, trade fairs and the certifications each market demands.",
    r: "• Research and open export markets\n• Represent us at trade fairs\n• Coordinate market certifications" },

  // ── Hospitality & Tourism ───────────────────────────────────────────────────
  { emp: "Pemba Spice Tours", cat: "hospitality-tourism", title: "Eco-Lodge Manager", loc: "Pemba Island", type: "full_time", exp: "senior", edu: "diploma", min: 2200000, max: 3200000, age: 26, featured: true,
    skills: "Lodge operations, Guest experience, Team leadership",
    d: "Run our 12-room eco-lodge above a spice valley: guests, staff, kitchen and the small magic details that earn five-star reviews. Accommodation provided.",
    r: "• Own lodge operations and standards\n• Lead and train a team of 10\n• Manage budgets and supplies" },
  { emp: "Pemba Spice Tours", cat: "hospitality-tourism", title: "Dive Instructor — PADI", loc: "Pemba Island", type: "full_time", exp: "mid", edu: "certificate", min: 1300000, max: 2000000, age: 70,
    skills: "PADI instructor, Reef knowledge, Boat handling",
    d: "Teach and guide dives on Pemba's untouched walls — some of the healthiest reefs in the Indian Ocean. Equipment maintained, small groups, big fish.",
    r: "• Certify and guide divers\n• Maintain dive equipment\n• Brief guests on reef safety" },
  { emp: "Pemba Spice Tours", cat: "hospitality-tourism", title: "Tour Operations Assistant", loc: "Chake Chake, Pemba", type: "full_time", exp: "entry", edu: "certificate", min: 600000, max: 850000, age: 115,
    skills: "Bookings, Guest comms, English, Organisation",
    d: "Keep spice tours, transfers and dive trips running to the minute: bookings, driver rosters and guest messages. Learn tourism ops from the ground up.",
    r: "• Coordinate daily tour logistics\n• Manage bookings and payments\n• Communicate with guests" },
  { emp: "Kigoma Lake Hospital", cat: "hospitality-tourism", title: "Catering Supervisor", loc: "Kigoma", type: "full_time", exp: "mid", edu: "certificate", min: 800000, max: 1100000, age: 155,
    skills: "Institutional catering, Nutrition basics, Hygiene",
    d: "Lead patient and staff catering — 250 meals a day with clinical diets, strict hygiene and a kitchen team that takes pride in it.",
    r: "• Plan menus with the dietitian\n• Supervise kitchen staff\n• Enforce food-safety standards" },
  { emp: "Kilimanjaro Coffee Co.", cat: "hospitality-tourism", title: "Coffee Tourism Intern", loc: "Moshi", type: "internship", exp: "entry", edu: "any", min: 300000, max: 400000, age: 40,
    skills: "Enthusiasm, English, Coffee curiosity",
    d: "Learn farm-to-cup tourism: assist tours, tastings and our roastery shop. Perfect for hospitality students who love coffee.",
    r: "• Assist farm tours and tastings\n• Support the roastery shop\n• Learn brewing fundamentals" },
  { emp: "Bahari Hotels & Resorts", cat: "hospitality-tourism", title: "Front Office Trainee", loc: "Zanzibar", type: "internship", exp: "entry", edu: "certificate", min: 300000, max: 450000, age: 85,
    skills: "Guest service basics, English, Grooming",
    d: "Six-month front-office traineeship at a beach resort: check-ins, concierge and night audit rotations. Many of our managers started here.",
    r: "• Rotate through front-desk shifts\n• Learn PMS and night audit\n• Deliver warm guest service" },
];

async function main() {
  const marker = await db.select({ id: users.id }).from(users).where(eq(users.email, NEW_EMPLOYERS[0].email)).limit(1);
  if (marker.length > 0) {
    console.log("✓ Wave-2 expansion already applied. Skipping — existing data untouched.");
    return;
  }
  console.log("Adding catalog expansion wave 2 (development sample data)…");

  const cats = await db.select().from(jobCategories);
  const catId = new Map(cats.map((c) => [c.slug, c.id]));
  const pw = await hash("Employer@2026!");

  for (const e of NEW_EMPLOYERS) {
    const u = (await db.insert(users).values({
      fullName: `${e.name} HR`, email: e.email, phone: e.phone, passwordHash: pw,
      role: "employer", location: e.location, emailVerifiedAt: new Date(),
    }).returning())[0];
    await db.insert(employers).values({
      userId: u.id, companyName: e.name, industry: e.industry, description: e.description,
      website: e.website, location: e.location, phone: e.phone,
      status: "approved", reviewedAt: new Date(),
    });
  }

  // Map ALL employers by company name (new + existing) so wave 2 can also
  // deepen the catalogs of employers seeded earlier.
  const allEmployers = await db.select({ id: employers.id, name: employers.companyName }).from(employers);
  const empId = new Map(allEmployers.map((e) => [e.name, e.id]));

  let published = 0;
  for (let i = 0; i < JOBS.length; i++) {
    const j = JOBS[i];
    const categoryId = catId.get(j.cat);
    const employerId = empId.get(j.emp);
    if (!categoryId || !employerId) throw new Error(`Missing category/employer for ${j.title} (${j.emp})`);
    await db.insert(jobs).values({
      employerId, categoryId, title: j.title,
      slug: `${slugify(j.title)}-${randomBytes(3).toString("hex")}`,
      location: j.loc, employmentType: j.type, experienceLevel: j.exp, educationLevel: j.edu,
      salaryMin: j.min, salaryMax: j.max, skills: j.skills, description: j.d, responsibilities: j.r,
      applicationInstructions: "Apply through KaziLink with an updated CV. Only shortlisted candidates will be contacted.",
      deadline: days(21 + (i % 55)), status: "published", isFeatured: !!j.featured,
      publishedAt: hoursAgo(j.age), views: 10 + ((i * 53) % 420),
    });
    published++;
  }

  // Keep the moderation queue demonstrable.
  await db.insert(jobs).values({
    employerId: empId.get("Morogoro Textiles Ltd")!, categoryId: catId.get("sales-marketing")!,
    title: "Export Marketing Manager (Review Queue)",
    slug: `export-marketing-manager-review-${randomBytes(3).toString("hex")}`, location: "Morogoro",
    employmentType: "full_time", experienceLevel: "senior", educationLevel: "degree",
    salaryMin: 2600000, salaryMax: 3800000, skills: "Export sales, Textiles, Trade fairs",
    description: "Grow the export order book for woven fabrics across East Africa and beyond. This sample listing is intentionally parked in the admin moderation queue.",
    responsibilities: "• Develop export accounts\n• Represent at trade fairs", deadline: days(45), status: "pending",
  });

  const rows = await db.select({ n: jobs.id }).from(jobs);
  console.log(`\n✓ Wave 2 complete: ${NEW_EMPLOYERS.length} verified employers, ${published} published jobs, 1 pending review.`);
  console.log(`  Total job rows now: ${rows.length}`);
  console.log("  New employer logins use password: Employer@2026! (e.g. hr@morogorotextiles.co.tz)");
}

main()
  .then(() => pool.end())
  .catch((e) => { console.error(e); process.exit(1); });