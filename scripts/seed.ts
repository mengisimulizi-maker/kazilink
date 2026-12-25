/**
 * DEVELOPMENT SEED — realistic sample data, clearly separated from production.
 * Idempotent: skips entirely if the demo admin already exists.
 * Run: npx tsx scripts/seed.ts
 */
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { db, pool } from "../src/db";
import {
  users, userProfiles, employers, jobCategories, jobs, jobApplications,
  payments, memberships, savedJobs, faqs, testimonials, announcements,
  platformSettings, files,
} from "../src/db/schema";
import { eq } from "drizzle-orm";
import { SETTING_DEFAULTS } from "../src/lib/settings";

const scrypt = promisify(scryptCb) as (p: string, s: string, n: number) => Promise<Buffer>;
async function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);
const days = (n: number) => new Date(Date.now() + n * 24 * 3600 * 1000);
const hoursAgo = (n: number) => new Date(Date.now() - n * 3600 * 1000);

const DEMO_PDF = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 120>>stream
BT /F1 16 Tf 72 720 Td (Amina Juma - CV \\(DEMO SAMPLE\\)) Tj ET
BT /F1 11 Tf 72 690 Td (Accountant - 4 years experience - Dar es Salaam) Tj ET
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`;

async function main() {
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, "admin@kazilink.co.tz")).limit(1);
  if (existing.length > 0) {
    console.log("✓ Seed already applied (demo admin exists). Skipping — production data untouched.");
    return;
  }
  console.log("Seeding DEVELOPMENT sample data…");

  for (const [key, value] of Object.entries(SETTING_DEFAULTS)) {
    await db.insert(platformSettings).values({ key, value }).onConflictDoNothing();
  }

  const catDefs = [
    ["Technology & IT", "code", "Software, data, networks and support roles."],
    ["Healthcare", "health", "Clinical, nursing, pharmacy and public health."],
    ["Finance & Accounting", "finance", "Accounting, audit, banking and insurance."],
    ["Education", "education", "Teaching, training and academic administration."],
    ["Engineering", "engineering", "Civil, mechanical, electrical and industrial."],
    ["Transport & Logistics", "transport", "Fleet, supply chain, warehousing and shipping."],
    ["Sales & Marketing", "marketing", "Growth, brand, retail and customer success."],
    ["Hospitality & Tourism", "hospitality", "Hotels, restaurants, tours and events."],
  ] as const;
  const cats: Record<string, number> = {};
  for (let i = 0; i < catDefs.length; i++) {
    const [name, icon, description] = catDefs[i];
    const r = await db.insert(jobCategories).values({ name, slug: slugify(name), icon, description, sortOrder: i }).returning();
    cats[name] = r[0].id;
  }

  const adminPw = await hash("Admin@2026!");
  const employerPw = await hash("Employer@2026!");
  const seekerPw = await hash("Demo@2026!");

  const admin = (await db.insert(users).values({
    fullName: "KaziLink Administrator", email: "admin@kazilink.co.tz", phone: "+255700000001",
    passwordHash: adminPw, role: "admin", location: "Dar es Salaam", emailVerifiedAt: new Date(),
  }).returning())[0];

  const emp1User = (await db.insert(users).values({
    fullName: "Neema Mushi", email: "hr@serengetilogistics.co.tz", phone: "+255700000002",
    passwordHash: employerPw, role: "employer", location: "Dar es Salaam", emailVerifiedAt: new Date(),
  }).returning())[0];
  const emp2User = (await db.insert(users).values({
    fullName: "Baraka Mlay", email: "hr@kilicoffee.co.tz", phone: "+255700000003",
    passwordHash: employerPw, role: "employer", location: "Moshi", emailVerifiedAt: new Date(),
  }).returning())[0];
  const emp3User = (await db.insert(users).values({
    fullName: "Grace Kimaro", email: "hello@dartechhub.co.tz", phone: "+255700000004",
    passwordHash: employerPw, role: "employer", location: "Dar es Salaam",
  }).returning())[0];

  const emp1 = (await db.insert(employers).values({
    userId: emp1User.id, companyName: "Serengeti Logistics Ltd", industry: "Transport & Logistics",
    description: "Serengeti Logistics moves freight across the central corridor from Dar es Salaam to Dodoma, Tabora and beyond. 120 staff, 45 trucks, one promise: on time, every time.",
    website: "https://serengetilogistics.co.tz", location: "Dar es Salaam", phone: "+255700000002",
    status: "approved", reviewedAt: new Date(),
  }).returning())[0];
  const emp2 = (await db.insert(employers).values({
    userId: emp2User.id, companyName: "Kilimanjaro Coffee Co.", industry: "Agriculture & Export",
    description: "Family-grown arabica from the slopes of Kilimanjaro, roasted and exported to 14 countries. We hire for craft, curiosity and care.",
    website: "https://kilicoffee.co.tz", location: "Moshi", phone: "+255700000003",
    status: "approved", reviewedAt: new Date(),
  }).returning())[0];
  await db.insert(employers).values({
    userId: emp3User.id, companyName: "Dar Tech Hub", industry: "Technology & IT",
    description: "A co-working and incubation space for Tanzanian startups. We are registering to hire our first community and engineering team.",
    website: "https://dartechhub.co.tz", location: "Dar es Salaam", phone: "+255700000004",
    status: "pending",
  });

  const amina = (await db.insert(users).values({
    fullName: "Amina Juma", email: "amina@demo.co.tz", phone: "+255711000001",
    passwordHash: seekerPw, role: "seeker", location: "Dar es Salaam", emailVerifiedAt: new Date(),
  }).returning())[0];
  const joseph = (await db.insert(users).values({
    fullName: "Joseph Mwakalinga", email: "joseph@demo.co.tz", phone: "+255711000002",
    passwordHash: seekerPw, role: "seeker", location: "Mwanza", emailVerifiedAt: new Date(),
  }).returning())[0];

  // Demo CV file on disk (valid PDF magic bytes, clearly labelled sample).
  const dir = path.join(process.cwd(), "storage", "uploads");
  await mkdir(dir, { recursive: true });
  const cvKey = "seed-demo-cv-amina.pdf";
  await writeFile(path.join(dir, cvKey), DEMO_PDF);
  const cv = (await db.insert(files).values({
    storageKey: cvKey, originalName: "Amina-Juma-CV-DEMO.pdf", mimeType: "application/pdf",
    size: Buffer.byteLength(DEMO_PDF), kind: "cv", ownerId: amina.id,
  }).returning())[0];

  await db.insert(userProfiles).values({
    userId: amina.id, headline: "Accountant · 4 years experience",
    summary: "Detail-driven accountant with IFRS reporting and ERP experience across logistics and retail.",
    education: "BCom Accounting — University of Dar es Salaam (2019)",
    experience: "Accounts Officer — Coastal Traders Ltd (2020–2024)",
    skills: "IFRS, QuickBooks, Excel, SAP, Payroll", cvFileId: cv.id, alertFrequency: "immediate",
  });
  await db.insert(userProfiles).values({ userId: joseph.id, alertFrequency: "daily" });

  // Verified payment + lifetime membership for the demo paid seeker.
  const pay = (await db.insert(payments).values({
    userId: amina.id, amount: 30000, currency: "TZS", provider: "sandbox", method: "mpesa",
    phone: amina.phone, reference: "KZL-SEED000001", providerRef: "SBX-SEED0001", status: "success",
    verifiedAt: hoursAgo(70), rawCallback: JSON.stringify({ reference: "KZL-SEED000001", status: "success", amount: 30000, via: "seed" }),
  }).returning())[0];
  await db.insert(memberships).values({ userId: amina.id, paymentId: pay.id, status: "active", source: "payment", activatedAt: hoursAgo(70) });
  await db.insert(payments).values({
    userId: joseph.id, amount: 30000, currency: "TZS", provider: "sandbox", method: "airtel",
    phone: joseph.phone, reference: "KZL-SEED000002", status: "failed", failureReason: "Payment declined in the test gateway (simulated).",
  });

  const jobDefs = [
    { e: emp1.id, c: "Finance & Accounting", t: "Senior Accountant", loc: "Dar es Salaam", type: "full_time", exp: "senior", edu: "degree", min: 1800000, max: 2600000, feat: true,
      skills: "IFRS, SAP, Excel, Tax compliance",
      d: "We are looking for a Senior Accountant to own our monthly close, statutory reporting and treasury controls as we scale the central-corridor fleet. You will work directly with the CFO and lead two junior accountants.",
      r: "• Own the monthly management accounts and IFRS reporting\n• Manage TRA filings and statutory audits\n• Supervise AP/AR and payroll for 120 staff\n• Improve internal controls across depots" },
    { e: emp1.id, c: "Transport & Logistics", t: "Fleet Operations Supervisor", loc: "Dodoma", type: "full_time", exp: "mid", edu: "diploma", min: 900000, max: 1400000, feat: false,
      skills: "Fleet management, GPS tracking, Route planning",
      d: "Coordinate daily dispatch for 20 trucks on the Dodoma corridor. You will keep our on-time record above 97% and own driver scheduling, fuel controls and incident reporting.",
      r: "• Plan daily dispatch and routes\n• Monitor GPS and fuel usage\n• Manage driver rosters and safety briefings" },
    { e: emp1.id, c: "Transport & Logistics", t: "Warehouse Clerk", loc: "Dar es Salaam", type: "contract", exp: "entry", edu: "certificate", min: 450000, max: 600000, feat: false,
      skills: "Stock records, MS Office, Inventory",
      d: "Support our Kurasini depot with receiving, stock counts and dispatch paperwork. A great entry point into logistics with training provided.",
      r: "• Receive and verify deliveries\n• Maintain bin cards and stock counts\n• Prepare dispatch documentation" },
    { e: emp1.id, c: "Technology & IT", t: "IT Support Officer", loc: "Dar es Salaam", type: "full_time", exp: "mid", edu: "diploma", min: 800000, max: 1200000, feat: false,
      skills: "Windows Server, Networks, Helpdesk, CCTV",
      d: "Keep our HQ and depot systems running: endpoints, network, printers, CCTV and the tracking platform. You are the first line of support for 120 users.",
      r: "• Resolve helpdesk tickets\n• Maintain LAN/WAN and CCTV\n• Administer user accounts and backups" },
    { e: emp2.id, c: "Sales & Marketing", t: "Export Sales Executive", loc: "Moshi", type: "full_time", exp: "mid", edu: "degree", min: 1200000, max: 1800000, feat: true,
      skills: "B2B sales, Export documentation, English, Negotiation",
      d: "Grow our green-coffee export accounts across East Africa and the Gulf. You will manage the full cycle from sampling to shipping documents, working with growers and buyers.",
      r: "• Develop and close export accounts\n• Prepare contracts and export docs\n• Represent us at trade fairs" },
    { e: emp2.id, c: "Hospitality & Tourism", t: "Coffee Experience Host", loc: "Moshi", type: "part_time", exp: "entry", edu: "any", min: 400000, max: 550000, feat: false,
      skills: "Customer service, Barista skills, English",
      d: "Host farm tours and tastings at our Moshi roastery. Weekends and tour-group days; perfect for a hospitality student who loves coffee.",
      r: "• Guide farm and roastery tours\n• Run tastings and brew demos\n• Handle tour bookings" },
    { e: emp2.id, c: "Engineering", t: "Roasting Plant Technician", loc: "Moshi", type: "full_time", exp: "mid", edu: "diploma", min: 1000000, max: 1500000, feat: false,
      skills: "Mechanical maintenance, PLC basics, Food safety",
      d: "Maintain our Probat roasters, destoners and packing line. Preventive maintenance, quick fault response and HACCP discipline keep our export quality flawless.",
      r: "• Execute preventive maintenance schedules\n• Diagnose mechanical/electrical faults\n• Keep HACCP maintenance records" },
    { e: emp2.id, c: "Finance & Accounting", t: "Accounts Assistant", loc: "Moshi", type: "full_time", exp: "entry", edu: "diploma", min: 600000, max: 850000, feat: false,
      skills: "QuickBooks, Excel, Reconciliations",
      d: "Support the finance team with invoicing, bank reconciliations and grower payments during the harvest season. Growth path to full accountant.",
      r: "• Process invoices and receipts\n• Reconcile bank and mobile money accounts\n• Support grower payment runs" },
    { e: emp1.id, c: "Sales & Marketing", t: "Key Accounts Manager — Freight", loc: "Dar es Salaam", type: "full_time", exp: "senior", edu: "degree", min: 2000000, max: 3000000, feat: true,
      skills: "Key account management, Freight pricing, CRM",
      d: "Own relationships with our top 15 freight customers and build the pipeline for corridor contracts. You will shape pricing with operations and report to the Commercial Director.",
      r: "• Manage and grow key accounts\n• Build corridor contract pipeline\n• Coordinate service reviews with ops" },
    { e: emp2.id, c: "Education", t: "Barista Trainer (Short Course)", loc: "Moshi", type: "temporary", exp: "mid", edu: "certificate", min: 700000, max: 900000, feat: false,
      skills: "SCA training, Brewing, Curriculum design",
      d: "Deliver our 6-week barista certificate to the next cohort of 20 students. Evening classes, SCA-aligned curriculum provided.",
      r: "• Teach evening barista classes\n• Assess practical exams\n• Maintain training equipment" },
  ] as const;

  const insertedJobs: { id: number; slug: string }[] = [];
  for (let i = 0; i < jobDefs.length; i++) {
    const j = jobDefs[i];
    const slug = `${slugify(j.t)}-${randomBytes(3).toString("hex")}`;
    const r = await db.insert(jobs).values({
      employerId: j.e, categoryId: cats[j.c], title: j.t, slug, location: j.loc,
      employmentType: j.type, experienceLevel: j.exp, educationLevel: j.edu,
      salaryMin: j.min, salaryMax: j.max, skills: j.skills, description: j.d, responsibilities: j.r,
      applicationInstructions: "Apply through KaziLink with an updated CV. Shortlisted candidates are contacted within two weeks.",
      deadline: days(30 + i * 3), status: "published", isFeatured: j.feat, publishedAt: hoursAgo(4 + i * 9),
    }).returning();
    insertedJobs.push({ id: r[0].id, slug: r[0].slug });
  }
  // One job awaiting admin review.
  await db.insert(jobs).values({
    employerId: emp1.id, categoryId: cats["Technology & IT"], title: "Data Analyst (Pending Review)",
    slug: `data-analyst-pending-${randomBytes(3).toString("hex")}`, location: "Dar es Salaam",
    employmentType: "full_time", experienceLevel: "mid", educationLevel: "degree",
    salaryMin: 1500000, salaryMax: 2200000, skills: "SQL, Power BI, Python",
    description: "Analyse corridor performance data and build dashboards for operations leadership. This demo listing is intentionally left in the moderation queue.",
    responsibilities: "• Build KPI dashboards\n• Automate weekly reports", deadline: days(45), status: "pending",
  });

  // Demo applications from the paid member.
  await db.insert(jobApplications).values([
    { jobId: insertedJobs[0].id, seekerId: amina.id, cvFileId: cv.id, note: "My IFRS and SAP background matches this role closely.", status: "under_review", statusNote: "Reviewing your CV this week." },
    { jobId: insertedJobs[7].id, seekerId: amina.id, cvFileId: cv.id, status: "shortlisted", statusNote: "Please expect an interview invite." },
    { jobId: insertedJobs[4].id, seekerId: amina.id, cvFileId: cv.id, status: "submitted" },
  ]);
  await db.insert(savedJobs).values([
    { userId: amina.id, jobId: insertedJobs[8].id },
    { userId: amina.id, jobId: insertedJobs[3].id },
  ]);

  const faqDefs = [
    ["Is the payment really one-time?", "Yes. You pay a single access fee once. There is no subscription, no auto-renewal and no monthly charge — ever. Your membership is lifetime."],
    ["Which payment methods are supported?", "Mobile money via a licensed gateway: M-Pesa (Vodacom), Airtel Money, Mixx by Yas and HaloPesa. You approve the payment on your phone with your PIN."],
    ["When does my access activate?", "Only after the payment gateway confirms the transaction directly with our server. Browser redirects never activate access, so failed or pending payments are always safe."],
    ["Are the employers verified?", "Every employer submits company details for admin review before they can post. Every job listing is also moderated before it reaches members."],
    ["How do job alerts work?", "Choose immediate alerts, a daily digest or a weekly digest in your profile settings. Alerts appear in your dashboard and by email — never duplicated."],
    ["Can I get a refund?", "Yes — duplicates and technical failures anytime, plus a 7-day guarantee if you haven't applied to any job yet. See the refund policy for details."],
    ["Is registration really free?", "Completely. You can register, build your profile and upload your CV without paying. You only pay when you decide to unlock the jobs platform."],
    ["Can employers see my CV before I apply?", "No. Your documents are private until you apply to a specific employer's job."],
  ];
  for (let i = 0; i < faqDefs.length; i++) {
    await db.insert(faqs).values({ question: faqDefs[i][0], answer: faqDefs[i][1], sortOrder: i });
  }
  await db.insert(testimonials).values([
    { name: "Amina Juma", role: "Accountant", company: "hired via KaziLink", quote: "I paid once — thirty thousand shillings — and stopped worrying about subscription SMS. Three weeks later I had two interviews and a job offer.", sortOrder: 0 },
    { name: "Neema Mushi", role: "HR Lead", company: "Serengeti Logistics", quote: "The applicants actually show up. Because members pay once for access, everyone who applies is serious. Our time-to-hire halved.", sortOrder: 1 },
    { name: "Baraka Mlay", role: "Operations Manager", company: "Kilimanjaro Coffee Co.", quote: "Verification took a day, posting took ten minutes, and the alert system delivered qualified candidates the same evening.", sortOrder: 2 },
  ]);
  await db.insert(announcements).values({
    title: "Welcome to the KaziLink launch", body: "Lifetime access is live at the launch price. Employers post free during the launch period.",
    audience: "all", createdBy: admin.id,
  });

  console.log("\n✓ Development seed complete.\n");
  console.log("Demo accounts (development only):");
  console.log("  Admin:    admin@kazilink.co.tz / Admin@2026!");
  console.log("  Employer: hr@serengetilogistics.co.tz / Employer@2026! (approved)");
  console.log("  Employer: hello@dartechhub.co.tz / Employer@2026! (pending review)");
  console.log("  Seeker:   amina@demo.co.tz / Demo@2026! (paid lifetime member)");
  console.log("  Seeker:   joseph@demo.co.tz / Demo@2026! (unpaid)");
}

main()
  .then(() => pool.end())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });