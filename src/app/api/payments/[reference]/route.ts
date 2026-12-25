import { db } from "@/db";
import { payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";

export const GET = withErrors(async (req, ctx: { params: Promise<{ reference: string }> }) => {
  const user = await guard(req);
  const { reference } = await ctx.params;
  const rows = await db.select().from(payments).where(eq(payments.reference, reference)).limit(1);
  const p = rows[0];
  if (!p) throw new ApiError(404, "Payment not found.");
  if (p.userId !== user.id && user.role !== "admin") {
    throw new ApiError(403, "You do not have permission to view this payment.");
  }
  return Response.json({
    payment: {
      reference: p.reference,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      provider: p.provider,
      status: p.status,
      failureReason: p.failureReason,
      phone: p.phone,
      createdAt: p.createdAt,
      verifiedAt: p.verifiedAt,
      checkoutUrl: p.provider === "sandbox" && p.status === "pending" ? `/pay/${p.reference}` : null,
    },
  });
});