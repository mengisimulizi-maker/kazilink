import { db } from "@/db";
import { users, userProfiles, employers, authTokens } from "@/db/schema";
import {
  ApiError,
  createSession,
  hashPassword,
  randomToken,
  sha256,
  rateLimit,
  clientIp,
  withErrors,
  pgCode,
} from "@/lib/auth";
import { body, s, emailV, phoneV, passwordV, oneOf, need, optS } from "@/lib/validate";
import { sendEmail, emailTemplate, smtpConfigured } from "@/lib/email";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export const POST = withErrors(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 6, 60 * 60 * 1000);
  const b = await body(req);
  const fullName = s(b.fullName, "Full name", 3, 120);
  const email = emailV(b.email);
  const phone = phoneV(b.phone);
  const password = passwordV(b.password);
  need(b.confirmPassword === password, "Passwords do not match.");
  const location = s(b.location, "Location", 2, 120);
  const role = oneOf(b.role, ["seeker", "employer"] as const, "Account type");

  let company: { name: string; industry: string; description: string; website: string } | null = null;
  if (role === "employer") {
    company = {
      name: s(b.companyName, "Company name", 2, 160),
      industry: s(b.industry, "Industry", 2, 120),
      description: s(b.companyDescription, "Company description", 20, 4000),
      website: optS(b.website, "Website", 200),
    };
  }

  const passwordHash = await hashPassword(password);
  let user;
  try {
    const rows = await db
      .insert(users)
      .values({ fullName, email, phone, passwordHash, role, location })
      .returning();
    user = rows[0];
  } catch (e) {
    if (pgCode(e) === "23505") {
      throw new ApiError(409, "An account with this email already exists. Try signing in.");
    }
    throw e;
  }

  if (role === "seeker") {
    await db.insert(userProfiles).values({ userId: user.id });
  } else if (company) {
    await db.insert(employers).values({
      userId: user.id,
      companyName: company.name,
      industry: company.industry,
      description: company.description,
      website: company.website,
      location,
      phone,
      status: "pending",
    });
  }

  const token = randomToken();
  await db.insert(authTokens).values({
    userId: user.id,
    tokenHash: sha256(token),
    purpose: "verify_email",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
  });
  const verifyPath = `/verify-email?token=${token}`;
  const origin = req.nextUrl.origin;
  const delivery = await sendEmail({
    to: email,
    userId: user.id,
    subject: "Verify your KaziLink email address",
    html: emailTemplate(
      "Confirm your email",
      `<p>Hello ${fullName}, welcome to KaziLink.</p>
       <p>Confirm your email address to secure your account${role === "seeker" ? " and activate your access" : ""}:</p>
       <p><a href="${origin}${verifyPath}" style="background:#142B4F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Verify my email</a></p>
       <p>This link expires in 24 hours.</p>`
    ),
  });

  await notify(user.id, {
    type: "system",
    title: role === "seeker" ? "Welcome to KaziLink" : "Company submitted for review",
    body:
      role === "seeker"
        ? "Complete your profile, verify your email, then unlock lifetime job access with a single payment."
        : "Our team will review your company details. You can post jobs once approved.",
    link: role === "seeker" ? "/dashboard" : "/employer",
    dedupeKey: "welcome",
  });

  await createSession(user.id, { ip: clientIp(req), userAgent: req.headers.get("user-agent") ?? "" });
  await audit(user.id, "auth.register", "user", user.id, { role }, clientIp(req));

  return Response.json({
    ok: true,
    role,
    redirect: role === "employer" ? "/employer" : "/dashboard",
    emailDelivery: delivery,
    // In development (no SMTP configured) email lands in the admin outbox;
    // surface the verification link so the flow remains fully testable.
    devVerificationUrl: !smtpConfigured() ? verifyPath : undefined,
  });
});