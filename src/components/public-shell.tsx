"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, LogOut, Menu, Megaphone, X } from "lucide-react";
import { Logo, useToast } from "./ui";
import { api } from "@/lib/client";
import { dashboardPath } from "@/lib/roles";

export type NavUser = {
  id: number;
  fullName: string;
  role: "seeker" | "employer" | "admin";
  membershipActive: boolean;
} | null;

const LINKS = [
  { href: "/jobs", label: "Find jobs" },
  { href: "/register?type=employer", label: "For employers", match: "/register" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export function PublicNav({ user, announcement }: { user: NavUser; announcement?: string }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const toast = useToast();
  const [loggingOut, setLoggingOut] = useState(false);

  // Subtle depth cue once the page scrolls — same design, modern feel.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function logout() {
    setLoggingOut(true);
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      window.location.href = "/";
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Logout failed");
      setLoggingOut(false);
    }
  }

  return (
    <>
      {announcement ? (
        <div className="bg-navy-deep px-4 py-2 text-center text-xs font-medium text-white/90">
          <Megaphone className="mr-1.5 inline h-3.5 w-3.5" />
          {announcement}
        </div>
      ) : null}
      <header
        className={`glass-nav sticky top-0 z-50 border-b border-navy/10 transition-shadow duration-300 ${
          scrolled ? "shadow-[0_6px_24px_rgba(20,43,79,.08)]" : ""
        }`}
      >
        <div className="container-x flex h-[68px] items-center justify-between gap-4">
          <Link href="/" aria-label="KaziLink home" className="transition-transform hover:scale-[1.02]">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {LINKS.map((l) => {
              const active = pathname === (l.match ?? l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-lg px-3 py-2 text-[13.5px] font-semibold transition-colors ${
                    active ? "text-navy" : "text-navy/85 hover:text-navy"
                  }`}
                >
                  {l.label}
                  <span
                    className={`absolute inset-x-3 -bottom-[3px] h-[2.5px] rounded-full bg-navy transition-all duration-200 ${
                      active ? "opacity-100 scale-x-100" : "opacity-0 scale-x-50"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>
          <div className="hidden items-center gap-2.5 lg:flex">
            {user ? (
              <>
                <span className="hidden items-center gap-2 xl:flex">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white">
                    {user.fullName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
                  </span>
                  <span className="max-w-28 truncate text-sm font-semibold">{user.fullName.split(" ")[0]}</span>
                </span>
                <Link href={dashboardPath(user.role)} className="btn-primary btn-md">
                  <LayoutDashboard className="h-4 w-4" /> Dashboard
                </Link>
                <button onClick={logout} disabled={loggingOut} className="btn-ghost btn-md" aria-label="Sign out">
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-ghost btn-md">Sign in</Link>
                <Link href="/register" className="btn-primary btn-md">Sign up free</Link>
              </>
            )}
          </div>
          <button
            className="btn-ghost btn-sm lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="fade-in border-t border-navy/10 bg-white shadow-xl lg:hidden">
            <div className="container-x flex flex-col gap-0.5 py-4">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={pathname === (l.match ?? l.href) ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors ${
                    pathname === (l.match ?? l.href) ? "bg-navy/5 text-navy" : "text-navy/85 hover:bg-navy/5"
                  }`}
                >
                  {l.label}
                </Link>
              ))}
              <div className="mt-3 flex gap-2 border-t border-navy/10 pt-4">
                {user ? (
                  <>
                    <Link href={dashboardPath(user.role)} className="btn-primary btn-md flex-1" onClick={() => setOpen(false)}>
                      <LayoutDashboard className="h-4 w-4" /> My dashboard
                    </Link>
                    <button onClick={logout} className="btn-outline btn-md" disabled={loggingOut}>
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link href="/login" className="btn-outline btn-md flex-1" onClick={() => setOpen(false)}>Sign in</Link>
                    <Link href="/register" className="btn-primary btn-md flex-1" onClick={() => setOpen(false)}>Sign up free</Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}

export function PublicFooter({
  siteName,
  supportEmail,
  tagline,
}: {
  siteName: string;
  supportEmail: string;
  tagline?: string;
}) {
  const cols: { title: string; links: { href: string; label: string }[] }[] = [
    {
      title: "Job seekers",
      links: [
        { href: "/jobs", label: "Browse jobs" },
        { href: "/pricing", label: "Pricing" },
        { href: "/register", label: "Create free account" },
        { href: "/dashboard", label: "My dashboard" },
      ],
    },
    {
      title: "Employers",
      links: [
        { href: "/register?type=employer", label: "Register company" },
        { href: "/employer", label: "Employer dashboard" },
        { href: "/about", label: "Why KaziLink" },
      ],
    },
    {
      title: "Company",
      links: [
        { href: "/about", label: "About us" },
        { href: "/contact", label: "Contact us" },
        { href: "/faq", label: "Help & FAQ" },
      ],
    },
    {
      title: "Legal",
      links: [
        { href: "/privacy", label: "Privacy policy" },
        { href: "/terms", label: "Terms & conditions" },
        { href: "/refunds", label: "Refund policy" },
      ],
    },
  ];
  return (
    <footer className="mt-16 bg-navy text-white">
      <div className="h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      <div className="container-x grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/85">
            {(() => {
              const t = tagline ?? "Verified employment opportunities in Tanzania. Yearly access.";
              const parts = t.split(/(Yearly access\.?)/i);
              return parts.map((p, i) =>
                /^Yearly access/i.test(p) ? <span key={i} className="text-white/50">{p}</span> : p
              );
            })()}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa"].map((m) => (
              <span key={m} className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85">
                {m}
              </span>
            ))}
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90">{c.title}</h4>
            <ul className="mt-4 space-y-3">
              {c.links.map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href} className="text-sm text-white/90 transition-colors hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-5 text-xs text-white/90 sm:flex-row">
          <span>© {new Date().getFullYear()} {siteName}. All rights reserved.</span>
          <span>
            Support: <a className="font-medium text-white/90 hover:text-white" href={`mailto:${supportEmail}`}>{supportEmail}</a>
          </span>
        </div>
      </div>
    </footer>
  );
}