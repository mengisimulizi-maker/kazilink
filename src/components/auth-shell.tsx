import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "./ui";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="container-x flex justify-center py-10">
      <div className="card grid w-full max-w-4xl overflow-hidden lg:grid-cols-[1fr_1.15fr]">
        <div className="hero-grid relative hidden flex-col justify-between overflow-hidden bg-navy p-8 text-white lg:flex">
          <div className="hero-glow pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full" />
          <div className="hero-beam pointer-events-none absolute -top-1/4 left-[20%] h-[150%] w-[220px] rotate-[18deg]" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 h-56 w-56 rounded-full border border-white/8" />
          <Logo light />
          <div>
            <h2 className="text-2xl font-bold leading-snug">
              Verified jobs.
              <br />
              <span className="text-white/50">Yearly access.</span>
            </h2>
            <ul className="mt-6 space-y-2.5 text-sm text-white/90">
              {[
                "Every employer verified by our team",
                "Every listing moderated before publication",
                "Yearly access via mobile money",
                "Job alerts delivered your way",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {t}
                </li>
              ))}
            </ul>
            <div className="mt-6 grid grid-cols-2 divide-x divide-white/10 rounded-2xl border border-white/12 bg-white/5">
              {[
                { v: "12", l: "months" },
                { v: "1", l: "payment" },
              ].map((x) => (
                <div key={x.l} className="px-4 py-3 text-center">
                  <div className="font-display text-2xl font-extrabold">{x.v}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50">{x.l}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-white/70">M-Pesa · Airtel Money · Mixx by Yas · HaloPesa</p>
        </div>
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 mb-5 text-sm text-navy/85">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}