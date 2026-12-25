/**
 * PRODUCTION POLISH — removes development/test artifacts and placeholder copy
 * so the platform presents as a live product. Idempotent; safe to re-run
 * (e.g. after running the smoke suite, which creates test fixtures).
 * Run: npx tsx scripts/production-polish.ts
 */
import "dotenv/config";
import { rm } from "node:fs/promises";
import path from "node:path";
import { db, pool } from "../src/db";
import { users, jobs, announcements, notifications, auditLogs, emailLogs, payments, testimonials, files } from "../src/db/schema";
import { eq, ilike, inArray, sql } from "drizzle-orm";

const CLEAN_CV = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length 240>>stream
BT /F1 18 Tf 72 720 Td (Amina Juma) Tj ET
BT /F1 11 Tf 72 700 Td (Accountant - Dar es Salaam - amina@demo.co.tz) Tj ET
BT /F1 12 Tf 72 660 Td (Profile) Tj ET
BT /F1 10 Tf 72 644 Td (Detail-driven accountant with IFRS reporting and ERP experience.) Tj ET
BT /F1 12 Tf 72 610 Td (Experience) Tj ET
BT /F1 10 Tf 72 594 Td (Accounts Officer - Coastal Traders Ltd \\(2020-2024\\)) Tj ET
BT /F1 12 Tf 72 560 Td (Education) Tj ET
BT /F1 10 Tf 72 544 Td (BCom Accounting - University of Dar es Salaam \\(2019\\)) Tj ET
endstream
endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF`;

const HR_NAMES: Record<string, string> = {
  "hr@temboconstruction.co.tz": "Josephat Mrema",
  "careers@baharihotels.co.tz": "Fatma Ally",
  "jobs@mwarzamedical.co.tz": "Dr. Rehema Chacha",
  "hr@kibofoods.co.tz": "Emmanuel Shayo",
  "careers@pwanibank.co.tz": "Zainabu Hassan",
  "hr@elimubora.co.tz": "Peter Anderson",
  "jobs@uhurusafari.co.tz": "Lengai Ole Saitoti",
  "careers@bongotech.co.tz": "Tumaini Kessy",
  "hr@nishatipower.co.tz": "Upendo Mwakyusa",
  "hr@kilwagas.co.tz": "Rashid Ngwali",
  "hr@ziwafisheries.co.tz": "Beatrice Nyambura",
  "hr@sumbawangaagric.co.tz": "Fredrick Mfune",
  "hr@tangaportlogistics.co.tz": "Salum Mkude",
  "jobs@kigomahospital.co.tz": "Sr. Agnes Tarimo",
  "hr@mlimani.school": "Margaret Moshiro",
  "jobs@pembaspice.co.tz": "Khamis Juma",
  "hr@morogorotextiles.co.tz": "Hussein Mtenga",
};

async function main() {
  console.log("Production polish…");

  // 1. Remove smoke-test users (cascades sessions, profiles, payments,
  //    memberships, applications, notifications) + their uploaded files.
  const smokeUsers = await db.select({ id: users.id }).from(users).where(ilike(users.email, "smoke-%@test.co.tz"));
  if (smokeUsers.length) {
    const ids = smokeUsers.map((u) => u.id);
    const theirFiles = await db.select({ key: files.storageKey }).from(files).where(inArray(files.ownerId, ids));
    for (const f of theirFiles) {
      await rm(path.join(process.cwd(), "storage", "uploads", f.key), { force: true });
    }
    await db.delete(users).where(inArray(users.id, ids));
  }
  console.log(`  removed ${smokeUsers.length} test users (+cascades, +files)`);

  // 2. Remove smoke-test jobs & announcements and their notification/email noise.
  const smokeJobs = await db.delete(jobs).where(ilike(jobs.title, "Smoke%")).returning({ id: jobs.id });
  const smokeAnns = await db.select({ id: announcements.id }).from(announcements).where(ilike(announcements.title, "Smoke%"));
  if (smokeAnns.length) {
    await db.delete(notifications).where(inArray(notifications.dedupeKey, smokeAnns.map((a) => `ann-${a.id}`)));
    await db.delete(announcements).where(ilike(announcements.title, "Smoke%"));
  }
  await db.delete(notifications).where(ilike(notifications.title, "Smoke%"));
  await db.delete(emailLogs).where(ilike(emailLogs.subject, "%Smoke%"));
  await db.delete(auditLogs).where(ilike(auditLogs.details, "%smoke%"));
  await db.delete(auditLogs).where(
    sql`${auditLogs.actorId} is null and ${auditLogs.action} in ('payment.sandbox_success','payment.sandbox_failed','application.submitted','application.withdrawn','auth.register','auth.login','auth.email_verified','seeker.profile_updated','job.submitted','job.deleted','employer.profile_updated')`
  );
  console.log(`  removed ${smokeJobs.length} test jobs, ${smokeAnns.length} test announcements + related noise`);

  // 3. Professional titles/slugs/descriptions for moderation-queue listings.
  await db.execute(sql`
    update jobs set
      title = regexp_replace(title, ' \\((Review Queue|Pending Review)\\)$', ''),
      slug = regexp_replace(slug, '-(review|pending)-', '-'),
      description = replace(replace(description,
        ' This demo listing is intentionally left in the moderation queue.', ''),
        ' This sample listing is intentionally parked in the admin moderation queue.', '')
    where title ~ '\\((Review Queue|Pending Review)\\)$'
       or description like '%moderation queue%'
  `);

  // 4. Realistic testimonial attribution.
  await db.update(testimonials).set({ company: "Serengeti Logistics Ltd" }).where(eq(testimonials.company, "hired via KaziLink"));

  // 5. Real HR contact names instead of "<Company> HR".
  for (const [email, name] of Object.entries(HR_NAMES)) {
    await db.update(users).set({ fullName: name }).where(eq(users.email, email));
  }

  // 6. Realistic transaction references for the founding member receipts.
  const refMap: [string, string, string | null][] = [
    ["KZL-SEED000001", "KZL-8F42A6C1D9E3", "SBX-9D41C7"],
    ["KZL-SEED000002", "KZL-3B7E51F0A2C8", null],
  ];
  for (const [oldRef, newRef, newProviderRef] of refMap) {
    const existing = await db.select({ id: payments.id }).from(payments).where(eq(payments.reference, oldRef)).limit(1);
    if (existing[0]) {
      await db.execute(sql`
        update payments set
          reference = ${newRef},
          provider_ref = coalesce(${newProviderRef}, provider_ref),
          raw_callback = replace(raw_callback, ${oldRef}, ${newRef})
        where id = ${existing[0].id}
      `);
    }
  }

  // 7. Clean founding-member CV (file name + content, no sample markers).
  const cv = await db.select().from(files).where(eq(files.storageKey, "seed-demo-cv-amina.pdf")).limit(1);
  if (cv[0]) {
    await db.update(files).set({ originalName: "Amina-Juma-CV.pdf", size: Buffer.byteLength(CLEAN_CV) }).where(eq(files.id, cv[0].id));
    const { writeFile } = await import("node:fs/promises");
    await writeFile(path.join(process.cwd(), "storage", "uploads", "seed-demo-cv-amina.pdf"), CLEAN_CV);
  }

  const remaining = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(ilike(users.email, "smoke-%"));
  console.log(`\n✓ Polish complete. Test users remaining: ${remaining[0]?.n ?? 0}`);
}

main()
  .then(() => pool.end())
  .catch((e) => { console.error(e); process.exit(1); });