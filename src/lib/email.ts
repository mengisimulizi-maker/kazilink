import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/db";
import { emailLogs } from "@/db/schema";
import { getSettings } from "./settings";

export function smtpConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

const g = globalThis as typeof globalThis & { __kaziMailer?: Transporter };

function getTransport(): Transporter {
  if (!g.__kaziMailer) {
    g.__kaziMailer = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT ?? "587", 10),
      secure: (process.env.SMTP_PORT ?? "587") === "465",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return g.__kaziMailer;
}

export function emailTemplate(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f2f4f8;font-family:Segoe UI,Arial,sans-serif;">
  <div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid rgba(20,43,79,.12)">
    <div style="background:#142B4F;padding:24px 32px;">
      <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:.5px">Kazi<span style="opacity:.7">Link</span></span>
    </div>
    <div style="padding:32px;color:#142B4F;">
      <h1 style="font-size:20px;margin:0 0 16px">${title}</h1>
      <div style="font-size:14px;line-height:1.7;color:rgba(20,43,79,.85)">${bodyHtml}</div>
    </div>
    <div style="padding:16px 32px;border-top:1px solid rgba(20,43,79,.1);font-size:12px;color:rgba(20,43,79,.6)">
      You receive this email because of your KaziLink account settings. Manage alerts in your dashboard.
    </div>
  </div></body></html>`;
}

export type SendResult = "sent" | "failed" | "logged";

/**
 * Sends via SMTP when configured; otherwise records the message in the
 * email_logs outbox (visible to admins) so development flows stay testable.
 */
export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  userId?: number | null;
}): Promise<SendResult> {
  const settings = await getSettings();
  let status: SendResult = "logged";
  let error = "";
  let provider = "outbox";
  if (smtpConfigured()) {
    provider = "smtp";
    try {
      await getTransport().sendMail({
        from: settings.email_from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
      });
      status = "sent";
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message : String(e);
      console.error("[email] send failed:", error);
    }
  }
  try {
    await db.insert(emailLogs).values({
      userId: opts.userId ?? null,
      toEmail: opts.to,
      subject: opts.subject,
      html: opts.html,
      status,
      provider,
      error,
    });
  } catch (e) {
    console.error("[email] failed to log email", e);
  }
  return status;
}