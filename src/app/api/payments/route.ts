import { db } from "@/db";
import { payments, memberships } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { guard, withErrors } from "@/lib/auth";
import { body, oneOf, phoneV } from "@/lib/validate";
import { paymentConfig, createPayment, METHODS, type MethodId } from "@/lib/payments";

export const GET = withErrors(async (req) => {
  const user = await guard(req);
  const cfg = await paymentConfig();
  const history = await db
    .select()
    .from(payments)
    .where(eq(payments.userId, user.id))
    .orderBy(desc(payments.createdAt))
    .limit(50);
  const membership = (
    await db.select().from(memberships).where(eq(memberships.userId, user.id)).limit(1)
  )[0] ?? null;
  return Response.json({
    config: {
      fee: cfg.fee,
      currency: cfg.currency,
      provider: cfg.provider,
      azampayConfigured: cfg.azampayConfigured,
      azampayEnv: cfg.azampayEnv,
      methods: cfg.methods.map((m) => ({ id: m.id, label: m.label, network: m.network })),
      allMethods: METHODS,
    },
    membership,
    payments: history.map((p) => ({
      id: p.id,
      reference: p.reference,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      provider: p.provider,
      status: p.status,
      failureReason: p.failureReason,
      createdAt: p.createdAt,
      verifiedAt: p.verifiedAt,
    })),
  });
});

export const POST = withErrors(async (req) => {
  const user = await guard(req, ["seeker"]);
  const b = await body(req);
  const method = oneOf(b.method, ["mpesa", "airtel", "mixx", "halopesa"] as const, "Payment method") as MethodId;
  const phone = phoneV(b.phone);
  const result = await createPayment(user, method, phone);
  return Response.json({ ok: true, ...result });
});