import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { rateLimit, clientIp, withErrors } from "@/lib/auth";
import { body, s, emailV } from "@/lib/validate";
import { getSettings } from "@/lib/settings";
import { sendEmail, emailTemplate } from "@/lib/email";

export const POST = withErrors(async (req) => {
  rateLimit(`contact:${clientIp(req)}`, 5, 60 * 60 * 1000);
  const b = await body(req);
  const name = s(b.name, "Name", 2, 120);
  const email = emailV(b.email);
  const subject = s(b.subject, "Subject", 3, 160);
  const message = s(b.message, "Message", 10, 4000);
  await db.insert(contactMessages).values({ name, email, subject, message });
  const settings = await getSettings();
  await sendEmail({
    to: settings.support_email,
    subject: `[Contact] ${subject}`,
    html: emailTemplate(
      "New contact message",
      `<p><strong>${name}</strong> (${email}) wrote:</p><p>${message.replace(/</g, "&lt;")}</p>`
    ),
  });
  return Response.json({ ok: true });
});