import { guard, withErrors, ApiError } from "@/lib/auth";
import { getSettings, updateSettings, SETTING_DEFAULTS } from "@/lib/settings";
import { smtpConfigured } from "@/lib/email";
import { azampayConfigured } from "@/lib/payments";
import { body, need, oneOf, s, intV } from "@/lib/validate";
import { audit } from "@/lib/audit";

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const settings = await getSettings(true);
  return Response.json({
    settings,
    environment: {
      smtpConfigured: smtpConfigured(),
      azampayConfigured: azampayConfigured(),
      cronSecretSet: !!process.env.CRON_SECRET,
      webhookSecretSet: !!process.env.PAYMENT_WEBHOOK_SECRET,
      appUrl: process.env.APP_URL ?? "",
    },
  });
});

export const PUT = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  need(b.settings && typeof b.settings === "object", "Expected settings object.");
  const input = b.settings as Record<string, unknown>;
  const patch: Record<string, string> = {};

  for (const key of Object.keys(input)) {
    if (!(key in SETTING_DEFAULTS)) continue;
    const v = input[key];
    if (key === "access_fee") {
      patch[key] = String(intV(v, "Lifetime access amount", 100, 10_000_000));
    } else if (key === "payment_provider") {
      patch[key] = oneOf(v, ["sandbox", "azampay"] as const, "Payment provider");
    } else if (key === "azampay_env") {
      patch[key] = oneOf(v, ["sandbox", "production"] as const, "AzamPay environment");
    } else if (key === "payment_methods") {
      let arr: unknown = v;
      if (typeof v === "string") {
        try { arr = JSON.parse(v); } catch { throw new ApiError(400, "Payment methods must be a JSON array."); }
      }
      need(Array.isArray(arr) && arr.length > 0, "Enable at least one payment method.");
      const valid = (arr as unknown[]).filter((m): m is string =>
        typeof m === "string" && ["mpesa", "airtel", "mixx", "halopesa"].includes(m)
      );
      need(valid.length > 0, "Enable at least one valid payment method.");
      patch[key] = JSON.stringify(valid);
    } else if (key === "notifications_enabled") {
      patch[key] = v === true || v === "true" ? "true" : "false";
    } else {
      patch[key] = s(v, key.replace(/_/g, " "), 0, 2000);
    }
  }
  await updateSettings(patch);
  await audit(admin.id, "settings.updated", "settings", null, Object.keys(patch));
  return Response.json({ ok: true, settings: await getSettings(true) });
});