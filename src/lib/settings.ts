import { db } from "@/db";
import { platformSettings } from "@/db/schema";
import { eq } from "drizzle-orm";

export const SETTING_DEFAULTS: Record<string, string> = {
  site_name: "KaziLink",
  tagline: "Verified jobs. Yearly access.",
  support_email: "support@kazilink.co.tz",
  access_fee: "30000",
  currency: "TZS",
  payment_provider: "sandbox",
  payment_methods: '["mpesa","airtel","mixx","halopesa"]',
  azampay_env: "sandbox",
  hero_title: "Verified job opportunities. Yearly access.",
  hero_subtitle:
    "Find verified opportunities from trusted employers. Apply with confidence and grow your career.",
  announcement_bar: "",
  seo_description:
    "KaziLink connects job seekers with verified employers. Unlock yearly job updates, applications and alerts.",
  email_from: "KaziLink <no-reply@kazilink.co.tz>",
  notifications_enabled: "true",
};

const g = globalThis as typeof globalThis & {
  __kaziSettings?: { at: number; data: Record<string, string> };
};

export async function getSettings(force = false): Promise<Record<string, string>> {
  if (!force && g.__kaziSettings && Date.now() - g.__kaziSettings.at < 30_000) {
    return g.__kaziSettings.data;
  }
  try {
    const rows = await db.select().from(platformSettings);
    const data = { ...SETTING_DEFAULTS };
    for (const row of rows) data[row.key] = row.value;
    g.__kaziSettings = { at: Date.now(), data };
    return data;
  } catch (err) {
    console.warn("[settings] DB unavailable, using defaults:", (err as Error)?.message ?? err);
    // Cache defaults briefly so we don't hammer a dead DB on every request.
    const data = { ...SETTING_DEFAULTS };
    g.__kaziSettings = { at: Date.now(), data };
    return data;
  }
}

export async function updateSettings(patch: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in SETTING_DEFAULTS)) continue;
    await db
      .insert(platformSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value, updatedAt: new Date() },
      });
  }
  g.__kaziSettings = undefined;
}

export function invalidateSettingsCache(): void {
  g.__kaziSettings = undefined;
}

export function feeOf(settings: Record<string, string>): number {
  const n = parseInt(settings.access_fee, 10);
  return Number.isFinite(n) && n > 0 ? n : 30000;
}

export { eq };