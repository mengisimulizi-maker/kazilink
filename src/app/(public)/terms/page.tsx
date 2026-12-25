import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms & conditions", description: "The rules for using KaziLink as a job seeker, employer or visitor." };

export default function TermsPage() {
  return (
    <div className="container-x max-w-3xl py-10">
      <p className="section-eyebrow">Legal</p>
      <h1 className="section-title">Terms & conditions</h1>
      <p className="mt-2 text-xs text-navy/50">Last updated: 1 February 2026</p>
      <div className="card mt-6 space-y-5 p-6 text-sm leading-relaxed text-navy/85 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-navy">
        <section>
          <h2>1. The service</h2>
          <p className="mt-2">KaziLink connects job seekers with verified employers. Job seeker registration is free. <span className="text-navy/50">Yearly access</span> unlocks the full jobs platform for twelve months from activation.</p>
        </section>
        <section>
          <h2>2. Accounts</h2>
          <p className="mt-2">You must provide accurate information and keep your credentials secure. Accounts are personal and may not be shared or resold. We may suspend accounts that abuse the platform, attempt fraud, scrape data, or harass other users.</p>
        </section>
        <section>
          <h2>3. Employers</h2>
          <p className="mt-2">Employers must pass identity and company verification before posting jobs. All listings are moderated before publication. Employers may only access applications submitted to their own vacancies. Fraudulent, discriminatory or misleading vacancies are removed and may lead to permanent suspension.</p>
        </section>
        <section>
          <h2>4. Payments & access</h2>
          <p className="mt-2">Access activates only after the payment gateway verifies your transaction server-side. Pending or failed payments never activate access. Each transaction has a unique reference; duplicate callbacks are ignored safely. See the refund policy for refund conditions.</p>
        </section>
        <section>
          <h2>5. Job content</h2>
          <p className="mt-2">While every employer and listing is reviewed, KaziLink is a marketplace and not the hiring party. Always exercise normal diligence before accepting an offer. Never pay an employer to obtain a job — report any such request to support immediately.</p>
        </section>
        <section>
          <h2>6. Applications</h2>
          <p className="mt-2">By applying to a job you consent to sharing your CV, cover letter and profile with that employer. Duplicate applications to the same vacancy are not permitted. Employers control their own hiring decisions and timelines.</p>
        </section>
        <section>
          <h2>7. Liability</h2>
          <p className="mt-2">The service is provided "as is". To the maximum extent permitted by law, KaziLink is not liable for hiring outcomes, indirect losses, or the conduct of users. Nothing in these terms limits rights you have under applicable consumer law.</p>
        </section>
        <section>
          <h2>8. Changes</h2>
          <p className="mt-2">We may update these terms; material changes will be announced on the platform. Continued use after changes constitutes acceptance. <span className="text-navy/50">Yearly access</span> for existing members will be honoured through their active period.</p>
        </section>
      </div>
    </div>
  );
}