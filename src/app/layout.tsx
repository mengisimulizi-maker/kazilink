import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/inter";
import "./globals.css";
import { ToastProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: {
    default: "KaziLink — Verified Jobs in Tanzania.",
    template: "%s · KaziLink",
  },
  description:
    "KaziLink connects job seekers with verified employers in Tanzania. Unlock yearly job updates, applications and alerts.",
  openGraph: {
    title: "KaziLink — Verified Jobs in Tanzania",
    description:
      "Unlock verified job opportunities with yearly access. Employers are vetted, listings are moderated.",
    type: "website",
    siteName: "KaziLink",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#142B4F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-navy-05 text-navy antialiased">
        <a href="#main" className="skip-link">Skip to main content</a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}