import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageSquare } from "lucide-react";
import { ContactForm } from "@/components/forms";
import { getSettings } from "@/lib/settings";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/motion";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about payments, employer verification or your account? The KaziLink team replies within one business day.",
};

export default async function ContactPage() {
  const settings = await getSettings();
  return (
    <div>
      <PageHero
        eyebrow="We're here to help"
        title="Contact us"
        subtitle="Payment issue? Employer verification? Account question? Send a message and a real human replies within one business day."
        compact
      />
      <div className="container-x grid gap-8 py-10 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          {[
            { Icon: Mail, t: "Email", d: settings.support_email },
            { Icon: Clock, t: "Support hours", d: "Monday – Saturday, 8:00 – 18:00 EAT" },
            { Icon: MapPin, t: "Based in", d: "Dar es Salaam, Tanzania" },
            { Icon: MessageSquare, t: "Response time", d: "Within 1 business day" },
          ].map((x, i) => (
            <Reveal key={x.t} delay={i * 70}>
              <div className="card card-hover flex items-center gap-4 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white shadow-[0_8px_20px_rgba(20,43,79,.25)]">
                  <x.Icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-navy/50">{x.t}</div>
                  <div className="text-sm font-semibold">{x.d}</div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={120}>
          <ContactForm />
        </Reveal>
      </div>
    </div>
  );
}