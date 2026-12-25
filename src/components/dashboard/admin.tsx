"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity, BadgeCheck, Banknote, BellRing, Briefcase, Building2, CheckCircle2,
  CreditCard, Download, FileText, Hourglass, LayoutDashboard, Mail, Megaphone,
  Pencil, PlayCircle, Search, Settings, ShieldCheck, Sparkles, Trash2, Users, XCircle,
} from "lucide-react";
import {
  Alert, Badge, Button, ConfirmModal, EmptyState, Field, Input, LoadingBlock,
  Modal, Pagination, Select, Spinner, StatCard, Textarea, useToast,
} from "@/components/ui";
import { DashboardShell, type TabDef } from "./shell";
import {
  api, money, fmtDate, timeAgo, APPLICATION_STATUS_LABELS, JOB_STATUS_LABELS,
  EMPLOYER_STATUS_LABELS,
} from "@/lib/client";
import { PAYMENT_STATUS_LABELS, METHOD_LABELS } from "@/lib/status-labels";
import { TodayDate } from "@/components/motion";
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, EDUCATION_LEVELS } from "@/lib/job-constants";

/* ----------------------------------- Types ---------------------------------- */

type AdminOverview = {
  stats: {
    totalUsers: number; seekers: number; paidUsers: number; unpaidUsers: number;
    employers: number; pendingEmployers: number; publishedJobs: number; pendingJobs: number;
    applications: number; revenue: number;
  };
  applicationsByStatus: Record<string, number>;
  recentAudit: { id: number; action: string; targetType: string; targetId: string; actorName: string | null; createdAt: string }[];
  recentPayments: { id: number; reference: string; amount: number; status: string; method: string; provider: string; email: string; name: string; createdAt: string }[];
};

type AdminUser = {
  id: number; fullName: string; email: string; phone: string; role: string; location: string;
  isActive: boolean; emailVerified: boolean; createdAt: string;
  membership: { status: string; source: string; activatedAt: string } | null;
  employer: { id: number; companyName: string; status: string } | null;
};

type AdminEmployer = {
  id: number; companyName: string; industry: string; description: string; website: string;
  location: string; phone: string; status: string; reviewNote: string; createdAt: string; jobCount: number;
  owner: { id: number; fullName: string; email: string; emailVerified: boolean };
};

type AdminJob = {
  id: number; title: string; slug: string; categoryId: number; location: string;
  employmentType: string; experienceLevel: string; educationLevel: string;
  salaryMin: number | null; salaryMax: number | null; skills: string; description: string;
  responsibilities: string; applicationInstructions: string; deadline: string | null;
  status: string; isFeatured: boolean; views: number; reviewNote: string; createdAt: string;
  companyName: string; categoryName: string;
};

type AdminPayment = {
  id: number; reference: string; providerRef: string | null; amount: number; currency: string;
  method: string; provider: string; phone: string; status: string; failureReason: string;
  createdAt: string; verifiedAt: string | null; user: { id: number; fullName: string; email: string };
};

type ContentData = {
  categories: { id: number; name: string; slug: string; description: string; icon: string; sortOrder: number; isActive: boolean; jobCount: number }[];
  faqs: { id: number; question: string; answer: string; sortOrder: number; isActive: boolean }[];
  testimonials: { id: number; name: string; role: string; company: string; quote: string; sortOrder: number; isActive: boolean }[];
  announcements: { id: number; title: string; body: string; audience: string; isActive: boolean; createdAt: string }[];
};

type SettingsData = {
  settings: Record<string, string>;
  environment: { smtpConfigured: boolean; azampayConfigured: boolean; cronSecretSet: boolean; webhookSecretSet: boolean; appUrl: string };
};

const TABS: TabDef[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "employers", label: "Employers", icon: Building2 },
  { id: "jobs", label: "Jobs", icon: Briefcase },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "content", label: "Content", icon: FileText },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "system", label: "Audit & system", icon: Activity },
];

function tone(s: string): "solid" | "soft" | "outline" {
  if (["approved", "published", "success", "accepted", "shortlisted"].includes(s)) return "solid";
  if (["rejected", "suspended", "failed", "closed", "cancelled", "refunded"].includes(s)) return "outline";
  return "soft";
}

export function AdminDashboard({ user, initialTab }: { user: { fullName: string; email: string }; initialTab: string }) {
  const [tab, setTabState] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : "overview");
  const setTab = useCallback((id: string) => {
    setTabState(id);
    window.history.replaceState(null, "", `/admin?tab=${id}`);
  }, []);
  return (
    <DashboardShell user={user} roleLabel="Administrator" tabs={TABS} active={tab} onTab={setTab}>
      {tab === "overview" && <OverviewTab goTab={setTab} />}
      {tab === "users" && <UsersTab />}
      {tab === "employers" && <EmployersTab />}
      {tab === "jobs" && <JobsTab />}
      {tab === "payments" && <PaymentsTab />}
      {tab === "content" && <ContentTab />}
      {tab === "settings" && <SettingsTab />}
      {tab === "system" && <SystemTab />}
    </DashboardShell>
  );
}

/* ---------------------------------- Overview --------------------------------- */

function OverviewTab({ goTab }: { goTab: (t: string) => void }) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<AdminOverview>("/api/admin?view=overview").then(setData).catch((e) => setError(e.message));
  }, []);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={4} />;
  const s = data.stats;
  return (
    <div className="space-y-6">
      <div className="hero-grid relative overflow-hidden rounded-3xl bg-navy p-6 text-white sm:p-8">
        <div className="hero-glow pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full" />
        <div className="hero-beam pointer-events-none absolute -top-1/4 left-[30%] h-[150%] w-[240px] rotate-[18deg]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <TodayDate className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/45" />
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">Command center</h2>
            <p className="mt-2 text-sm text-white/55">Everything happening across KaziLink right now.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {s.pendingEmployers > 0 && (
              <button onClick={() => goTab("employers")} className="btn-md btn border border-white/30 text-white hover:bg-white/10">
                <Hourglass className="h-4 w-4" /> {s.pendingEmployers} employer{s.pendingEmployers > 1 ? "s" : ""} to review
              </button>
            )}
            {s.pendingJobs > 0 && (
              <Button variant="white" onClick={() => goTab("jobs")}>
                <Briefcase className="h-4 w-4" /> {s.pendingJobs} job{s.pendingJobs > 1 ? "s" : ""} to approve
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered users" value={s.totalUsers} icon={Users} hint={`${s.seekers} seekers · ${s.employers} employers`} />
        <StatCard label="Paid lifetime members" value={s.paidUsers} icon={BadgeCheck} hint={`${s.unpaidUsers} unpaid seekers`} />
        <StatCard label="Published jobs" value={s.publishedJobs} icon={Briefcase} hint={`${s.pendingJobs} awaiting review`} />
        <StatCard label="Total revenue" value={money(s.revenue)} icon={Banknote} hint={`${s.applications} applications processed`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="font-bold">Applications by stage</h3>
          <div className="mt-4 space-y-3">
            {Object.entries(APPLICATION_STATUS_LABELS).map(([k, label]) => {
              const n = data.applicationsByStatus[k] ?? 0;
              const max = Math.max(1, s.applications);
              return (
                <div key={k}>
                  <div className="flex justify-between text-xs font-semibold"><span>{label}</span><span>{n}</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-navy/10">
                    <div className="h-full rounded-full bg-navy" style={{ width: `${(n / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Latest payments</h3>
            <button className="link text-sm" onClick={() => goTab("payments")}>All payments →</button>
          </div>
          <div className="mt-4 divide-y divide-navy/5">
            {data.recentPayments.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.name}</div>
                  <div className="truncate font-mono text-xs text-navy/50">{p.reference}</div>
                </div>
                <span className="font-semibold">{money(p.amount)}</span>
                <Badge tone={tone(p.status)}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
              </div>
            ))}
            {data.recentPayments.length === 0 && <p className="py-6 text-center text-sm text-navy/50">No payments yet.</p>}
          </div>
        </div>
      </div>
      <div className="card p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Recent activity (audit log)</h3>
          <button className="link text-sm" onClick={() => goTab("system")}>Full log →</button>
        </div>
        <div className="mt-3 divide-y divide-navy/5">
          {data.recentAudit.map((a) => (
            <div key={a.id} className="flex items-center gap-3 py-2 text-sm">
              <Activity className="h-3.5 w-3.5 shrink-0 text-navy/40" />
              <span className="font-mono text-xs font-semibold">{a.action}</span>
              <span className="text-navy/50">{a.targetType}{a.targetId ? ` #${a.targetId}` : ""}</span>
              <span className="ml-auto text-xs text-navy/45">{a.actorName ?? "system"} · {timeAgo(a.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------- Users ----------------------------------- */

type UserDetail = {
  user: { id: number; fullName: string; email: string; phone: string; role: string; location: string; isActive: boolean; emailVerified: boolean; createdAt: string };
  profile: { headline: string; summary: string; education: string; experience: string; skills: string; alertFrequency: string } | null;
  membership: { status: string; source: string; activatedAt: string } | null;
  employer: { companyName: string; industry: string; status: string } | null;
  payments: { reference: string; amount: number; currency: string; method: string; provider: string; status: string; createdAt: string; verifiedAt: string | null }[];
  applicationsByStatus: Record<string, number>;
};

function UsersTab() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ users: AdminUser[]; pages: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<{ user: AdminUser; action: string; label: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const toast = useToast();

  async function openDetail(id: number) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const r = await api<UserDetail>(`/api/admin/users?id=${id}`);
      setDetail(r);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Could not load user profile");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set("q", query);
    if (role) params.set("role", role);
    api<{ users: AdminUser[]; pages: number; total: number }>(`/api/admin/users?${params}`)
      .then(setData).catch((e) => setError(e.message));
  }, [query, role, page, reload]);

  async function act() {
    if (!confirm) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = { id: confirm.user.id, action: confirm.action };
      if (confirm.action === "set_active") body.active = !confirm.user.isActive;
      await api("/api/admin/users", { body });
      toast.push("success", "User updated.");
      setConfirm(null);
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Action failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">User management</h2>
        <a href="/api/admin?view=export&type=users" className="btn-outline btn-sm"><Download className="h-3.5 w-3.5" /> Export CSV</a>
      </div>
      <form className="card flex flex-wrap gap-3 p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); setPage(1); setQuery(q); }}>
        <div className="relative min-w-52 flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-navy/40" />
          <Input className="pl-9" placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="w-40" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All roles</option>
          <option value="seeker">Job seekers</option>
          <option value="employer">Employers</option>
          <option value="admin">Admins</option>
        </Select>
        <Button type="submit">Search</Button>
      </form>
      {error && <Alert tone="error">{error}</Alert>}
      {!data ? <LoadingBlock rows={3} /> : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[820px]">
            <thead><tr><th>User</th><th>Role</th><th>Access</th><th>Joined</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="font-semibold">{u.fullName}</div>
                    <div className="text-xs text-navy/50">{u.email}{!u.emailVerified && " · unverified"}</div>
                  </td>
                  <td><Badge tone={u.role === "admin" ? "solid" : "soft"}>{u.role}</Badge></td>
                  <td>
                    {u.role === "seeker" ? (
                      u.membership?.status === "active"
                        ? <Badge tone="solid">Lifetime · {u.membership.source === "admin_grant" ? "granted" : "paid"}</Badge>
                        : <Badge tone="outline">Unpaid</Badge>
                    ) : u.employer ? (
                      <Badge tone={tone(u.employer.status)}>{EMPLOYER_STATUS_LABELS[u.employer.status]}</Badge>
                    ) : "—"}
                  </td>
                  <td className="text-xs text-navy/55">{fmtDate(u.createdAt)}</td>
                  <td><Badge tone={u.isActive ? "soft" : "outline"}>{u.isActive ? "Active" : "Deactivated"}</Badge></td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openDetail(u.id)}>View</Button>
                      {u.role === "seeker" && (u.membership?.status === "active" ? (
                        <Button size="sm" variant="ghost" onClick={() => setConfirm({ user: u, action: "revoke_membership", label: "Revoke access", body: `Revoke lifetime access for ${u.fullName}? They will lose access to full listings until reactivated.` })}>Revoke</Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setConfirm({ user: u, action: "grant_membership", label: "Grant access", body: `Grant lifetime access to ${u.fullName} without payment? This is audited.` })}>Grant access</Button>
                      ))}
                      <Button size="sm" variant="ghost" onClick={() => setConfirm({ user: u, action: "set_active", label: u.isActive ? "Deactivate" : "Activate", body: u.isActive ? `Deactivate ${u.fullName}? They will be unable to sign in.` : `Reactivate ${u.fullName}?` })}>
                        {u.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.users.length === 0 && <p className="p-8 text-center text-sm text-navy/50">No users match.</p>}
        </div>
      )}
      {data && <Pagination page={page} pages={data.pages} onPage={setPage} />}
      <ConfirmModal open={!!confirm} onClose={() => setConfirm(null)} onConfirm={act} loading={busy}
        title={confirm?.label ?? ""} body={confirm?.body ?? ""} confirmLabel={confirm?.label} />

      {/* Full user profile + payment records */}
      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title={detail ? detail.user.fullName : "User profile"} wide>
        {detailLoading || !detail ? (
          <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-navy" /></div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-xl border border-navy/10 bg-navy-05 p-4 text-sm sm:grid-cols-2">
              <div><span className="text-navy/50">Email:</span> <strong>{detail.user.email}</strong>{!detail.user.emailVerified && <Badge tone="outline" className="ml-2">unverified</Badge>}</div>
              <div><span className="text-navy/50">Phone:</span> <strong>{detail.user.phone}</strong></div>
              <div><span className="text-navy/50">Role:</span> <Badge tone={detail.user.role === "admin" ? "solid" : "soft"}>{detail.user.role}</Badge></div>
              <div><span className="text-navy/50">Location:</span> <strong>{detail.user.location}</strong></div>
              <div><span className="text-navy/50">Joined:</span> <strong>{fmtDate(detail.user.createdAt)}</strong></div>
              <div><span className="text-navy/50">Account:</span> <Badge tone={detail.user.isActive ? "soft" : "outline"}>{detail.user.isActive ? "Active" : "Deactivated"}</Badge></div>
            </div>

            {detail.membership && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-bold">Membership:</span>
                <Badge tone={detail.membership.status === "active" ? "solid" : "outline"}>{detail.membership.status}</Badge>
                <span className="text-navy/55">via {detail.membership.source === "admin_grant" ? "admin grant" : "payment"} · {fmtDate(detail.membership.activatedAt)}</span>
              </div>
            )}
            {detail.employer && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-bold">Company:</span>
                <span>{detail.employer.companyName} ({detail.employer.industry})</span>
                <Badge tone={tone(detail.employer.status)}>{EMPLOYER_STATUS_LABELS[detail.employer.status]}</Badge>
              </div>
            )}
            {detail.profile && (detail.profile.headline || detail.profile.skills) && (
              <div className="rounded-xl border border-navy/10 p-4 text-sm">
                <div className="font-bold">{detail.profile.headline || "Professional profile"}</div>
                {detail.profile.skills && <div className="mt-1 text-navy/60">Skills: {detail.profile.skills}</div>}
                {detail.profile.summary && <p className="mt-2 line-clamp-3 text-navy/60">{detail.profile.summary}</p>}
              </div>
            )}

            {Object.keys(detail.applicationsByStatus).length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-bold">Applications:</span>
                {Object.entries(detail.applicationsByStatus).map(([k, n]) => (
                  <span key={k} className="chip">{APPLICATION_STATUS_LABELS[k] ?? k}: {n}</span>
                ))}
              </div>
            )}

            <div>
              <h4 className="text-sm font-bold">Payment records</h4>
              {detail.payments.length === 0 ? (
                <p className="mt-2 text-sm text-navy/50">No transactions for this user.</p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-xl border border-navy/10">
                  <table className="table-base">
                    <thead><tr><th>Reference</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
                    <tbody>
                      {detail.payments.map((p) => (
                        <tr key={p.reference}>
                          <td className="font-mono text-xs font-semibold">{p.reference}</td>
                          <td className="font-semibold">{money(p.amount, p.currency)}</td>
                          <td className="text-xs">{METHOD_LABELS[p.method] ?? p.method}</td>
                          <td><Badge tone={tone(p.status)}>{PAYMENT_STATUS_LABELS[p.status] ?? p.status}</Badge></td>
                          <td className="text-xs text-navy/55">{fmtDate(p.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* --------------------------------- Employers --------------------------------- */

function EmployersTab() {
  const [status, setStatus] = useState("pending");
  const [data, setData] = useState<{ employers: AdminEmployer[] } | null>(null);
  const [error, setError] = useState("");
  const [noteFor, setNoteFor] = useState<{ employer: AdminEmployer; action: "reject" | "suspend" } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const toast = useToast();

  useEffect(() => {
    api<{ employers: AdminEmployer[] }>(`/api/admin/employers?status=${status}`)
      .then(setData).catch((e) => setError(e.message));
  }, [status, reload]);

  async function act(id: number, action: string, reviewNote?: string) {
    setBusy(true);
    try {
      await api("/api/admin/employers", { body: { id, action, note: reviewNote ?? "" } });
      toast.push("success", action === "approve" ? "Employer approved — they can now post jobs." : `Employer ${action}ed.`);
      setNoteFor(null); setNote("");
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Action failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Employer verification</h2>
        <Select className="w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">Pending review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
          <option value="">All</option>
        </Select>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {!data ? <LoadingBlock rows={3} /> : data.employers.length === 0 ? (
        <EmptyState icon={Building2} title="No employers in this view" body="New company registrations will appear here for review." />
      ) : (
        <div className="space-y-3">
          {data.employers.map((e) => (
            <div key={e.id} className="card p-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold">{e.companyName}</span>
                    <Badge tone={tone(e.status)}>{EMPLOYER_STATUS_LABELS[e.status]}</Badge>
                    <span className="chip">{e.jobCount} jobs</span>
                  </div>
                  <div className="mt-1 text-xs text-navy/55">
                    {e.industry} · {e.location} · {e.phone}
                    {e.website && <> · <a className="link" href={e.website} target="_blank" rel="noreferrer">{e.website.replace(/^https?:\/\//, "")}</a></>}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-navy/65">{e.description}</p>
                  <p className="mt-2 text-xs text-navy/50">
                    Contact: <strong>{e.owner.fullName}</strong> ({e.owner.email}{e.owner.emailVerified ? ", verified" : ", unverified"}) · registered {fmtDate(e.createdAt)}
                  </p>
                  {e.reviewNote && <p className="mt-2 rounded-lg bg-navy/5 px-3 py-1.5 text-xs">Review note: {e.reviewNote}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {e.status !== "approved" && (
                    <Button size="sm" onClick={() => act(e.id, "approve")} loading={busy}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </Button>
                  )}
                  {e.status !== "rejected" && (
                    <Button size="sm" variant="outline" onClick={() => { setNoteFor({ employer: e, action: "reject" }); setNote(""); }}>
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  )}
                  {e.status === "approved" && (
                    <Button size="sm" variant="ghost" onClick={() => { setNoteFor({ employer: e, action: "suspend" }); setNote(""); }}>
                      Suspend
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!noteFor} onClose={() => setNoteFor(null)} title={`${noteFor?.action === "reject" ? "Reject" : "Suspend"} ${noteFor?.employer.companyName ?? ""}`}>
        <p className="text-sm text-navy/60">
          {noteFor?.action === "suspend" ? "Suspending closes all their live jobs and blocks posting. " : ""}
          The employer will see this note in their dashboard.
        </p>
        <div className="mt-4">
          <Field label="Reason (required)" required>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Explain what needs to change…" />
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setNoteFor(null)}>Cancel</Button>
          <Button loading={busy} disabled={note.trim().length < 3} onClick={() => noteFor && act(noteFor.employer.id, noteFor.action, note)}>
            Confirm {noteFor?.action}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

/* ----------------------------------- Jobs ------------------------------------ */

function JobsTab() {
  const [status, setStatus] = useState("pending");
  const [data, setData] = useState<{ jobs: AdminJob[]; categories: { id: number; name: string }[] } | null>(null);
  const [error, setError] = useState("");
  const [rejectFor, setRejectFor] = useState<AdminJob | null>(null);
  const [note, setNote] = useState("");
  const [editFor, setEditFor] = useState<AdminJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const toast = useToast();

  useEffect(() => {
    api<{ jobs: AdminJob[]; categories: { id: number; name: string }[] }>(`/api/admin/jobs?status=${status}`)
      .then(setData).catch((e) => setError(e.message));
  }, [status, reload]);

  async function act(id: number, action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    try {
      const r = await api<{ alerted?: number }>(`/api/admin/jobs`, { body: { id, action, ...extra } });
      if (action === "approve") toast.push("success", `Job published. ${r.alerted ?? 0} member alert${r.alerted === 1 ? "" : "s"} sent.`);
      else toast.push("success", `Job ${action}${action.endsWith("e") ? "d" : "ed"}.`);
      setRejectFor(null); setEditFor(null); setNote("");
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Action failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Job moderation</h2>
        <Select className="w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">Pending approval</option>
          <option value="published">Published</option>
          <option value="rejected">Rejected</option>
          <option value="closed">Closed</option>
          <option value="draft">Drafts</option>
          <option value="">All</option>
        </Select>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {!data ? <LoadingBlock rows={3} /> : data.jobs.length === 0 ? (
        <EmptyState icon={Briefcase} title="No jobs in this view" body="Employer submissions appear here for approval before publication." />
      ) : (
        <div className="space-y-3">
          {data.jobs.map((j) => (
            <div key={j.id} className="card p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{j.title}</span>
                    <Badge tone={tone(j.status)}>{JOB_STATUS_LABELS[j.status]}</Badge>
                    {j.isFeatured && <Badge tone="outline"><Sparkles className="h-3 w-3" /> Featured</Badge>}
                  </div>
                  <div className="mt-1 text-xs text-navy/55">
                    {j.companyName} · {j.categoryName} · {j.location} · {j.views} views · submitted {fmtDate(j.createdAt)}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-navy/65">{j.description}</p>
                  {j.reviewNote && <p className="mt-2 rounded-lg bg-navy/5 px-3 py-1.5 text-xs">Note: {j.reviewNote}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {(j.status === "pending" || j.status === "rejected" || j.status === "closed") && (
                    <Button size="sm" onClick={() => act(j.id, "approve")} loading={busy}><CheckCircle2 className="h-3.5 w-3.5" /> Approve & publish</Button>
                  )}
                  {j.status === "pending" && (
                    <Button size="sm" variant="outline" onClick={() => { setRejectFor(j); setNote(""); }}><XCircle className="h-3.5 w-3.5" /> Reject</Button>
                  )}
                  {j.status === "published" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => act(j.id, "feature", { featured: !j.isFeatured })} loading={busy}>
                        <Sparkles className="h-3.5 w-3.5" /> {j.isFeatured ? "Unfeature" : "Feature"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => act(j.id, "close")} loading={busy}>Close</Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setEditFor(j)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  {j.status === "published" && <Link href={`/jobs/${j.slug}`} className="btn-ghost btn-sm">View</Link>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!rejectFor} onClose={() => setRejectFor(null)} title={`Reject: ${rejectFor?.title ?? ""}`}>
        <Field label="Reason for the employer (required)" required>
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Salary range missing, description too vague…" />
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRejectFor(null)}>Cancel</Button>
          <Button loading={busy} disabled={note.trim().length < 3} onClick={() => rejectFor && act(rejectFor.id, "reject", { note })}>Reject job</Button>
        </div>
      </Modal>

      {editFor && data && (
        <JobEditModal job={editFor} categories={data.categories} busy={busy}
          onClose={() => setEditFor(null)}
          onSave={(fields) => act(editFor.id, "edit", { fields })} />
      )}
    </div>
  );
}

function JobEditModal({ job, categories, busy, onClose, onSave }: {
  job: AdminJob; categories: { id: number; name: string }[]; busy: boolean;
  onClose: () => void; onSave: (fields: Record<string, unknown>) => void;
}) {
  const [f, setF] = useState({
    title: job.title, categoryId: job.categoryId, location: job.location,
    employmentType: job.employmentType, experienceLevel: job.experienceLevel, educationLevel: job.educationLevel,
    salaryMin: job.salaryMin?.toString() ?? "", salaryMax: job.salaryMax?.toString() ?? "",
    skills: job.skills, description: job.description, responsibilities: job.responsibilities,
    applicationInstructions: job.applicationInstructions, deadline: job.deadline ? job.deadline.slice(0, 10) : "",
  });
  const set = (k: string, v: string | number) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal open onClose={onClose} title={`Edit: ${job.title}`} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" required><Input value={f.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Category" required>
          <Select value={f.categoryId} onChange={(e) => set("categoryId", parseInt(e.target.value, 10))}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Location" required><Input value={f.location} onChange={(e) => set("location", e.target.value)} /></Field>
        <Field label="Employment type">
          <Select value={f.employmentType} onChange={(e) => set("employmentType", e.target.value)}>
            {EMPLOYMENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
        </Field>
        <Field label="Experience">
          <Select value={f.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)}>
            {EXPERIENCE_LEVELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
        </Field>
        <Field label="Education">
          <Select value={f.educationLevel} onChange={(e) => set("educationLevel", e.target.value)}>
            {EDUCATION_LEVELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
        </Field>
        <Field label="Salary min"><Input type="number" value={f.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} /></Field>
        <Field label="Salary max"><Input type="number" value={f.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} /></Field>
        <Field label="Deadline"><Input type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} /></Field>
        <Field label="Skills"><Input value={f.skills} onChange={(e) => set("skills", e.target.value)} /></Field>
      </div>
      <div className="mt-4 space-y-4">
        <Field label="Description" required><Textarea rows={5} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Responsibilities"><Textarea rows={3} value={f.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} /></Field>
        <Field label="Application instructions"><Textarea rows={2} value={f.applicationInstructions} onChange={(e) => set("applicationInstructions", e.target.value)} /></Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={busy} onClick={() => onSave({
          ...f,
          salaryMin: f.salaryMin === "" ? null : Number(f.salaryMin),
          salaryMax: f.salaryMax === "" ? null : Number(f.salaryMax),
          deadline: f.deadline || null,
        })}>
          Save changes
        </Button>
      </div>
    </Modal>
  );
}

/* ---------------------------------- Payments --------------------------------- */

function PaymentsTab() {
  const [status, setStatus] = useState("");
  const [data, setData] = useState<{ payments: AdminPayment[]; revenue: number; fee: number; provider: string } | null>(null);
  const [error, setError] = useState("");
  const [refundFor, setRefundFor] = useState<AdminPayment | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const toast = useToast();

  useEffect(() => {
    api<{ payments: AdminPayment[]; revenue: number; fee: number; provider: string }>(`/api/admin/payments?status=${status}`)
      .then(setData).catch((e) => setError(e.message));
  }, [status, reload]);

  async function verify(p: AdminPayment) {
    setBusyId(p.id);
    try {
      const r = await api<{ status: string; already?: boolean }>("/api/admin/payments", { body: { id: p.id, action: "verify" } });
      toast.push("success", r.already ? "Already verified." : "Payment verified — membership activated.");
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Verification failed");
    } finally { setBusyId(null); }
  }

  async function refund() {
    if (!refundFor) return;
    setBusyId(refundFor.id);
    try {
      await api("/api/admin/payments", { body: { id: refundFor.id, action: "refund" } });
      toast.push("success", "Marked refunded. Membership revoked.");
      setRefundFor(null);
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Refund failed");
    } finally { setBusyId(null); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Payments & revenue</h2>
        <div className="flex gap-2">
          <Select className="w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <a href="/api/admin?view=export&type=payments" className="btn-outline btn-sm"><Download className="h-3.5 w-3.5" /> Export CSV</a>
        </div>
      </div>
      {data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Verified revenue" value={money(data.revenue)} icon={Banknote} />
          <StatCard label="Access amount" value={money(data.fee)} icon={CreditCard} hint="Configure in Settings" />
          <StatCard label="Effective provider" value={data.provider === "azampay" ? "AzamPay (live)" : "Sandbox (test)"} icon={ShieldCheck} />
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {!data ? <LoadingBlock rows={3} /> : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[900px]">
            <thead><tr><th>Reference</th><th>User</th><th>Method</th><th>Amount</th><th>Status</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="font-mono text-xs font-bold">{p.reference}</div>
                    {p.providerRef && <div className="font-mono text-[10px] text-navy/45">{p.providerRef}</div>}
                  </td>
                  <td>
                    <div className="text-sm font-semibold">{p.user.fullName}</div>
                    <div className="text-xs text-navy/50">{p.user.email}</div>
                  </td>
                  <td className="text-sm">{METHOD_LABELS[p.method] ?? p.method}<div className="text-[10px] uppercase text-navy/45">{p.provider}</div></td>
                  <td className="font-semibold">{money(p.amount, p.currency)}</td>
                  <td>
                    <Badge tone={tone(p.status)}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
                    {p.failureReason && <div className="mt-1 max-w-40 text-[10px] text-navy/50">{p.failureReason}</div>}
                  </td>
                  <td className="text-xs text-navy/55">{fmtDate(p.createdAt)}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      {(p.status === "pending" || p.status === "failed") && (
                        <Button size="sm" variant="outline" loading={busyId === p.id} onClick={() => verify(p)}>Verify</Button>
                      )}
                      {p.status === "success" && (
                        <Button size="sm" variant="ghost" onClick={() => setRefundFor(p)}>Refund</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.payments.length === 0 && <p className="p-8 text-center text-sm text-navy/50">No transactions in this view.</p>}
        </div>
      )}
      <ConfirmModal open={!!refundFor} onClose={() => setRefundFor(null)} onConfirm={refund} loading={busyId === refundFor?.id}
        title="Mark payment refunded?"
        body={`Record ${refundFor?.reference} as refunded and revoke ${refundFor?.user.fullName}'s lifetime access. Process the actual money transfer via your gateway dashboard first.`}
        confirmLabel="Mark refunded" />
    </div>
  );
}

/* ---------------------------------- Content ---------------------------------- */

type ContentType = "category" | "faq" | "testimonial" | "announcement";
type EditorState = { type: ContentType; id?: number; data: Record<string, string | number | boolean> };

function ContentTab() {
  const [data, setData] = useState<ContentData | null>(null);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [del, setDel] = useState<{ type: ContentType; id: number; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const toast = useToast();

  useEffect(() => {
    api<ContentData>("/api/admin/content").then(setData).catch((e) => setError(e.message));
  }, [reload]);

  async function save() {
    if (!editor) return;
    setBusy(true);
    try {
      if (editor.id) {
        await api("/api/admin/content", { method: "PATCH", body: { type: editor.type, id: editor.id, data: editor.data } });
      } else {
        await api("/api/admin/content", { body: { type: editor.type, data: editor.data } });
      }
      toast.push("success", `${editor.type} saved.${editor.type === "announcement" ? " Audience notified." : ""}`);
      setEditor(null);
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Save failed");
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!del) return;
    setBusy(true);
    try {
      await api(`/api/admin/content?type=${del.type}&id=${del.id}`, { method: "DELETE" });
      toast.push("success", "Deleted.");
      setDel(null);
      setReload((r) => r + 1);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Delete failed");
    } finally { setBusy(false); }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={4} />;

  const sections: { type: ContentType; title: string; icon: typeof Briefcase; items: { id: number; primary: string; secondary: string; active: boolean; raw: Record<string, string | number | boolean> }[] }[] = [
    {
      type: "category", title: "Job categories", icon: Briefcase,
      items: data.categories.map((c) => ({
        id: c.id, primary: c.name, secondary: `${c.jobCount} jobs · icon: ${c.icon}`, active: c.isActive,
        raw: { name: c.name, description: c.description, icon: c.icon, sortOrder: c.sortOrder, isActive: c.isActive },
      })),
    },
    {
      type: "faq", title: "FAQs", icon: FileText,
      items: data.faqs.map((f) => ({
        id: f.id, primary: f.question, secondary: f.answer.slice(0, 90) + "…", active: f.isActive,
        raw: { question: f.question, answer: f.answer, sortOrder: f.sortOrder, isActive: f.isActive },
      })),
    },
    {
      type: "testimonial", title: "Testimonials", icon: Megaphone,
      items: data.testimonials.map((t) => ({
        id: t.id, primary: `${t.name} — ${t.role}`, secondary: t.quote.slice(0, 90) + "…", active: t.isActive,
        raw: { name: t.name, role: t.role, company: t.company, quote: t.quote, sortOrder: t.sortOrder, isActive: t.isActive },
      })),
    },
    {
      type: "announcement", title: "Announcements", icon: BellRing,
      items: data.announcements.map((a) => ({
        id: a.id, primary: a.title, secondary: `→ ${a.audience} · ${fmtDate(a.createdAt)}`, active: a.isActive,
        raw: { title: a.title, body: a.body, audience: a.audience, isActive: a.isActive },
      })),
    },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">Content management</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        {sections.map((sec) => (
          <div key={sec.type} className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-bold"><sec.icon className="h-4 w-4" /> {sec.title}</h3>
              <Button size="sm" variant="outline" onClick={() => setEditor({
                type: sec.type,
                data: sec.type === "category" ? { name: "", description: "", icon: "briefcase", sortOrder: 0, isActive: true }
                  : sec.type === "faq" ? { question: "", answer: "", sortOrder: 0, isActive: true }
                  : sec.type === "testimonial" ? { name: "", role: "", company: "", quote: "", sortOrder: 0, isActive: true }
                  : { title: "", body: "", audience: "all", isActive: true },
              })}>
                + Add
              </Button>
            </div>
            <div className="mt-3 divide-y divide-navy/5">
              {sec.items.map((it) => (
                <div key={it.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{it.primary}</div>
                    <div className="truncate text-xs text-navy/50">{it.secondary}</div>
                  </div>
                  {!it.active && <Badge tone="outline">Hidden</Badge>}
                  <Button size="sm" variant="ghost" onClick={() => setEditor({ type: sec.type, id: it.id, data: it.raw })} aria-label="Edit">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDel({ type: sec.type, id: it.id, label: it.primary })} aria-label="Delete">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              {sec.items.length === 0 && <p className="py-5 text-center text-sm text-navy/50">Nothing here yet.</p>}
            </div>
          </div>
        ))}
      </div>

      {editor && (
        <Modal open onClose={() => setEditor(null)} title={`${editor.id ? "Edit" : "New"} ${editor.type}`} wide>
          <ContentEditorFields editor={editor} setEditor={setEditor} />
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditor(null)}>Cancel</Button>
            <Button onClick={save} loading={busy}>Save {editor.type}</Button>
          </div>
        </Modal>
      )}
      <ConfirmModal open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy}
        title={`Delete ${del?.type}?`} body={`"${del?.label}" will be permanently removed.`} confirmLabel="Delete" />
    </div>
  );
}

function ContentEditorFields({ editor, setEditor }: { editor: EditorState; setEditor: (e: EditorState) => void }) {
  const d = editor.data;
  const set = (k: string, v: string | number | boolean) => setEditor({ ...editor, data: { ...d, [k]: v } });
  const str = (k: string) => String(d[k] ?? "");
  return (
    <div className="space-y-4">
      {editor.type === "category" && (
        <>
          <Field label="Name" required><Input value={str("name")} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="Description"><Input value={str("description")} onChange={(e) => set("description", e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Icon key" hint="briefcase, code, health, finance, education, engineering, transport, marketing, hospitality, legal">
              <Input value={str("icon")} onChange={(e) => set("icon", e.target.value)} />
            </Field>
            <Field label="Sort order"><Input type="number" value={str("sortOrder")} onChange={(e) => set("sortOrder", parseInt(e.target.value, 10) || 0)} /></Field>
          </div>
        </>
      )}
      {editor.type === "faq" && (
        <>
          <Field label="Question" required><Input value={str("question")} onChange={(e) => set("question", e.target.value)} /></Field>
          <Field label="Answer" required><Textarea rows={4} value={str("answer")} onChange={(e) => set("answer", e.target.value)} /></Field>
          <Field label="Sort order"><Input type="number" value={str("sortOrder")} onChange={(e) => set("sortOrder", parseInt(e.target.value, 10) || 0)} /></Field>
        </>
      )}
      {editor.type === "testimonial" && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name" required><Input value={str("name")} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field label="Role"><Input value={str("role")} onChange={(e) => set("role", e.target.value)} /></Field>
          </div>
          <Field label="Company"><Input value={str("company")} onChange={(e) => set("company", e.target.value)} /></Field>
          <Field label="Quote" required><Textarea rows={3} value={str("quote")} onChange={(e) => set("quote", e.target.value)} /></Field>
        </>
      )}
      {editor.type === "announcement" && (
        <>
          <Field label="Title" required><Input value={str("title")} onChange={(e) => set("title", e.target.value)} /></Field>
          <Field label="Body" required><Textarea rows={3} value={str("body")} onChange={(e) => set("body", e.target.value)} /></Field>
          <Field label="Audience">
            <Select value={str("audience")} onChange={(e) => set("audience", e.target.value)}>
              <option value="all">Everyone</option>
              <option value="seekers">Job seekers only</option>
              <option value="employers">Employers only</option>
            </Select>
          </Field>
          <Alert tone="info">Saving an active announcement sends an in-app notification to the whole audience (deduplicated).</Alert>
        </>
      )}
      <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
        <input type="checkbox" checked={d.isActive === true || d.isActive === "true"} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-[#142B4F]" />
        Visible / active
      </label>
    </div>
  );
}

/* ---------------------------------- Settings --------------------------------- */

function SettingsTab() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    api<SettingsData>("/api/admin/settings").then(setData).catch((e) => setError(e.message));
  }, []);

  const set = (k: string, v: string) => setData((d) => d ? { ...d, settings: { ...d.settings, [k]: v } } : d);

  async function save() {
    if (!data) return;
    setSaving(true);
    try {
      await api("/api/admin/settings", { method: "PUT", body: { settings: data.settings } });
      toast.push("success", "Settings saved & cache refreshed.");
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Save failed");
    } finally { setSaving(false); }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={4} />;
  const st = data.settings;
  let methods: string[] = [];
  try { methods = JSON.parse(st.payment_methods); } catch { methods = []; }
  const toggleMethod = (id: string) => {
    const next = methods.includes(id) ? methods.filter((m) => m !== id) : [...methods, id];
    set("payment_methods", JSON.stringify(next));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Platform settings</h2>
        <Button onClick={save} loading={saving}><CheckCircle2 className="h-4 w-4" /> Save settings</Button>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">Brand & homepage</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Website name"><Input value={st.site_name} onChange={(e) => set("site_name", e.target.value)} /></Field>
          <Field label="Tagline"><Input value={st.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <Field label="Support email"><Input value={st.support_email} onChange={(e) => set("support_email", e.target.value)} /></Field>
          <Field label="Email sender (From)"><Input value={st.email_from} onChange={(e) => set("email_from", e.target.value)} /></Field>
        </div>
        <div className="mt-4 space-y-4">
          <Field label="Hero title"><Textarea rows={2} value={st.hero_title} onChange={(e) => set("hero_title", e.target.value)} /></Field>
          <Field label="Hero subtitle"><Textarea rows={2} value={st.hero_subtitle} onChange={(e) => set("hero_subtitle", e.target.value)} /></Field>
          <Field label="Announcement bar (empty = hidden)"><Input value={st.announcement_bar} onChange={(e) => set("announcement_bar", e.target.value)} /></Field>
          <Field label="SEO meta description"><Textarea rows={2} value={st.seo_description} onChange={(e) => set("seo_description", e.target.value)} /></Field>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">Membership configuration</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Access amount" required><Input type="number" min={100} value={st.access_fee} onChange={(e) => set("access_fee", e.target.value)} /></Field>
          <Field label="Currency"><Input value={st.currency} onChange={(e) => set("currency", e.target.value)} /></Field>
          <Field label="Payment provider">
            <Select value={st.payment_provider} onChange={(e) => set("payment_provider", e.target.value)}>
              <option value="sandbox">Sandbox (test gateway)</option>
              <option value="azampay">AzamPay (mobile money)</option>
            </Select>
          </Field>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="AzamPay environment">
            <Select value={st.azampay_env} onChange={(e) => set("azampay_env", e.target.value)}>
              <option value="sandbox">AzamPay sandbox</option>
              <option value="production">AzamPay production</option>
            </Select>
          </Field>
          <div>
            <span className="label">Enabled methods</span>
            <div className="flex flex-wrap gap-2">
              {[["mpesa", "M-Pesa"], ["airtel", "Airtel Money"], ["mixx", "Mixx by Yas"], ["halopesa", "HaloPesa"]].map(([id, label]) => (
                <label key={id} className={`chip cursor-pointer ${methods.includes(id) ? "border-navy bg-navy text-white" : ""}`}>
                  <input type="checkbox" className="hidden" checked={methods.includes(id)} onChange={() => toggleMethod(id)} />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {st.payment_provider === "azampay" && !data.environment.azampayConfigured && (
            <Alert tone="error">AzamPay selected but API credentials are missing. The platform safely falls back to the sandbox gateway until AZAMPAY_CLIENT_ID / AZAMPAY_CLIENT_SECRET / AZAMPAY_APP_NAME are set.</Alert>
          )}
          <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={st.notifications_enabled !== "false"} onChange={(e) => set("notifications_enabled", e.target.checked ? "true" : "false")} className="h-4 w-4 accent-[#142B4F]" />
            Job alert emails enabled platform-wide
          </label>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">Environment & integrations</h3>
        <p className="mt-1 text-xs text-navy/50">Secrets are configured via environment variables — never stored in the database or exposed to browsers.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            ["SMTP email delivery", data.environment.smtpConfigured, "SMTP_HOST / SMTP_USER / SMTP_PASS"],
            ["AzamPay gateway", data.environment.azampayConfigured, "AZAMPAY_CLIENT_ID / SECRET / APP_NAME"],
            ["Cron endpoint secret", data.environment.cronSecretSet, "CRON_SECRET"],
            ["Webhook signing secret", data.environment.webhookSecretSet, "PAYMENT_WEBHOOK_SECRET"],
          ].map(([label, ok, hint]) => (
            <div key={label as string} className="flex items-center gap-3 rounded-xl border border-navy/10 p-4">
              {ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-navy" /> : <XCircle className="h-5 w-5 shrink-0 text-navy/40" />}
              <div>
                <div className="text-sm font-bold">{label}</div>
                <div className="font-mono text-[10px] text-navy/50">{hint}</div>
              </div>
              <Badge tone={ok ? "solid" : "outline"} className="ml-auto">{ok ? "Configured" : "Not set"}</Badge>
            </div>
          ))}
        </div>
        {!data.environment.smtpConfigured && (
          <p className="mt-4 text-xs text-navy/55">
            <Mail className="mr-1 inline h-3.5 w-3.5" /> Without SMTP, emails are recorded in the outbox (Audit & system tab) so every flow remains testable.
          </p>
        )}
      </div>

      <div className="flex justify-end">
        <Button onClick={save} loading={saving}><CheckCircle2 className="h-4 w-4" /> Save settings</Button>
      </div>
    </div>
  );
}

/* ------------------------------- Audit & system ------------------------------- */

function SystemTab() {
  const [view, setView] = useState<"audit" | "emails">("audit");
  const [audit, setAudit] = useState<{ id: number; action: string; targetType: string; targetId: string; details: string; ip: string; actorName: string | null; createdAt: string }[] | null>(null);
  const [emails, setEmails] = useState<{ id: number; toEmail: string; subject: string; status: string; provider: string; error: string; createdAt: string }[] | null>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (view === "audit") {
      api<{ audit: typeof audit }>("/api/admin?view=audit").then((r) => setAudit(r.audit)).catch((e) => setError(e.message));
    } else {
      api<{ emails: typeof emails }>("/api/admin?view=emails").then((r) => setEmails(r.emails)).catch((e) => setError(e.message));
    }
  }, [view]);

  async function runCron(frequency: string) {
    setRunning(true);
    try {
      const r = await api<Record<string, number>>("/api/cron", { body: { frequency } });
      const summary = Object.entries(r).filter(([k]) => k !== "ok").map(([k, v]) => `${k}: ${v}`).join(" · ");
      toast.push("success", `Notification job finished — ${summary || "nothing due"}.`);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Cron failed");
    } finally { setRunning(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Audit & system</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" loading={running} onClick={() => runCron("all")}>
            <PlayCircle className="h-3.5 w-3.5" /> Run digests & housekeeping
          </Button>
          <div className="flex rounded-xl border border-navy/20 p-0.5">
            {(["audit", "emails"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${view === v ? "bg-navy text-white" : "text-navy/60"}`}>
                {v === "audit" ? "Audit log" : "Email outbox"}
              </button>
            ))}
          </div>
        </div>
      </div>
      <Alert tone="info">
        Schedule <code className="rounded bg-navy/5 px-1.5 font-mono text-xs">POST /api/cron</code> with the
        <code className="mx-1 rounded bg-navy/5 px-1.5 font-mono text-xs">x-cron-secret</code> header (daily & weekly) to
        automate digests and close expired jobs. The button above runs it manually.
      </Alert>
      {error && <Alert tone="error">{error}</Alert>}
      {view === "audit" ? (
        !audit ? <LoadingBlock rows={4} /> : (
          <div className="card overflow-x-auto">
            <table className="table-base min-w-[760px]">
              <thead><tr><th>Action</th><th>Target</th><th>Actor</th><th>Details</th><th>When</th></tr></thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono text-xs font-bold">{a.action}</td>
                    <td className="text-xs">{a.targetType}{a.targetId ? ` #${a.targetId}` : ""}</td>
                    <td className="text-xs">{a.actorName ?? "system"}</td>
                    <td className="max-w-64 truncate text-xs text-navy/55" title={a.details}>{a.details || "—"}</td>
                    <td className="text-xs text-navy/50">{timeAgo(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : !emails ? <LoadingBlock rows={4} /> : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[700px]">
            <thead><tr><th>To</th><th>Subject</th><th>Delivery</th><th>When</th></tr></thead>
            <tbody>
              {emails.map((e) => (
                <tr key={e.id}>
                  <td className="text-sm">{e.toEmail}</td>
                  <td className="max-w-80 truncate text-sm">{e.subject}</td>
                  <td>
                    <Badge tone={e.status === "sent" ? "solid" : e.status === "failed" ? "outline" : "soft"}>
                      {e.status === "logged" ? "Outbox" : e.status}
                    </Badge>
                    {e.error && <div className="mt-0.5 max-w-52 truncate text-[10px] text-navy/50">{e.error}</div>}
                  </td>
                  <td className="text-xs text-navy/50">{timeAgo(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {emails.length === 0 && <p className="p-8 text-center text-sm text-navy/50">No emails yet.</p>}
        </div>
      )}
    </div>
  );
}