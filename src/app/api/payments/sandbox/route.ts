import { db } from "@/db";
import { payments } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { ApiError, guard, randomToken, withErrors } from "@/lib/auth";
import { body, oneOf } from "@/lib/validate";
import { paymentConfig, signPayload, verifyAndApplyWebhook } from "@/lib/payments";
import { audit } from "@/lib/audit";

/**
 * TEST GATEWAY SIMULATOR — only available when the effective provider is
 * "sandbox" (no live AzamPay credentials). It plays the role of the payment
 * provider's server: it constructs a signed callback and routes it through
 * the exact same signature-verified, idempotent webhook pipeline used in
 * production. No real money moves. Disabled entirely when AzamPay is live.
 */
export const POST = withErrors(async (req) => {
  const user = await guard(req, ["seeker"]);
  const b = await body(req);
  const reference = typeof b.reference === "string" ? b.reference : "";
  const outcome = oneOf(b.outcome, ["success", "failed"] as const, "Outcome");
  const cfg = await paymentConfig();
  if (cfg.provider !== "sandbox") {
    throw new ApiError(403, "Sandbox checkout is disabled while a live payment provider is active.");
  }
  const rows = await db
    .select()
    .from(payments)
    .where(and(eq(payments.reference, reference), eq(payments.userId, user.id)))
    .limit(1);
  const p = rows[0];
  if (!p) throw new ApiError(404, "Payment not found.");
  if (p.provider !== "sandbox") throw new ApiError(400, "This payment belongs to a live provider.");
  if (p.status !== "pending") throw new ApiError(409, `This payment is already ${p.status}.`);

  // Simulated gateway callback, signed exactly like a real provider callback.
  const payload = {
    reference: p.reference,
    status: outcome,
    amount: p.amount,
    providerRef: `SBX-${randomToken(4).toUpperCase()}`,
    reason: outcome === "failed" ? "Payment declined in the test gateway (simulated)." : undefined,
  };
  const raw = JSON.stringify(payload);
  const signature = signPayload(raw);
  const result = await verifyAndApplyWebhook(raw, signature, "sandbox-gateway");
  await audit(user.id, `payment.sandbox_${outcome}`, "payment", p.reference);
  return Response.json(result);
});