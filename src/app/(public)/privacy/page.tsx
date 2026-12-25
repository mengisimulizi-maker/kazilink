import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Privacy policy", description: "How KaziLink collects, uses and protects your personal data." };

function Legal({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="container-x max-w-3xl py-10">
      <p className="section-eyebrow">Legal</p>
      <h1 className="section-title">{title}</h1>
      <p className="mt-2 text-xs text-navy/50">Last updated: {updated}</p>
      <div className="card mt-6 space-y-5 p-6 text-sm leading-relaxed text-navy/85 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-navy">
        {children}
      </div>
    </div>
  );
}

export default function PrivacyPage() {
  return (
    <Legal title="Privacy policy" updated="1 February 2026">
      <section>
        <h2>1. Data we collect</h2>
        <p className="mt-2">We collect the information you provide at registration (name, email, phone, location), profile content (education, experience, skills, CV and cover letters), payment metadata (transaction reference, amount, method, phone number used for payment — never your mobile money PIN), and technical logs (login attempts, IP address, audit events) for security.</p>
      </section>
      <section>
        <h2>2. How we use your data</h2>
        <p className="mt-2">Your data is used to operate the service: matching you with job alerts, delivering applications to employers you apply to, verifying payments, preventing fraud, and sending service emails you have opted into. We never sell personal data to third parties.</p>
      </section>
      <section>
        <h2>3. Who can see your documents</h2>
        <p className="mt-2">Your CV and cover letters are private by default. They become visible only to the specific employer whose job you apply to, and to platform administrators for moderation and support. Files are served through authenticated, permission-checked endpoints.</p>
      </section>
      <section>
        <h2>4. Payments</h2>
        <p className="mt-2">Payments are processed by licensed payment gateways (e.g. AzamPay for mobile money). We store transaction references and statuses to activate your access and provide receipts. Your mobile money PIN is entered only on your handset and never reaches our servers.</p>
      </section>
      <section>
        <h2>5. Security</h2>
        <p className="mt-2">Passwords are hashed with scrypt; sessions use HTTP-only, same-site cookies; mutations require CSRF tokens; login attempts are rate-limited and lock out brute-force attempts; administrative actions are written to an immutable audit log.</p>
      </section>
      <section>
        <h2>6. Retention & your rights</h2>
        <p className="mt-2">You may request a copy or deletion of your personal data by contacting support. Deletion removes your profile, documents and applications; payment records may be retained where required by law for accounting purposes.</p>
      </section>
      <section>
        <h2>7. Contact</h2>
        <p className="mt-2">For privacy questions or requests, contact us via the <a className="link" href="/contact">contact page</a>.</p>
      </section>
    </Legal>
  );
}