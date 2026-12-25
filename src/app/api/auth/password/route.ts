import { db } from "@/db";
import { users, authTokens, sessions } from "@/db/schema";
import { and, eq, gt, isNull } from "drizzle-orm";
import {
  ApiError,
  hashPassword,
  randomToken,
  sha256,
  rateLimit,
  clientIp,
  withErrors,
} from "@/lib/auth";
import { body, emailV, passwordV, need, oneOf } from "@/lib/validate";
import { sendEmail, emailTemplate, smtpConfigured } from "@/lib/email";
import { audit } from "@/lib/audit";

export const POST = withErrors(async (req) => {
  const ip = clientIp(req);
  const b = await body(req);
  const action = oneOf(b.action, ["forgot", "reset"] as const, "Action");

  if (action === "forgot") {
    rateLimit(`forgot:${ip}`, 5, 60 * 60 * 1000);
    const email = emailV(b.email);
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = rows[0];
    let devResetUrl: string | undefined;
    if (user && user.isActive) {
      rateLimit(`forgot-user:${user.id}`, 3, 15 * 60 * 1000);
      const token = randomToken();
      await db.insert(authTokens).values({
        userId: user.id,
        tokenHash: sha256(token),
        purpose: "reset_password",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });
      const path = `/reset-password?token=${token}`;
      await sendEmail({
        to: user.email,
        userId: user.id,
        subject: "Reset your KaziLink password",
        html: emailTemplate(
          "Password reset request",
          `<p>Hello ${user.fullName},</p><p>We received a request to reset your password. This link expires in 1 hour:</p>
           <p><a href="${req.nextUrl.origin}${path}" style="background:#142B4F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Choose a new password</a></p>
           <p>If you did not request this, ignore this email — your password stays unchanged.</p>`
        ),
      });
      if (!smtpConfigured()) devResetUrl = path;
      await audit(user.id, "auth.password_reset_requested", "user", user.id, null, ip);
    }
    // Same response whether or not the account exists (no enumeration in production).
    return Response.json({ ok: true, devResetUrl });
  }

  rateLimit(`reset:${ip}`, 10, 60 * 60 * 1000);
  const token = typeof b.token === "string" ? b.token : "";
  if (!/^[a-f0-9]{64}$/.test(token)) throw new ApiError(400, "Invalid reset link.");
  const password = passwordV(b.password);
  need(b.confirmPassword === password, "Passwords do not match.");
  const rows = await db
    .select({ t: authTokens, u: users })
    .from(authTokens)
    .innerJoin(users, eq(authTokens.userId, users.id))
    .where(
      and(
        eq(authTokens.tokenHash, sha256(token)),
        eq(authTokens.purpose, "reset_password"),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, new Date())
      )
    )
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError(400, "This reset link is invalid or has expired. Request a new one.");
  const passwordHash = await hashPassword(password);
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, row.u.id));
  await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, row.t.id));
  // Invalidate every existing session for this user.
  await db.delete(sessions).where(eq(sessions.userId, row.u.id));
  await audit(row.u.id, "auth.password_reset", "user", row.u.id, null, ip);
  return Response.json({ ok: true });
});