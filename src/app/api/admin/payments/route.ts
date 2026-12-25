import { db } from "@/db";
import { payments, users, memberships } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, need, oneOf } from "@/lib/validate";
import { applyPaymentResult, azamTransactionStatus, paymentConfig } from "@/lib/payments";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const status = req.nextUrl.searchParams.get("status") ?? "";
  const where = ["pending", "success", "failed", "cancelled", "refunded"].includes(status)
    ? eq(payments.status, status as "pending")
    : undefined;
  const rows = await db
    .select({ p: payments, u: users })
    .from(payments)
    .innerJoin(users, eq(payments.userId, users.id))
    .where(where)
    .orderBy(desc(payments.createdAt))
    .limit(150);
  const revenue = await db
    .select({ n: sql<number>`coalesce(sum(${payments.amount}),0)::int` })
    .from(payments)
    .where(eq(payments.status, "success"));
  const cfg = await paymentConfig();
  return Response.json({
    revenue: revenue[0]?.n ?? 0,
    fee: cfg.fee,
    provider: cfg.provider,
    payments: rows.map((r) => ({
      id: r.p.id,
      reference: r.p.reference,
      providerRef: r.p.providerRef,
      amount: r.p.amount,
      currency: r.p.currency,
      method: r.p.method,
      provider: r.p.provider,
      phone: r.p.phone,
      status: r.p.status,
      failureReason: r.p.failureReason,
      createdAt: r.p.createdAt,
      verifiedAt: r.p.verifiedAt,
      user: { id: r.u.id, fullName: r.u.fullName, email: r.u.email },
    })),
  });
});

export const POST = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  need(typeof b.id === "number", "Invalid payment id.");
  const action = oneOf(b.action, ["verify", "refund"] as const, "Action");
  const rows = await db.select().from(payments).where(eq(payments.id, b.id as number)).limit(1);
  const p = rows[0];
  if (!p) throw new ApiError(404, "Payment not found.");

  if (action === "verify") {
    if (p.status === "success") return Response.json({ ok: true, status: "success", already: true });
    if (p.provider === "azampay") {
      const cfg = await paymentConfig();
      const check = await azamTransactionStatus(p.reference, cfg.azampayEnv);
      if (check.status !== "success") {
        throw new ApiError(400, `Gateway reports the transaction as "${check.status}". Access was not activated.`);
      }
      const raw = JSON.stringify({ reference: p.reference, status: "success", amount: p.amount, providerRef: p.providerRef ?? undefined });
      const result = await applyPaymentResult({ reference: p.reference, status: "success", amount: p.amount }, raw, `admin-verify:${admin.id}`);
      await audit(admin.id, "payment.verified_via_gateway", "payment", p.reference);
      return Response.json(result);
    }
    // Sandbox/offline: manual admin confirmation is an explicit, audited business action.
    const raw = JSON.stringify({ reference: p.reference, status: "success", amount: p.amount, via: "manual-admin" });
    const result = await applyPaymentResult(
      { reference: p.reference, status: "success", amount: p.amount, providerRef: p.providerRef ?? "MANUAL-CONFIRM" },
      raw,
      `admin-manual:${admin.id}`
    );
    await audit(admin.id, "payment.manually_confirmed", "payment", p.reference);
    return Response.json(result);
  }

  // refund
  if (p.status !== "success") throw new ApiError(400, "Only verified payments can be refunded.");
  await db.update(payments).set({ status: "refunded", updatedAt: new Date() }).where(eq(payments.id, p.id));
  await db
    .update(memberships)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(eq(memberships.userId, p.userId));
  await notify(p.userId, {
    type: "payment",
    title: "Payment refunded",
    body: `Your payment ${p.reference} was refunded and lifetime access has been paused.`,
    link: "/dashboard?tab=membership",
    dedupeKey: `refund-${p.reference}`,
  });
  await audit(admin.id, "payment.refunded", "payment", p.reference);
  return Response.json({ ok: true });
});