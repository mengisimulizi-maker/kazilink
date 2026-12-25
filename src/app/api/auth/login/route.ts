import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  ApiError,
  createSession,
  verifyPassword,
  rateLimit,
  clientIp,
  withErrors,
  recordLoginAttempt,
  assertLoginNotLocked,
} from "@/lib/auth";
import { body, emailV, s } from "@/lib/validate";
import { audit } from "@/lib/audit";

export const POST = withErrors(async (req) => {
  const ip = clientIp(req);
  rateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
  const b = await body(req);
  const email = emailV(b.email);
  const password = s(b.password, "Password", 1, 128);
  await assertLoginNotLocked(email);

  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;
  await recordLoginAttempt(email, ip, ok);
  if (!user || !ok) {
    throw new ApiError(401, "Incorrect email or password.");
  }
  if (!user.isActive) {
    throw new ApiError(403, "This account has been deactivated. Contact support.");
  }
  await createSession(user.id, { ip, userAgent: req.headers.get("user-agent") ?? "" });
  await audit(user.id, "auth.login", "user", user.id, null, ip);
  return Response.json({
    ok: true,
    role: user.role,
    redirect: user.role === "admin" ? "/admin" : user.role === "employer" ? "/employer" : "/dashboard",
  });
});