import { rateLimit, clientIp, withErrors } from "@/lib/auth";
import { verifyAndApplyWebhook } from "@/lib/payments";

/**
 * External gateway callback. Authenticated by HMAC-SHA256 signature over the
 * raw body (x-webhook-signature header) — never by session or frontend flags.
 */
export const POST = withErrors(async (req) => {
  rateLimit(`webhook:${clientIp(req)}`, 120, 60 * 1000);
  const raw = await req.text();
  const signature = req.headers.get("x-webhook-signature") ?? "";
  const result = await verifyAndApplyWebhook(raw, signature, "webhook");
  return Response.json(result);
});