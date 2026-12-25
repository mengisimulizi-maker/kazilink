"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell, BellRing, Briefcase, CheckCheck, ChevronDown, CreditCard, ExternalLink,
  FileText, LayoutDashboard, LogOut, Megaphone, ShieldCheck, type LucideIcon,
} from "lucide-react";
import { Logo, useToast } from "@/components/ui";
import { api, timeAgo } from "@/lib/client";

export type TabDef = { id: string; label: string; icon: LucideIcon };
export type NotificationItem = {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
};

const TYPE_ICONS: Record<string, LucideIcon> = {
  job_alert: Briefcase,
  application: FileText,
  payment: CreditCard,
  announcement: Megaphone,
  system: ShieldCheck,
};

export function DashboardShell({
  user,
  roleLabel,
  tabs,
  active,
  onTab,
  children,
}: {
  user: { fullName: string; email: string };
  roleLabel: string;
  tabs: TabDef[];
  active: string;
  onTab: (id: string) => void;
  children: ReactNode;
}) {
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  const initials = user.fullName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

  const loadNotifs = useCallback(async () => {
    try {
      const r = await api<{ notifications: NotificationItem[]; unread: number }>("/api/notifications");
      setNotifs(r.notifications);
      setUnread(r.unread);
    } catch {
      /* session may have expired; page guards handle it */
    }
  }, []);

  useEffect(() => {
    loadNotifs();
    const t = setInterval(loadNotifs, 60_000);
    return () => clearInterval(t);
  }, [loadNotifs]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setBellOpen(false);
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function markAll() {
    try {
      await api("/api/notifications", { body: { all: true } });
      setNotifs((n) => n.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
      setUnread(0);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed");
    }
  }

  async function openNotif(n: NotificationItem) {
    if (!n.readAt) {
      api("/api/notifications", { body: { ids: [n.id] } }).catch(() => {});
      setNotifs((list) => list.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnread((u) => Math.max(0, u - 1));
    }
    setBellOpen(false);
    if (n.link) window.location.href = n.link;
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      window.location.href = "/";
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Logout failed");
    }
  }

  const activeLabel = tabs.find((t) => t.id === active)?.label ?? "";

  return (
    <div className="min-h-screen bg-navy-05">
      {/* ------------------------------ Sidebar ------------------------------ */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col bg-navy text-white lg:flex">
        <div className="hero-grid relative border-b border-white/8 px-6 py-6">
          <Link href="/" aria-label="KaziLink home"><Logo light /></Link>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
            <ShieldCheck className="h-3 w-3" /> {roleLabel}
          </span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Dashboard">
          <p className="px-3.5 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">Navigation</p>
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              aria-current={active === t.id ? "page" : undefined}
              className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                active === t.id
                  ? "bg-white/12 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.08)]"
                  : "text-white/60 hover:bg-white/6 hover:text-white"
              }`}
            >
              <span
                className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-white transition-all duration-200 ${
                  active === t.id ? "opacity-100" : "opacity-0"
                }`}
              />
              <t.icon className="h-4 w-4 shrink-0" /> {t.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/8 p-4">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/6 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-navy">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{user.fullName}</div>
              <div className="truncate text-[11px] text-white/50">{user.email}</div>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Link href="/" className="btn-sm btn flex-1 border border-white/20 text-white/80 hover:bg-white/10 hover:text-white">
              <ExternalLink className="h-3.5 w-3.5" /> Website
            </Link>
            <button onClick={logout} className="btn-sm btn flex-1 border border-white/20 text-white/80 hover:bg-white/10 hover:text-white">
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* ------------------------------- Main -------------------------------- */}
      <div className="lg:pl-[264px]">
        <header className="glass-nav sticky top-0 z-30 border-b border-navy/10">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="lg:hidden"><Logo /></Link>
              <div className="hidden lg:block">
                <h1 className="text-lg font-extrabold leading-tight">{activeLabel}</h1>
                <p className="text-[11px] font-medium text-navy/45">{roleLabel} workspace</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {/* Notifications */}
              <div className="relative" ref={bellRef}>
                <button
                  onClick={() => { setBellOpen(!bellOpen); setMenuOpen(false); }}
                  className="btn-ghost btn-sm relative"
                  aria-label={`Notifications (${unread} unread)`}
                  aria-expanded={bellOpen}
                >
                  {unread > 0 ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-navy px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="fade-in absolute right-0 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-navy/10 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-navy/10 px-4 py-3">
                      <span className="text-sm font-bold">Notifications</span>
                      <button onClick={markAll} className="flex items-center gap-1 text-xs font-semibold text-navy/60 hover:text-navy">
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifs.length === 0 && (
                        <p className="px-4 py-8 text-center text-sm text-navy/50">No notifications yet.</p>
                      )}
                      {notifs.map((n) => {
                        const Icon = TYPE_ICONS[n.type] ?? Bell;
                        return (
                          <button
                            key={n.id}
                            onClick={() => openNotif(n)}
                            className={`flex w-full items-start gap-3 border-b border-navy/5 px-4 py-3 text-left transition-colors hover:bg-navy-05 ${!n.readAt ? "bg-navy/5" : ""}`}
                          >
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy/8">
                              <Icon className="h-4 w-4 text-navy" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{n.title}</span>
                              <span className="mt-0.5 line-clamp-2 block text-xs text-navy/60">{n.body}</span>
                              <span className="mt-1 block text-[11px] text-navy/40">{timeAgo(n.createdAt)}</span>
                            </span>
                            {!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-navy" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Account menu */}
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => { setMenuOpen(!menuOpen); setBellOpen(false); }}
                  className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-navy/5"
                  aria-label="Account menu"
                  aria-expanded={menuOpen}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                    {initials}
                  </span>
                  <span className="hidden text-left md:block">
                    <span className="block text-sm font-bold leading-tight">{user.fullName.split(" ")[0]}</span>
                    <span className="block text-[11px] text-navy/45">{roleLabel}</span>
                  </span>
                  <ChevronDown className={`h-3.5 w-3.5 text-navy/40 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                </button>
                {menuOpen && (
                  <div className="fade-in absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-navy/10 bg-white p-1.5 shadow-xl">
                    <div className="border-b border-navy/5 px-3 py-2.5">
                      <div className="truncate text-sm font-bold">{user.fullName}</div>
                      <div className="truncate text-xs text-navy/50">{user.email}</div>
                    </div>
                    <button
                      onClick={() => { setMenuOpen(false); onTab(tabs[0]?.id ?? active); }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-navy/75 hover:bg-navy/5 hover:text-navy"
                    >
                      <LayoutDashboard className="h-4 w-4" /> Dashboard home
                    </button>
                    <Link href="/" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-navy/75 hover:bg-navy/5 hover:text-navy">
                      <ExternalLink className="h-4 w-4" /> View website
                    </Link>
                    <button
                      onClick={logout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-navy/75 hover:bg-navy/5 hover:text-navy"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* Mobile tabs */}
          <div className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={active === t.id}
                onClick={() => onTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  active === t.id ? "bg-navy text-white" : "text-navy/60 hover:bg-navy/5"
                }`}
              >
                <t.icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            ))}
          </div>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}