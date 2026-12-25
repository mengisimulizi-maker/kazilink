"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowRight, Bell, BellRing, Bookmark, Briefcase, CheckCircle2, Clock, CreditCard,
  FileText, FlaskConical, Inbox, LayoutDashboard, Lock, RefreshCw, Search,
  ShieldCheck, Upload, UserRound, Wallet,
} from "lucide-react";
import {
  Alert, Badge, Button, ConfirmModal, EmptyState, Field, Input, LoadingBlock,
  Pagination, Select, StatCard, Textarea, useToast,
} from "@/components/ui";
import { DashboardShell, type NotificationItem, type TabDef } from "./shell";
import { JobCard, CompanyMark } from "@/components/job-card";
import { ApplyButton, SaveButton, ShareButton } from "@/components/job-actions";
import { api, money, fmtDate, timeAgo, APPLICATION_STATUS_LABELS } from "@/lib/client";
import { METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/status-labels";
import { TodayDate } from "@/components/motion";
import { labelFor, EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, EDUCATION_LEVELS } from "@/lib/job-constants";

type SeekerUser = {
  id: number; fullName: string; email: string; phone: string;
  emailVerified: boolean; membershipActive: boolean;
};

type Membership = { status: string; source: string; activatedAt: string } | null;

type Overview = {
  membership: Membership;
  stats: {
    availableJobs: number; saved: number; applications: number;
    applicationsByStatus: Record<string, number>; unread: number; profileCompleteness: number;
  };
  latestJobs: {
    id: number; slug: string; title: string; location: string; employmentType: string;
    salaryMin: number | null; salaryMax: number | null; currency: string;
    companyName: string; publishedAt: string; description: string; gated: boolean;
  }[];
  notifications: NotificationItem[];
};

type BrowseJob = {
  id: number; slug: string; title: string; location: string; employmentType: string;
  experienceLevel: string; salaryMin: number | null; salaryMax: number | null; currency: string;
  description: string; publishedAt: string; deadline?: string | null; applicationCount?: number;
  isFeatured: boolean; companyName: string;
  logoFileId: number | null; categoryName: string; saved: boolean; applied: boolean; gated: boolean;
};

type BrowseResponse = {
  member: boolean; total: number; page: number; pages: number;
  categories: { name: string; slug: string }[]; jobs: BrowseJob[];
};

type Application = {
  id: number; status: string; statusNote: string; createdAt: string; updatedAt: string;
  jobId: number; jobSlug: string; jobTitle: string; jobStatus: string; companyName: string; location: string;
};

type SavedJob = {
  id: number; slug: string; title: string; location: string; employmentType: string;
  salaryMin: number | null; salaryMax: number | null; currency: string; status: string;
  companyName: string; savedAt: string;
};

type FileMeta = { id: number; originalName: string; kind: string; createdAt: string };

type ProfileData = {
  fullName: string; email: string; phone: string; location: string; emailVerified: boolean;
  headline: string; summary: string; education: string; experience: string; skills: string;
  cvFileId: number | null; avatarFileId: number | null; alertFrequency: string; emailAlerts: boolean;
};

type PaymentRow = {
  id: number; reference: string; amount: number; currency: string; method: string;
  provider: string; status: string; failureReason: string; createdAt: string; verifiedAt: string | null;
};

type PaymentsData = {
  config: {
    fee: number; currency: string; provider: string; azampayConfigured: boolean; azampayEnv: string;
    methods: { id: string; label: string; network: string }[];
  };
  membership: Membership;
  payments: PaymentRow[];
};

const TABS: TabDef[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "jobs", label: "Browse jobs", icon: Briefcase },
  { id: "applications", label: "Applications", icon: FileText },
  { id: "saved", label: "Saved jobs", icon: Bookmark },
  { id: "profile", label: "My profile", icon: UserRound },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "membership", label: "Membership", icon: CreditCard },
];

function statusTone(s: string): "solid" | "soft" | "outline" {
  if (["accepted", "success", "published", "shortlisted"].includes(s)) return "solid";
  if (["rejected", "failed", "closed", "cancelled", "refunded"].includes(s)) return "outline";
  return "soft";
}

export function SeekerDashboard({ user, initialTab }: { user: SeekerUser; initialTab: string }) {
  const [tab, setTabState] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : "overview");
  const [member, setMember] = useState(user.membershipActive);
  const [emailVerified, setEmailVerified] = useState(user.emailVerified);

  const setTab = useCallback((id: string) => {
    setTabState(id);
    window.history.replaceState(null, "", `/dashboard?tab=${id}`);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const r = await api<{ user: { membershipActive: boolean; emailVerified: boolean } | null }>("/api/auth/me");
      if (r.user) {
        setMember(r.user.membershipActive);
        setEmailVerified(r.user.emailVerified);
      }
    } catch { /* ignore */ }
  }, []);

  return (
    <DashboardShell user={user} roleLabel="Job seeker" tabs={TABS} active={tab} onTab={setTab}>
      {tab === "overview" && <OverviewTab user={user} member={member} emailVerified={emailVerified} goTab={setTab} onVerified={() => setEmailVerified(true)} />}
      {tab === "jobs" && <JobsTab member={member} goMembership={() => setTab("membership")} />}
      {tab === "applications" && <ApplicationsTab />}
      {tab === "saved" && <SavedTab />}
      {tab === "profile" && <ProfileTab />}
      {tab === "notifications" && <NotificationsTab />}
      {tab === "membership" && (
        <MembershipTab user={user} member={member} emailVerified={emailVerified}
          onActivated={refreshMe} goJobs={() => setTab("jobs")} onVerified={() => setEmailVerified(true)} />
      )}
    </DashboardShell>
  );
}

/* --------------------------------- Overview --------------------------------- */

function VerifyEmailBanner({ onVerified }: { onVerified: () => void }) {
  const [busy, setBusy] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const toast = useToast();
  async function resend() {
    setBusy(true);
    try {
      const r = await api<{ devVerificationUrl?: string; alreadyVerified?: boolean }>("/api/auth/verify", { body: { resend: true } });
      if (r.alreadyVerified) { onVerified(); toast.push("success", "Email already verified."); }
      else if (r.devVerificationUrl) setDevUrl(r.devVerificationUrl);
      else toast.push("success", "Verification email sent — check your inbox.");
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Could not resend");
    } finally { setBusy(false); }
  }
  return (
    <Alert tone="info">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span><strong>Verify your email</strong> to secure your account and enable payments.</span>
        <Button size="sm" variant="outline" onClick={resend} loading={busy}>Resend link</Button>
      </div>
      {devUrl && (
        <p className="mt-2 text-xs">
          Preview environment: <a className="link" href={devUrl}>verify instantly →</a>
        </p>
      )}
    </Alert>
  );
}

function OverviewTab({ user, member, emailVerified, goTab, onVerified }: {
  user: SeekerUser; member: boolean; emailVerified: boolean;
  goTab: (t: string) => void; onVerified: () => void;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Overview>("/api/seeker?view=overview").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={4} />;

  return (
    <div className="space-y-6">
      <div className="hero-grid relative overflow-hidden rounded-3xl bg-navy p-6 text-white sm:p-8">
        <div className="hero-glow pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full" />
        <div className="hero-beam pointer-events-none absolute -top-1/4 left-[30%] h-[150%] w-[240px] rotate-[18deg]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <TodayDate className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/45" />
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Karibu, {user.fullName.split(" ")[0]} 👋
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {member ? (
                <>
                  <Badge tone="solid" className="border border-white/20 bg-white/10">
                    <ShieldCheck className="h-3 w-3" /> Lifetime member
                  </Badge>
                  <span className="text-xs text-white/55">
                    Since {fmtDate(data.membership?.activatedAt)} · lifetime access active
                  </span>
                </>
              ) : (
                <>
                  <Badge tone="solid" className="border border-white/20 bg-white/10">
                    <Lock className="h-3 w-3" /> Access locked
                  </Badge>
                  <span className="text-xs text-white/55">Every verified job, for life</span>
                </>
              )}
            </div>
          </div>
          {member ? (
            <Button variant="white" size="lg" onClick={() => goTab("jobs")}>
              Browse verified jobs <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="white" size="lg" onClick={() => goTab("membership")}>
              <Wallet className="h-4 w-4" /> Unlock job updates
            </Button>
          )}
        </div>
      </div>

      {!emailVerified && <VerifyEmailBanner onVerified={onVerified} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open verified jobs" value={data.stats.availableJobs} icon={Briefcase} />
        <StatCard label="Saved jobs" value={data.stats.saved} icon={Bookmark} />
        <StatCard label="Applications" value={data.stats.applications} icon={FileText}
          hint={data.stats.applicationsByStatus.shortlisted ? `${data.stats.applicationsByStatus.shortlisted} shortlisted` : undefined} />
        <StatCard label="Unread alerts" value={data.stats.unread} icon={BellRing} />
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Profile completeness</h3>
          <span className="text-sm font-bold">{data.stats.profileCompleteness}%</span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-navy/10">
          <div className="h-full rounded-full bg-navy transition-all" style={{ width: `${data.stats.profileCompleteness}%` }} />
        </div>
        {data.stats.profileCompleteness < 100 && (
          <p className="mt-3 text-sm text-navy/60">
            A complete profile with a CV makes applications one-click.{" "}
            <button className="link" onClick={() => goTab("profile")}>Complete your profile →</button>
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Latest job updates</h3>
            <button className="link text-sm" onClick={() => goTab("jobs")}>View all →</button>
          </div>
          <div className="mt-4 divide-y divide-navy/5">
            {data.latestJobs.map((j) => (
              <Link key={j.id} href={`/jobs/${j.slug}`} className="flex items-center gap-3 py-3 transition-colors hover:bg-navy-05">
                <CompanyMark name={j.companyName} size="h-10 w-10 text-xs" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{j.title}</div>
                  <div className="truncate text-xs text-navy/55">{j.companyName} · {j.location}</div>
                </div>
                <span className="shrink-0 text-xs text-navy/45">{timeAgo(j.publishedAt)}</span>
              </Link>
            ))}
            {data.latestJobs.length === 0 && <p className="py-6 text-center text-sm text-navy/50">No published jobs yet.</p>}
          </div>
        </div>
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Recent notifications</h3>
            <button className="link text-sm" onClick={() => goTab("notifications")}>All →</button>
          </div>
          <div className="mt-4 space-y-3">
            {data.notifications.map((n) => (
              <div key={n.id} className={`rounded-xl border p-3 ${n.readAt ? "border-navy/5" : "border-navy/15 bg-navy/5"}`}>
                <div className="text-sm font-semibold">{n.title}</div>
                <div className="mt-0.5 line-clamp-2 text-xs text-navy/60">{n.body}</div>
                <div className="mt-1 text-[11px] text-navy/40">{timeAgo(n.createdAt)}</div>
              </div>
            ))}
            {data.notifications.length === 0 && <p className="py-6 text-center text-sm text-navy/50">You're all caught up.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Browse jobs -------------------------------- */

const SEEKER_SORTS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "salary_desc", label: "Salary: high to low" },
  { id: "salary_asc", label: "Salary: low to high" },
] as const;

const EMPTY_JOB_FILTERS = { q: "", location: "", category: "", type: "", experience: "", education: "", sort: "newest" };

function JobsTab({ member, goMembership }: { member: boolean; goMembership: () => void }) {
  const [filters, setFilters] = useState({ ...EMPTY_JOB_FILTERS });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BrowseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(applied)) if (v) params.set(k, v);
    params.set("page", String(page));
    api<BrowseResponse>(`/api/jobs?${params.toString()}`)
      .then((r) => { setData(r); setError(""); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [applied, page, reload]);

  function search(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setApplied({ ...filters });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Browse verified jobs</h2>
        {data && <span className="text-sm text-navy/55">{data.total} open jobs</span>}
      </div>

      {!member && (
        <Alert tone="info">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span><Lock className="mr-1 inline h-3.5 w-3.5" /> You're viewing previews. Unlock lifetime access to see full details and apply.</span>
            <Button size="sm" onClick={goMembership}><Wallet className="h-3.5 w-3.5" /> Unlock now</Button>
          </div>
        </Alert>
      )}

      <form onSubmit={search} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-navy/40" />
          <Input className="pl-9" placeholder="Title, skill, company…" value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        </div>
        <Input placeholder="Location" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value })} />
        <Select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} aria-label="Category">
          <option value="">All categories</option>
          {(data?.categories ?? []).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </Select>
        <Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })} aria-label="Job type">
          <option value="">Any type</option>
          {EMPLOYMENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </Select>
        <Select value={filters.experience} onChange={(e) => setFilters({ ...filters, experience: e.target.value })} aria-label="Experience">
          <option value="">Any level</option>
          {EXPERIENCE_LEVELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </Select>
        <Select value={filters.education} onChange={(e) => setFilters({ ...filters, education: e.target.value })} aria-label="Education">
          <option value="">Any education</option>
          {EDUCATION_LEVELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </Select>
        <div className="flex gap-2">
          <Select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })} aria-label="Sort by">
            {SEEKER_SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
          <Button type="submit" aria-label="Search"><Search className="h-4 w-4" /></Button>
        </div>
      </form>

      {error && <Alert tone="error">{error}</Alert>}
      {loading ? (
        <LoadingBlock rows={3} />
      ) : data && data.jobs.length === 0 ? (
        <EmptyState icon={Search} title="No jobs match your search" body="Try different keywords or clear the filters."
          action={<Button variant="outline" onClick={() => { setFilters({ ...EMPTY_JOB_FILTERS }); setApplied({ ...EMPTY_JOB_FILTERS }); setPage(1); }}>Clear filters</Button>} />
      ) : data ? (
        <>
          <div className="flex flex-col gap-4">
            {data.jobs.map((j) => (
              <JobCard key={j.id} job={j}
                actions={
                  <>
                    {member && <SaveButton jobId={j.id} initialSaved={j.saved} />}
                    <ShareButton title={j.title} slug={j.slug} />
                    <ApplyButton jobId={j.id} jobTitle={j.title} member={member} applied={j.applied} onApplied={() => setReload((r) => r + 1)} />
                  </>
                } />
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onPage={setPage} />
        </>
      ) : null}
    </div>
  );
}

/* -------------------------------- Applications ------------------------------- */

function ApplicationsTab() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [withdrawId, setWithdrawId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    api<{ applications: Application[] }>("/api/seeker?view=applications")
      .then((r) => setApps(r.applications))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function withdraw() {
    if (withdrawId === null) return;
    setBusy(true);
    try {
      await api("/api/seeker/actions", { body: { action: "withdraw", applicationId: withdrawId } });
      toast.push("success", "Application withdrawn.");
      setWithdrawId(null);
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!apps) return <LoadingBlock rows={3} />;
  const visible = filter === "all" ? apps : apps.filter((a) => a.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">My applications</h2>
        <Select className="w-48" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All statuses ({apps.length})</option>
          {Object.entries(APPLICATION_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={FileText} title="No applications yet"
          body="Unlock access, browse verified jobs and apply with one click."
          action={<Link href="/dashboard?tab=jobs" className="btn-primary btn-md">Browse jobs</Link>} />
      ) : (
        <div className="space-y-3">
          {visible.map((a) => (
            <div key={a.id} className="card flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <Link href={`/jobs/${a.jobSlug}`} className="font-bold hover:underline">{a.jobTitle}</Link>
                <div className="mt-0.5 text-sm text-navy/55">{a.companyName} · {a.location}</div>
                {a.statusNote && (
                  <p className="mt-2 rounded-lg bg-navy/5 px-3 py-1.5 text-xs text-navy/70">
                    Employer note: {a.statusNote}
                  </p>
                )}
              </div>
              <div className="text-right">
                <Badge tone={statusTone(a.status)}>{APPLICATION_STATUS_LABELS[a.status] ?? a.status}</Badge>
                <div className="mt-1.5 text-xs text-navy/45">Applied {fmtDate(a.createdAt)}</div>
                <div className="text-xs text-navy/45">Updated {timeAgo(a.updatedAt)}</div>
              </div>
              {a.status === "submitted" && (
                <Button variant="ghost" size="sm" onClick={() => setWithdrawId(a.id)}>Withdraw</Button>
              )}
            </div>
          ))}
        </div>
      )}
      <ConfirmModal open={withdrawId !== null} onClose={() => setWithdrawId(null)} onConfirm={withdraw}
        title="Withdraw application?" body="The employer will no longer see this application. You can apply again later."
        confirmLabel="Withdraw" loading={busy} />
    </div>
  );
}

/* ---------------------------------- Saved ----------------------------------- */

function SavedTab() {
  const [saved, setSaved] = useState<SavedJob[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ saved: SavedJob[] }>("/api/seeker?view=saved").then((r) => setSaved(r.saved)).catch((e) => setError(e.message));
  }, []);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!saved) return <LoadingBlock rows={3} />;
  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold">Saved jobs</h2>
      {saved.length === 0 ? (
        <EmptyState icon={Bookmark} title="Nothing saved yet"
          body="Tap the bookmark icon on any job to keep it here."
          action={<Link href="/dashboard?tab=jobs" className="btn-primary btn-md">Find jobs</Link>} />
      ) : (
        <div className="space-y-3">
          {saved.map((j) => (
            <div key={j.id} className="card flex flex-wrap items-center gap-4 p-5">
              <CompanyMark name={j.companyName} size="h-10 w-10 text-xs" />
              <div className="min-w-0 flex-1">
                <Link href={`/jobs/${j.slug}`} className="font-bold hover:underline">{j.title}</Link>
                <div className="text-sm text-navy/55">{j.companyName} · {j.location} · {labelFor(EMPLOYMENT_TYPES, j.employmentType)}</div>
              </div>
              {j.status !== "published" && <Badge tone="outline">Closed</Badge>}
              <span className="text-xs text-navy/45">Saved {timeAgo(j.savedAt)}</span>
              <SaveButton jobId={j.id} initialSaved={true} onChange={(s) => { if (!s) setSaved((list) => (list ?? []).filter((x) => x.id !== j.id)); }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------- Profile ---------------------------------- */

function ProfileTab() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const load = useCallback(() => {
    api<{ profile: ProfileData; files: FileMeta[] }>("/api/seeker?view=profile")
      .then((r) => { setProfile(r.profile); setFiles(r.files); })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function upload(e: ChangeEvent<HTMLInputElement>, kind: "cv" | "avatar") {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      const r = await api<{ file: FileMeta }>("/api/files", { form });
      setFiles((f) => [r.file, ...f]);
      setProfile({ ...profile, ...(kind === "cv" ? { cvFileId: r.file.id } : { avatarFileId: r.file.id }) });
      toast.push("success", `${kind === "cv" ? "CV" : "Photo"} uploaded. Remember to save.`);
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Upload failed");
    } finally { setUploading(false); e.target.value = ""; }
  }

  async function save() {
    if (!profile) return;
    setSaving(true);
    try {
      await api("/api/seeker", { method: "PUT", body: profile });
      toast.push("success", "Profile saved.");
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Save failed");
    } finally { setSaving(false); }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!profile) return <LoadingBlock rows={4} />;
  const cvs = files.filter((f) => f.kind === "cv");
  const set = (k: keyof ProfileData, v: string | boolean | number | null) => setProfile({ ...profile, [k]: v });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">My profile</h2>
        <Button onClick={save} loading={saving}><CheckCircle2 className="h-4 w-4" /> Save changes</Button>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">Personal information</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required><Input value={profile.fullName} onChange={(e) => set("fullName", e.target.value)} /></Field>
          <Field label="Email (verified sign-in)"><Input value={profile.email} disabled /></Field>
          <Field label="Phone" required><Input value={profile.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="Location" required><Input value={profile.location} onChange={(e) => set("location", e.target.value)} /></Field>
          <Field label="Professional headline"><Input value={profile.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Accountant · 4 years experience" /></Field>
          <div className="flex items-end gap-3">
            {profile.avatarFileId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/${profile.avatarFileId}`} alt="Profile" className="h-12 w-12 rounded-full border border-navy/15 object-cover" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
                {profile.fullName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
              </span>
            )}
            <label className="btn-outline btn-sm cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading…" : "Photo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading} onChange={(e) => upload(e, "avatar")} />
            </label>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">Professional background</h3>
        <div className="mt-4 space-y-4">
          <Field label="Professional summary"><Textarea rows={3} value={profile.summary} onChange={(e) => set("summary", e.target.value)} placeholder="A short pitch about you…" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Education"><Textarea rows={4} value={profile.education} onChange={(e) => set("education", e.target.value)} placeholder="BSc Economics — University of Dar es Salaam, 2019" /></Field>
            <Field label="Work experience"><Textarea rows={4} value={profile.experience} onChange={(e) => set("experience", e.target.value)} placeholder="Accounts Officer — Acme Ltd (2020–2024)…" /></Field>
          </div>
          <Field label="Skills (comma separated)"><Input value={profile.skills} onChange={(e) => set("skills", e.target.value)} placeholder="Excel, QuickBooks, Financial reporting" /></Field>
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">CV / Résumé</h3>
        <p className="mt-1 text-sm text-navy/55">PDF only, max 5MB. Your default CV is attached to one-click applications.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Select className="max-w-xs" value={profile.cvFileId ?? ""} onChange={(e) => set("cvFileId", e.target.value ? parseInt(e.target.value, 10) : null)}>
            <option value="">No default CV</option>
            {cvs.map((f) => <option key={f.id} value={f.id}>{f.originalName}</option>)}
          </Select>
          <label className="btn-outline btn-sm cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading…" : "Upload new CV"}
            <input type="file" accept="application/pdf" className="hidden" disabled={uploading} onChange={(e) => upload(e, "cv")} />
          </label>
          {profile.cvFileId && (
            <a className="btn-ghost btn-sm" href={`/api/files/${profile.cvFileId}`} target="_blank" rel="noreferrer">
              <FileText className="h-3.5 w-3.5" /> Preview
            </a>
          )}
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-bold">Job alert preferences</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Alert frequency" hint="Digests are processed by the scheduled notification job.">
            <Select value={profile.alertFrequency} onChange={(e) => set("alertFrequency", e.target.value)}>
              <option value="immediate">Immediate — alert me as jobs publish</option>
              <option value="daily">Daily digest</option>
              <option value="weekly">Weekly digest</option>
              <option value="off">Off — no job alerts</option>
            </Select>
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <input type="checkbox" checked={profile.emailAlerts} onChange={(e) => set("emailAlerts", e.target.checked)}
                className="h-4 w-4 accent-[#142B4F]" />
              Also send alerts to my email
            </label>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={save} loading={saving}><CheckCircle2 className="h-4 w-4" /> Save changes</Button>
      </div>
    </div>
  );
}

/* ------------------------------- Notifications ------------------------------- */

function NotificationsTab() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [error, setError] = useState("");
  const toast = useToast();
  const load = useCallback(() => {
    api<{ notifications: NotificationItem[] }>("/api/notifications").then((r) => setItems(r.notifications)).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function markAll() {
    try {
      await api("/api/notifications", { body: { all: true } });
      setItems((list) => (list ?? []).map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
      toast.push("success", "All notifications marked read.");
    } catch (e) { toast.push("error", e instanceof Error ? e.message : "Failed"); }
  }

  function open(n: NotificationItem) {
    if (!n.readAt) {
      api("/api/notifications", { body: { ids: [n.id] } }).catch(() => {});
      setItems((list) => (list ?? []).map((x) => x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x));
    }
    if (n.link) window.location.href = n.link;
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!items) return <LoadingBlock rows={3} />;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Notifications</h2>
        <Button variant="outline" size="sm" onClick={markAll}><CheckCircle2 className="h-3.5 w-3.5" /> Mark all read</Button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={Inbox} title="No notifications" body="Job alerts, application updates and announcements will appear here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <button key={n.id} onClick={() => open(n)}
              className={`card flex w-full items-start gap-4 p-4 text-left transition-colors hover:border-navy/30 ${!n.readAt ? "border-navy/25 bg-navy/5" : ""}`}>
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy/8">
                {n.type === "job_alert" ? <Briefcase className="h-4 w-4" /> : n.type === "payment" ? <CreditCard className="h-4 w-4" /> : n.type === "application" ? <FileText className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{n.title}</span>
                <span className="mt-0.5 block text-sm text-navy/60">{n.body}</span>
                <span className="mt-1 flex items-center gap-1 text-xs text-navy/40"><Clock className="h-3 w-3" /> {timeAgo(n.createdAt)}</span>
              </span>
              {!n.readAt && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-navy" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Membership --------------------------------- */

function MembershipTab({ user, member, emailVerified, onActivated, goJobs, onVerified }: {
  user: SeekerUser; member: boolean; emailVerified: boolean;
  onActivated: () => void; goJobs: () => void; onVerified: () => void;
}) {
  const [data, setData] = useState<PaymentsData | null>(null);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("");
  const [phone, setPhone] = useState(user.phone);
  const [paying, setPaying] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    api<PaymentsData>("/api/payments")
      .then((r) => {
        setData(r);
        setMethod((m) => m || r.config.methods[0]?.id || "");
        if (r.membership?.status === "active") onActivated();
      })
      .catch((e) => setError(e.message));
  }, [onActivated]);
  useEffect(load, [load]);

  async function pay() {
    if (!method) { toast.push("error", "Choose a payment method."); return; }
    setPaying(true);
    try {
      const r = await api<{ reference: string; checkoutUrl: string | null; message: string }>("/api/payments", {
        body: { method, phone },
      });
      toast.push("info", r.message);
      window.location.href = r.checkoutUrl ?? `/payment/result?ref=${r.reference}`;
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Could not start payment");
      setPaying(false);
      load();
    }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={3} />;
  const active = data.membership?.status === "active" || member;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">Membership & payments</h2>

      {active ? (
        <div className="hero-grid rounded-2xl bg-navy p-8 text-white">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10"><ShieldCheck className="h-7 w-7" /></span>
            <div>
              <Badge tone="solid" className="border border-white/25 bg-white/10">Lifetime access · Active</Badge>
              <h3 className="mt-2 text-2xl font-bold">You're a lifetime member 🎉</h3>
              <p className="mt-1 text-sm text-white/65">
                Activated {fmtDate(data.membership?.activatedAt)} via {data.membership?.source === "admin_grant" ? "administrator grant" : "verified payment"}.
                Lifetime access — for life.
              </p>
            </div>
          </div>
          <Button variant="white" className="mt-6" onClick={goJobs}>Browse verified jobs <ArrowRight className="h-4 w-4" /></Button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="card p-7">
            <h3 className="text-lg font-bold">Unlock job updates</h3>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-bold">{money(data.config.fee, data.config.currency)}</span>
              <span className="text-sm text-navy/50">lifetime access</span>
            </div>
            <ul className="mt-5 space-y-2.5 text-sm text-navy/75">
              {["Full access to every verified job", "One-click applications & tracking", "Immediate / daily / weekly alerts", "All future updates included"].map((t) => (
                <li key={t} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {t}</li>
              ))}
            </ul>
            {!emailVerified && <div className="mt-5"><VerifyEmailBanner onVerified={onVerified} /></div>}
            {data.config.provider === "sandbox" && (
              <p className="mt-5 flex flex-wrap items-center gap-2 text-xs text-navy/55">
                <span className="badge-outline"><FlaskConical className="h-3 w-3" /> Test mode</span>
                Transactions in this environment are simulated — no live charges.
              </p>
            )}
          </div>
          <div className="card p-7">
            <h3 className="font-bold">Choose payment method</h3>
            <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
              {data.config.methods.map((m) => (
                <button key={m.id} role="radio" aria-checked={method === m.id} onClick={() => setMethod(m.id)}
                  className={`rounded-xl border p-4 text-left transition-all ${method === m.id ? "border-navy bg-navy text-white" : "border-navy/20 hover:border-navy/50"}`}>
                  <div className="text-sm font-bold">{m.label}</div>
                  <div className={`text-xs ${method === m.id ? "text-white/65" : "text-navy/50"}`}>{m.network}</div>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <Field label="Payment phone number" required hint="You'll approve the payment on this phone.">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255 7XX XXX XXX" />
              </Field>
            </div>
            <Button className="mt-5 w-full" size="lg" onClick={pay} loading={paying} disabled={!emailVerified}>
              <Lock className="h-4 w-4" /> Pay {money(data.config.fee, data.config.currency)}
            </Button>
            <p className="mt-3 text-center text-xs text-navy/50">
              Secured by gateway verification. Access activates only after server-side confirmation.
            </p>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h3 className="font-bold">Payment history</h3>
          <Button variant="ghost" size="sm" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>
        {data.payments.length === 0 ? (
          <p className="px-6 pb-8 text-sm text-navy/50">No transactions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Reference</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs font-semibold">{p.reference}</td>
                    <td className="text-navy/60">{fmtDate(p.createdAt)}</td>
                    <td>{METHOD_LABELS[p.method] ?? p.method}</td>
                    <td className="font-semibold">{money(p.amount, p.currency)}</td>
                    <td><Badge tone={statusTone(p.status)}>{PAYMENT_STATUS_LABELS[p.status] ?? p.status}</Badge></td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        {p.status === "pending" && p.provider === "sandbox" && (
                          <Link href={`/pay/${p.reference}`} className="btn-outline btn-sm">Resume</Link>
                        )}
                        <Link href={`/payment/result?ref=${p.reference}`} className="btn-ghost btn-sm">Details</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}