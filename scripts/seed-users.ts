/**
 * SAMPLE USERS SEED — realistic job seekers with profiles, CVs, one-time
 * payments, memberships, applications, saved jobs and notifications, so every
 * dashboard and listing reflects a living marketplace. Idempotent.
 * Run after the job seeds: npx tsx scripts/seed-users.ts
 * All sample seekers sign in with: Member@2026!
 */
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { db, pool } from "../src/db";
import {
  users, userProfiles, jobs, jobCategories, jobApplications, payments,
  memberships, savedJobs, notifications, jobAlerts, files,
} from "../src/db/schema";
import { and, eq, desc } from "drizzle-orm";

const scrypt = promisify(scryptCb) as (p: string, s: string, n: number) => Promise<Buffer>;
async function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}
const hoursAgo = (n: number) => new Date(Date.now() - n * 3600 * 1000);
const hex = (n: number) => randomBytes(n).toString("hex").toUpperCase();
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

type Seeker = {
  name: string; email: string; loc: string; headline: string; skills: string;
  edu: string; exp: string; cats: string[]; freq: "immediate" | "daily" | "weekly";
  pay: "success" | "failed" | "pending" | null; method?: "mpesa" | "airtel" | "mixx" | "halopesa";
  verified?: boolean; cv?: boolean;
};

const SEEKERS: Seeker[] = [
  { name: "Rehema Mushi", email: "rehema.mushi@mail.co.tz", loc: "Dar es Salaam", headline: "Registered Nurse · 5 years", skills: "Patient care, BEmONC, Triage, EMR", edu: "BSc Nursing — MUHAS (2018)", exp: "Staff Nurse — Aga Khan Hospital (2019–2024)", cats: ["healthcare"], freq: "immediate", pay: "success", method: "mpesa", cv: true },
  { name: "Juma Kiplagat", email: "juma.kiplagat@mail.co.tz", loc: "Arusha", headline: "Safari Guide · Northern Circuit", skills: "Wildlife interpretation, 4x4, First aid, English & German", edu: "Diploma in Wildlife Tourism — CAWM (2016)", exp: "Driver Guide — Northern Circuit Operators (2017–2024)", cats: ["hospitality-tourism", "transport-logistics"], freq: "daily", pay: "success", method: "airtel", cv: true },
  { name: "Asha Ramadhani", email: "asha.ramadhani@mail.co.tz", loc: "Zanzibar", headline: "Front Office Supervisor", skills: "Guest relations, PMS, Rostering, Revenue basics", edu: "Diploma in Hotel Management — ZIST (2017)", exp: "Front Desk Lead — Stone Town Boutique Hotel (2018–2024)", cats: ["hospitality-tourism", "sales-marketing"], freq: "immediate", pay: "success", method: "mixx", cv: true },
  { name: "Daniel Mrope", email: "daniel.mrope@mail.co.tz", loc: "Moshi", headline: "Mechanical Engineer · Maintenance", skills: "Preventive maintenance, Hydraulics, CMMS, Root-cause", edu: "BEng Mechanical — UDSM (2015)", exp: "Maintenance Engineer — Kilimanjaro Cement (2016–2024)", cats: ["engineering"], freq: "weekly", pay: "success", method: "halopesa", cv: true },
  { name: "Grace Mwita", email: "grace.mwita@mail.co.tz", loc: "Mwanza", headline: "Accountant · CPA(T) finalist", skills: "IFRS, QuickBooks, SAP, Payroll, TRA filings", edu: "BCom Accounting — SAUT (2017)", exp: "Accounts Officer — Lake Zone Traders (2018–2024)", cats: ["finance-accounting"], freq: "immediate", pay: "success", method: "mpesa", cv: true },
  { name: "Faraji Nyerere", email: "faraji.nyerere@mail.co.tz", loc: "Dodoma", headline: "Logistics Coordinator", skills: "Dispatch planning, Fleet KPIs, WMS, Excel", edu: "BSc Logistics — NIT (2019)", exp: "Dispatch Coordinator — Central Corridor Freight (2020–2024)", cats: ["transport-logistics"], freq: "daily", pay: "success", method: "airtel", cv: true },
  { name: "Zuhura Salim", email: "zuhura.salim@mail.co.tz", loc: "Tanga", headline: "Pharmacist · Retail & Hospital", skills: "Dispensing, Stock control, Pharmacovigilance", edu: "BPharm — MUHAS (2016)", exp: "Pharmacist — Tanga Regional Referral (2017–2024)", cats: ["healthcare"], freq: "immediate", pay: "success", method: "mixx", cv: true },
  { name: "Elia Massawe", email: "elia.massawe@mail.co.tz", loc: "Mbeya", headline: "Solar Installation Technician", skills: "PV mounting, Inverters, Battery systems, Safety", edu: "VETA Electrical Installation Level 3 (2019)", exp: "Solar Technician — Southern Highlands Energy (2020–2024)", cats: ["engineering"], freq: "immediate", pay: "success", method: "halopesa", cv: true },
  { name: "Sia Mbwana", email: "sia.mbwana@mail.co.tz", loc: "Lindi", headline: "Laboratory Technologist", skills: "Haematology, Microscopy, QC, Biosafety", edu: "Diploma in Medical Lab Sciences — MUHAS (2018)", exp: "Lab Technologist — Lindi District Hospital (2019–2024)", cats: ["healthcare"], freq: "weekly", pay: "success", method: "mpesa", cv: true },
  { name: "Neema Lyimo", email: "neema.lyimo@mail.co.tz", loc: "Arusha", headline: "Secondary English Teacher", skills: "NECTA & IGCSE, Literature, Debate coaching", edu: "BA Education — UDSM (2018)", exp: "English Teacher — Arusha Day Secondary (2019–2024)", cats: ["education"], freq: "immediate", pay: "failed", method: "airtel", cv: true },
  { name: "Baraka Mfinanga", email: "baraka.mfinanga@mail.co.tz", loc: "Dar es Salaam", headline: "Full-stack Developer · React/Node", skills: "React, Node.js, PostgreSQL, TypeScript", edu: "BSc Computer Science — UDSM (2021)", exp: "Software Developer — Dar fintech studio (2021–2024)", cats: ["technology-it"], freq: "immediate", pay: "pending", method: "mpesa", cv: true },
  { name: "Halima Aziz", email: "halima.aziz@mail.co.tz", loc: "Morogoro", headline: "HR & Admin Officer", skills: "Recruitment, Payroll, NSSF/PAYE, Onboarding", edu: "BHRM — Mzumbe (2017)", exp: "HR Officer — Morogoro Agro Processors (2018–2024)", cats: ["finance-accounting", "sales-marketing"], freq: "daily", pay: null },
  { name: "Victor Chuwa", email: "victor.chuwa@mail.co.tz", loc: "Moshi", headline: "FMCG Sales Executive", skills: "Field sales, Distributor management, CRM", edu: "Diploma in Business — IFM (2019)", exp: "Sales Rep — Kilimanjaro Beverages (2020–2024)", cats: ["sales-marketing"], freq: "immediate", pay: "failed", method: "mixx" },
  { name: "Omar Kondo", email: "omar.kondo@mail.co.tz", loc: "Kigoma", headline: "Clinical Officer · Outpatients", skills: "Diagnosis, Minor procedures, EMR, Outreach", edu: "Diploma in Clinical Medicine — Kigoma Health College (2019)", exp: "Clinical Officer — Kigoma Dispensary (2020–2024)", cats: ["healthcare"], freq: "immediate", pay: null, verified: false },
];

function cvPdf(s: Seeker): string {
  const lines = [
    [18, 720, s.name],
    [11, 700, `${s.headline} - ${s.loc}`],
    [10, 684, s.email],
    [12, 650, "Profile"],
    [10, 634, `Skilled professional: ${s.skills}`],
    [12, 600, "Experience"],
    [10, 584, s.exp],
    [12, 550, "Education"],
    [10, 534, s.edu],
  ] as const;
  const stream = lines.map(([size, y, text]) => `BT /F1 ${size} Tf 72 ${y} Td (${esc(text)}) Tj ET`).join("\n");
  return `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${stream.length + 1}>>stream
${stream}
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`;
}

const STATUS_CYCLE = ["submitted", "under_review", "shortlisted", "submitted", "interview", "under_review", "rejected", "accepted"] as const;
const STATUS_NOTES: Record<string, string> = {
  under_review: "Your CV is being reviewed this week.",
  shortlisted: "You are on our shortlist — expect contact shortly.",
  interview: "Interview scheduling in progress; check your phone.",
  accepted: "Congratulations — our HR team will reach out with the offer.",
  rejected: "Thank you for applying; we proceeded with other candidates.",
};

async function main() {
  const marker = await db.select({ id: users.id }).from(users).where(eq(users.email, SEEKERS[0].email)).limit(1);
  if (marker.length > 0) {
    console.log("✓ Sample users already exist. Skipping — data untouched.");
    return;
  }
  const publishedJobs = await db
    .select({ j: jobs, catSlug: jobCategories.slug })
    .from(jobs)
    .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
    .where(eq(jobs.status, "published"))
    .orderBy(desc(jobs.publishedAt));
  if (publishedJobs.length === 0) {
    console.error("No published jobs found — run the job seeds first.");
    process.exit(1);
  }
  console.log(`Creating ${SEEKERS.length} sample seekers…`);
  const pw = await hash("Member@2026!");
  const dir = path.join(process.cwd(), "storage", "uploads");
  await mkdir(dir, { recursive: true });

  let paid = 0, apps = 0, saves = 0;
  const usedPairs = new Set<string>();
  const recentJobs = publishedJobs.slice(0, 6);

  for (let i = 0; i < SEEKERS.length; i++) {
    const s = SEEKERS[i];
    const u = (await db.insert(users).values({
      fullName: s.name, email: s.email, phone: `+2557${String(10000000 + i * 137913).slice(0, 8)}`,
      passwordHash: pw, role: "seeker", location: s.loc,
      emailVerifiedAt: s.verified === false ? null : hoursAgo(200 + i * 7),
      createdAt: hoursAgo(220 + i * 11),
    }).returning())[0];

    let cvFileId: number | null = null;
    if (s.cv) {
      const pdf = cvPdf(s);
      const key = `member-cv-${u.id}-${hex(3).toLowerCase()}.pdf`;
      await writeFile(path.join(dir, key), pdf);
      const f = (await db.insert(files).values({
        storageKey: key, originalName: `${s.name.replace(/\s+/g, "-")}-CV.pdf`,
        mimeType: "application/pdf", size: Buffer.byteLength(pdf), kind: "cv", ownerId: u.id,
      }).returning())[0];
      cvFileId = f.id;
    }

    await db.insert(userProfiles).values({
      userId: u.id, headline: s.headline,
      summary: `${s.headline.split("·")[0].trim()} based in ${s.loc}, focused on dependable, high-quality work and long-term growth.`,
      education: s.edu, experience: s.exp, skills: s.skills,
      cvFileId, alertFrequency: s.freq, emailAlerts: true,
    });

    let paymentId: number | null = null;
    if (s.pay) {
      const reference = `KZL-${hex(6)}`;
      const verifiedAt = s.pay === "success" ? hoursAgo(150 + i * 9) : null;
      const p = (await db.insert(payments).values({
        userId: u.id, amount: 30000, currency: "TZS", provider: "sandbox",
        method: s.method ?? "mpesa", phone: u.phone, reference,
        providerRef: s.pay === "success" ? `SBX-${hex(3)}` : null,
        status: s.pay, verifiedAt,
        failureReason: s.pay === "failed" ? "Payment declined by the network. No charge was made." : "",
        rawCallback: s.pay === "success" ? JSON.stringify({ reference, status: "success", amount: 30000, via: "seed" }) : null,
        createdAt: hoursAgo(152 + i * 9),
      }).returning())[0];
      paymentId = p.id;
      if (s.pay === "success") {
        paid++;
        await db.insert(memberships).values({ userId: u.id, paymentId, status: "active", source: "payment", activatedAt: verifiedAt! });
        await db.insert(notifications).values({
          userId: u.id, type: "payment", title: "Lifetime access unlocked",
          body: "Your one-time payment was verified. All verified job updates are now unlocked — forever.",
          link: "/dashboard", dedupeKey: `pay-${reference}`, createdAt: verifiedAt!,
        });
        // Historical immediate alerts, consistent with the dedupe ledger.
        if (s.freq === "immediate") {
          for (const rj of recentJobs.slice(0, 2)) {
            await db.insert(jobAlerts).values({ jobId: rj.j.id, userId: u.id, channel: "immediate" }).onConflictDoNothing();
            await db.insert(notifications).values({
              userId: u.id, type: "job_alert", title: `New verified job: ${rj.j.title}`,
              body: `${rj.j.location}. Published recently.`, link: `/jobs/${rj.j.slug}`,
              dedupeKey: `job-${rj.j.id}`, readAt: hoursAgo(20 + i), createdAt: hoursAgo(40 + i * 3),
            }).onConflictDoNothing();
          }
        }
      }
    }

    // Applications in the seeker's field (paid members only — the real rule).
    if (s.pay === "success" && cvFileId) {
      const fieldJobs = publishedJobs.filter((r) => s.cats.includes(r.catSlug));
      const targets = (fieldJobs.length >= 2 ? fieldJobs : publishedJobs).slice(i % 3, (i % 3) + 2);
      for (let k = 0; k < targets.length; k++) {
        const t = targets[k];
        const pair = `${t.j.id}:${u.id}`;
        if (usedPairs.has(pair)) continue;
        usedPairs.add(pair);
        const status = STATUS_CYCLE[(i + k) % STATUS_CYCLE.length];
        const createdAt = hoursAgo(30 + i * 5 + k * 9);
        const a = (await db.insert(jobApplications).values({
          jobId: t.j.id, seekerId: u.id, cvFileId,
          note: `I believe my background in ${s.skills.split(",")[0].trim().toLowerCase()} makes me a strong fit for this role.`,
          status, statusNote: STATUS_NOTES[status] ?? "", createdAt, updatedAt: createdAt,
        }).returning())[0];
        apps++;
        if (status !== "submitted") {
          await db.insert(notifications).values({
            userId: u.id, type: "application",
            title: `Application ${status.replace("_", " ")}: ${t.j.title}`,
            body: STATUS_NOTES[status] ?? "", link: "/dashboard?tab=applications",
            dedupeKey: `app-${a.id}-${status}`, createdAt,
          }).onConflictDoNothing();
        }
      }
      // A couple of saved jobs outside the applied set.
      const saveTargets = publishedJobs.filter((r) => s.cats.includes(r.catSlug)).slice(2, 4);
      for (const st of saveTargets) {
        await db.insert(savedJobs).values({ userId: u.id, jobId: st.j.id, createdAt: hoursAgo(15 + i) }).onConflictDoNothing();
        saves++;
      }
    }
  }

  const totals = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.role, "seeker")),
    db.select({ id: memberships.id }).from(memberships).where(eq(memberships.status, "active")),
    db.select({ id: jobApplications.id }).from(jobApplications),
  ]);
  console.log(`\n✓ Sample users created: ${SEEKERS.length} seekers (${paid} new paid members).`);
  console.log(`  Applications added: ${apps} · saved jobs: ${saves}`);
  console.log(`  Platform totals → seekers: ${totals[0].length}, lifetime members: ${totals[1].length}, applications: ${totals[2].length}`);
  console.log("  All sample seekers sign in with: Member@2026! (e.g. grace.mwita@mail.co.tz)");
}

main()
  .then(() => pool.end())
  .catch((e) => { console.error(e); process.exit(1); });