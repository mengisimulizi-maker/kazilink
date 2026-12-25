import type { Metadata } from "next";
import { CheckCircle2, Clock, ShieldCheck, XCircle } from "lucide-react";

export const metadata: Metadata = { title: "Refund policy", description: "When and how KaziLink access can be refunded." };

export default function RefundsPage() {
  return (
    <div className="container-x max-w-3xl py-10">
      <p className="section-eyebrow">Legal</p>
      <h1 className="section-title">Refund policy</h1>
      <p className="mt-2 text-xs text-navy/50">Last updated: 1 February 2026</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { Icon: Clock, t: "7-day window", d: "Request within 7 days of payment" },
          { Icon: ShieldCheck, t: "Fair review", d: "Every request reviewed by a human" },
          { Icon: CheckCircle2, t: "Original channel", d: "Refunds return via your mobile money" },
        ].map((x) => (
          <div key={x.t} className="card p-5 text-center">
            <x.Icon className="mx-auto h-5 w-5 text-navy" />
            <div className="mt-2 text-sm font-bold">{x.t}</div>
            <div className="mt-1 text-xs text-navy/85">{x.d}</div>
          </div>
        ))}
      </div>

      <div className="card mt-5 space-y-5 p-6 text-sm leading-relaxed text-navy/85 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-navy">
        <section>
          <h2>1. When you can get a refund</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li><strong>Duplicate payment:</strong> you were charged twice for the same access — the duplicate is refunded in full, anytime.</li>
            <li><strong>Technical failure:</strong> money left your account but access was not activated and our team cannot resolve it within 3 business days.</li>
            <li><strong>7-day guarantee:</strong> within 7 days of payment, provided you have not submitted any job application yet.</li>
          </ul>
        </section>
        <section>
          <h2>2. When refunds do not apply</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>Applications have already been submitted to employers (the service has been consumed).</li>
            <li>Requests made more than 7 days after payment, except duplicates and technical failures.</li>
            <li>Dissatisfaction with hiring outcomes — employers make their own decisions.</li>
            <li>Accounts suspended for fraud or abuse of the platform.</li>
          </ul>
        </section>
        <section>
          <h2>3. How to request</h2>
          <p className="mt-2">Send your <strong>payment reference</strong> (starts with KZL-), the paying phone number and the reason via the <a className="link" href="/contact">contact page</a>. We respond within 1 business day. Approved refunds are returned to the original mobile money number within 3–7 business days, and <span className="text-navy/50">yearly access</span> is paused when a refund completes.</p>
        </section>
        <section>
          <h2>4. Failed & pending payments</h2>
          <p className="mt-2">A failed or pending payment never activates access and never needs a refund — you were not charged. If your mobile money statement shows a debit for a failed transaction, contact us with the reference and we will reconcile it with the gateway.</p>
        </section>
        <div className="flex items-start gap-3 rounded-xl bg-navy/5 p-4">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-xs">KaziLink staff will never ask for your mobile money PIN. Refunds never require you to send money first.</p>
        </div>
      </div>
    </div>
  );
}