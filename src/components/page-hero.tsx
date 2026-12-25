import type { ReactNode } from "react";

/**
 * Shared navy page hero — same atmosphere system as the homepage,
 * scaled for interior pages. Strict two-color rule.
 */
export function PageHero({
  eyebrow,
  title,
  subtitle,
  children,
  compact,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <section className="hero-grid relative overflow-hidden bg-navy text-white">
      <div className="hero-glow pointer-events-none absolute -top-24 right-[10%] h-72 w-72 rounded-full" />
      <div className="hero-beam pointer-events-none absolute -top-1/4 left-[22%] h-[150%] w-[260px] rotate-[18deg]" />
      <div className="pointer-events-none absolute -right-24 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full border border-white/6" />
      <div className="hero-fade-b pointer-events-none absolute inset-x-0 bottom-0 h-20" />
      <div className={`container-x relative ${compact ? "py-10 sm:py-12" : "py-14 sm:py-16"}`}>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/50">{eyebrow}</p>
        <h1 className="mt-2 text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/65 sm:text-[15px]">{subtitle}</p>
        )}
        {children && <div className="mt-5">{children}</div>}
      </div>
    </section>
  );
}