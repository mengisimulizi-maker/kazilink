import { db } from "@/db";
import { authTokens, users } from "@/db/schema";
import { and, eq, gt, isNull } from "drizzle-orm";
import {
  ApiError,
  randomToken,
  sha256,
  guard,
  rateLimit,
  clientIp,
  withErrors,
} from "@/lib/auth";
import { body } from "@/lib/validate";
import { sendEmail, emailTemplate, smtpConfigured } from "@/lib/email";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export const POST = withErrors(async (req) => {
  rateLimit(`verify:${clientIp(req)}`, 30, 60 * 60 * 1000);
  const b = await body(req);

  if (b.resend === true) {
    const user = await guard(req);
    if (user.emailVerified) return Response.json({ ok: true, alreadyVerified: true });
    rateLimit(`verify-resend:${user.id}`, 3, 10 * 60 * 1000);
    const token = randomToken();
    await db.insert(authTokens).values({
      userId: user.id,
      tokenHash: sha256(token),
      purpose: "verify_email",
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    });
    const path = `/verify-email?token=${token}`;
    const delivery = await sendEmail({
      to: user.email,
      userId: user.id,
      subject: "Verify your KaziLink email address",
      html: emailTemplate(
        "Confirm your email",
        `<p>Use the link below to verify your email address:</p>
         <p><a href="${req.nextUrl.origin}${path}" style="background:#142B4F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Verify my email</a></p>`
      ),
    });
    return Response.json({
      ok: true,
      emailDelivery: delivery,
      devVerificationUrl: !smtpConfigured() ? path : undefined,
    });
  }

  const token = typeof b.token === "string" ? b.token : "";
  if (!/^[a-f0-9]{64}$/.test(token)) throw new ApiError(400, "Invalid verification link.");
  const rows = await db
    .select({ t: authTokens, u: users })
    .from(authTokens)
    .innerJoin(users, eq(authTokens.userId, users.id))
    .where(
      and(
        eq(authTokens.tokenHash, sha256(token)),
        eq(authTokens.purpose, "verify_email"),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, new Date())
      )
    )
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError(400, "This verification link is invalid or has expired. Request a new one.");
  await db.update(users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, row.u.id));
  await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, row.t.id));
  await notify(row.u.id, {
    type: "system",
    title: "Email verified",
    body: "Your email address is confirmed. Your account is fully secured.",
    dedupeKey: "email-verified",
  });
  await audit(row.u.id, "auth.email_verified", "user", row.u.id);
  return Response.json({ ok: true });
});