import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/db";
import { payments, memberships, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ApiError, randomToken, sha256, rateLimit, type SessionUser } from "./auth";
import { getSettings, feeOf } from "./settings";
import { audit } from "./audit";
import { notify } from "./notifications";
import { sendEmail, emailTemplate } from "./email";

export const METHODS = [
  { id: "mpesa", label: "M-Pesa", network: "Vodacom" },
  { id: "airtel", label: "Airtel Money", network: "Airtel" },
  { id: "mixx", label: "Mixx by Yas", network: "Yas (formerly Tigo)" },
  { id: "halopesa", label: "HaloPesa", network: "Halotel" },
] as const;
export type MethodId = (typeof METHODS)[number]["id"];

const PROVIDER_MAP: Record<MethodId, string> = {
  mpesa: "Mpesa",
  airtel: "Airtel",
  mixx: "Tigo",
  halopesa: "Halopesa",
};

export function azampayConfigured(): boolean {
  return !!(
    process.env.AZAMPAY_CLIENT_ID &&
    process.env.AZAMPAY_CLIENT_SECRET &&
    process.env.AZAMPAY_APP_NAME
  );
}

export async function paymentConfig() {
  const st = await getSettings();
  const provider: "sandbox" | "azampay" =
    st.payment_provider === "azampay" && azampayConfigured() ? "azampay" : "sandbox";
  let enabled: string[] = [];
  try {
    enabled = JSON.parse(st.payment_methods);
  } catch {
    enabled = [];
  }
  if (!Array.isArray(enabled) || enabled.length === 0) {
    enabled = ["mpesa", "airtel", "mixx", "halopesa"];
  }
  return {
    fee: feeOf(st),
    currency: st.currency || "TZS",
    provider,
    methods: METHODS.filter((m) => enabled.includes(m.id)),
    azampayConfigured: azampayConfigured(),
    azampayEnv: st.azampay_env === "production" ? "production" : "sandbox",
  };
}

/* ----------------------------- Webhook signatures ----------------------------- */

export function webhookSecret(): string {
  return (
    process.env.PAYMENT_WEBHOOK_SECRET ||
    sha256((process.env.DATABASE_URL ?? "kazi") + "::kazi-webhook-secret")
  );
}

export function signPayload(raw: string): string {
  return createHmac("sha256", webhookSecret()).update(raw).digest("hex");
}

export function verifySignature(raw: string, sig: string): boolean {
  const expected = signPayload(raw);
  if (sig.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(sig, "utf8"), Buffer.from(expected, "utf8"));
  } catch {
    return false;
  }
}

/* ------------------------------- AzamPay client ------------------------------- */

const g = globalThis as typeof globalThis & {
  __azamToken?: { token: string; exp: number };
};

async function azamAccessToken(env: string): Promise<string> {
  if (g.__azamToken && g.__azamToken.exp > Date.now()) return g.__azamToken.token;
  const base =
    env === "production"
      ? "https://authenticator.azampay.co.tz"
      : "https://authenticator-sandbox.azampay.co.tz";
  const res = await fetch(`${base}/AppRegistration/GenerateToken`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      appName: process.env.AZAMPAY_APP_NAME,
      clientId: process.env.AZAMPAY_CLIENT_ID,
      clientSecret: process.env.AZAMPAY_CLIENT_SECRET,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await res.json().catch(() => null)) as {
    data?: { accessToken?: string };
    message?: string;
  } | null;
  const token = data?.data?.accessToken;
  if (!res.ok || !token) {
    throw new Error(data?.message || "AzamPay authentication failed.");
  }
  g.__azamToken = { token, exp: Date.now() + 50 * 60 * 1000 };
  return token;
}

function azamBase(env: string): string {
  return env === "production"
    ? "https://checkout.azampay.co.tz"
    : "https://sandbox.azampay.co.tz";
}

async function azamMnoCheckout(
  p: { reference: string; amount: number; phone: string; method: MethodId },
  env: string
): Promise<string | null> {
  const token = await azamAccessToken(env);
  const res = await fetch(`${azamBase(env)}/azampay/mno/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      accountNumber: p.phone,
      amount: String(p.amount),
      currency: "TZS",
      externalId: p.reference,
      provider: PROVIDER_MAP[p.method],
      additionalProperties: {},
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    transactionId?: string;
    message?: string;
  } | null;
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || "AzamPay checkout request was rejected.");
  }
  return data.transactionId ?? null;
}

export async function azamTransactionStatus(
  reference: string,
  env: string
): Promise<{ status: string; raw: unknown }> {
  const token = await azamAccessToken(env);
  const res = await fetch(
    `${azamBase(env)}/azampay/gettransactionstatus?externalId=${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) }
  );
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    transactionstatus?: string;
    status?: string;
    message?: string;
  } | null;
  const raw = (data?.transactionstatus ?? data?.status ?? "").toLowerCase();
  const status = raw.includes("success") || raw.includes("complete")
    ? "success"
    : raw.includes("fail") || raw.includes("reject")
      ? "failed"
      : "pending";
  return { status, raw: data };
}

/* ------------------------------ Payment lifecycle ----------------------------- */

export async function createPayment(user: SessionUser, method: MethodId, phone: string) {
  if (user.role !== "seeker") throw new ApiError(403, "Only job seeker accounts purchase access.");
  if (!user.emailVerified) {
    throw new ApiError(403, "Verify your email address before making a payment.");
  }
  if (user.membershipActive) {
    throw new ApiError(409, "Your lifetime access is already active. No further payment is needed.");
  }
  const cfg = await paymentConfig();
  if (!cfg.methods.some((m) => m.id === method)) {
    throw new ApiError(400, "That payment method is currently disabled.");
  }
  rateLimit(`pay:${user.id}`, 10, 60 * 60 * 1000);
  const reference = `KZL-${randomToken(6).toUpperCase()}`;
  const rows = await db
    .insert(payments)
    .values({
      userId: user.id,
      amount: cfg.fee,
      currency: cfg.currency,
      provider: cfg.provider,
      method,
      phone,
      reference,
      status: "pending",
    })
    .returning();
  const payment = rows[0];
  await audit(user.id, "payment.created", "payment", reference, {
    amount: cfg.fee,
    method,
    provider: cfg.provider,
  });

  if (cfg.provider === "azampay") {
    try {
      const providerRef = await azamMnoCheckout(
        { reference, amount: cfg.fee, phone, method },
        cfg.azampayEnv
      );
      await db
        .update(payments)
        .set({ providerRef, updatedAt: new Date() })
        .where(eq(payments.id, payment.id));
      return {
        reference,
        provider: "azampay" as const,
        checkoutUrl: null,
        message:
          "A payment prompt has been sent to your phone. Enter your PIN to approve. Access activates automatically once the gateway confirms.",
      };
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Provider error";
      await db
        .update(payments)
        .set({ status: "failed", failureReason: reason, updatedAt: new Date() })
        .where(eq(payments.id, payment.id));
      throw new ApiError(502, `Payment provider error: ${reason}. You have not been charged.`);
    }
  }

  return {
    reference,
    provider: "sandbox" as const,
    checkoutUrl: `/pay/${reference}`,
    message: "Test gateway checkout created. No real money moves in sandbox mode.",
  };
}

type ResultPayload = {
  reference: string;
  status: "success" | "failed" | "cancelled";
  providerRef?: string;
  amount?: number;
  reason?: string;
};

/**
 * The ONLY path that activates membership. Idempotent, row-locked,
 * amount-checked. Never trusts a frontend success flag.
 */
export async function applyPaymentResult(
  payload: ResultPayload,
  raw: string,
  via: string
): Promise<{ ok: true; status: string; already: boolean }> {
  const result = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(payments)
      .where(eq(payments.reference, payload.reference))
      .limit(1)
      .for("update");
    const p = rows[0];
    if (!p) throw new ApiError(404, "Unknown payment reference.");
    if (p.status === "success") {
      return { status: "success", already: true, userId: p.userId, amount: p.amount };
    }
    if (payload.amount !== undefined && Number(payload.amount) !== p.amount) {
      throw new ApiError(400, "Callback amount does not match the transaction.");
    }
    if (payload.status === "success") {
      await tx
        .update(payments)
        .set({
          status: "success",
          providerRef: payload.providerRef ?? p.providerRef,
          verifiedAt: new Date(),
          rawCallback: raw.slice(0, 4000),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, p.id));
      await tx
        .insert(memberships)
        .values({ userId: p.userId, paymentId: p.id, status: "active", source: "payment" })
        .onConflictDoUpdate({
          target: memberships.userId,
          set: {
            status: "active",
            paymentId: p.id,
            activatedAt: new Date(),
            revokedAt: null,
          },
        });
      return { status: "success", already: false, userId: p.userId, amount: p.amount };
    }
    if (p.status === "pending") {
      await tx
        .update(payments)
        .set({
          status: payload.status,
          failureReason: (payload.reason ?? "").slice(0, 500),
          rawCallback: raw.slice(0, 4000),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, p.id));
    }
    return { status: payload.status, already: false, userId: p.userId, amount: p.amount };
  });

  if (!result.already) {
    await audit(null, `payment.${result.status}`, "payment", payload.reference, {
      via,
      amount: result.amount,
    });
    if (result.status === "success") {
      await notify(result.userId, {
        type: "payment",
        title: "Lifetime access unlocked",
        body: "Your payment was verified. All verified job updates are now unlocked — forever.",
        link: "/dashboard",
        dedupeKey: `pay-${payload.reference}`,
      });
      const u = await db.select().from(users).where(eq(users.id, result.userId)).limit(1);
      if (u[0]) {
        await sendEmail({
          to: u[0].email,
          userId: u[0].id,
          subject: "Payment confirmed — your lifetime access is active",
          html: emailTemplate(
            "Access unlocked 🎉",
            `<p>Hello ${u[0].fullName},</p>
             <p>We verified your payment of <strong>${result.amount.toLocaleString()} TZS</strong> (reference <strong>${payload.reference}</strong>).</p>
             <p>Your lifetime access is now active. Browse verified jobs and receive alerts straight to your dashboard.</p>
             <p><a href="${process.env.APP_URL ?? ""}/dashboard" style="background:#142B4F;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Open my dashboard</a></p>`
          ),
        });
      }
    }
  }
  return { ok: true, status: result.status, already: result.already };
}

export async function verifyAndApplyWebhook(rawBody: string, signature: string, via: string) {
  if (!verifySignature(rawBody, signature)) {
    throw new ApiError(401, "Invalid webhook signature.");
  }
  let payload: ResultPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    throw new ApiError(400, "Invalid webhook payload.");
  }
  if (!payload?.reference || !["success", "failed", "cancelled"].includes(payload.status)) {
    throw new ApiError(400, "Webhook payload must include reference and a valid status.");
  }
  return applyPaymentResult(payload, rawBody, via);
}