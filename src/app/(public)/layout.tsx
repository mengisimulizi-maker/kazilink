import type { ReactNode } from "react";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { PublicNav, PublicFooter } from "@/components/public-shell";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  const settings = await getSettings();
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav
        user={
          user
            ? { id: user.id, fullName: user.fullName, role: user.role, membershipActive: user.membershipActive }
            : null
        }
        announcement={settings.announcement_bar}
      />
      <main id="main" className="flex-1">{children}</main>
      <PublicFooter siteName={settings.site_name} supportEmail={settings.support_email} tagline={settings.tagline} />
    </div>
  );
}