"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Briefcase, Building2, CheckCircle2, Clock, Eye, FileText, Globe, Hourglass,
  LayoutDashboard, MapPin, Pencil, PlusCircle, ShieldCheck, Trash2, Upload, Users, XCircle,
} from "lucide-react";
import {
  Alert, Badge, Button, ConfirmModal, EmptyState, Field, Input, LoadingBlock,
  Select, StatCard, Textarea, useToast,
} from "@/components/ui";
import { DashboardShell, type TabDef } from "./shell";
import { CompanyMark } from "@/components/job-card";
import { api, fmtDate, timeAgo, APPLICATION_STATUS_LABELS, JOB_STATUS_LABELS, EMPLOYER_STATUS_LABELS } from "@/lib/client";
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, EDUCATION_LEVELS, labelFor } from "@/lib/job-constants";
import { TodayDate } from "@/components/motion";

type EmployerInfo = { id: number; companyName: string; status: string } | null;

type EmployerJob = {
  id: number; title: string; slug: string; categoryId: number; location: string;
  employmentType: string; experienceLevel: string; educationLevel: string;
  salaryMin: number | null; salaryMax: number | null; currency: string; skills: string;
  description: string; responsibilities: string; applicationInstructions: string;
  deadline: string | null; status: string; isFeatured: boolean; views: number;
  reviewNote: string; createdAt: string; applicationCount: number; categoryName: string;
};

type JobsResponse = { employerStatus: string; categories: { id: number; name: string }[]; jobs: EmployerJob[] };

type EmployerApp = {
  id: number; jobId: number; jobTitle: string; status: string; statusNote: string; note: string;
  cvFileId: number; coverFileId: number | null; createdAt: string; updatedAt: string;
  seeker: { id: number; fullName: string; email: string; phone: string; location: string; headline: string; skills: string; summary: string };
};

type AppsResponse = { jobs: { id: number; title: string }[]; applications: EmployerApp[] };

type Overview = {
  employer: { id: number; companyName: string; status: string; reviewNote: string };
  stats: { jobsByStatus: Record<string, number>; applicationsByStatus: Record<string, number>; totalApplications: number; totalViews: number };
  recentApplications: { id: number; jobTitle: string; seekerName: string; status: string; createdAt: string }[];
};

type CompanyProfile = {
  companyName: string; industry: string; description: string; website: string;
  location: string; phone: string; status: string; reviewNote: string;
  logoFileId: number | null; logo: { id: number; originalName: string } | null;
};

const TABS: TabDef[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "jobs", label: "My jobs", icon: Briefcase },
  { id: "post", label: "Post a job", icon: PlusCircle },
  { id: "applications", label: "Applications", icon: Users },
  { id: "company", label: "Company profile", icon: Building2 },
];

function jobTone(s: string): "solid" | "soft" | "outline" {
  if (s === "published") return "solid";
  if (s === "rejected" || s === "closed") return "outline";
  return "soft";
}
function appTone(s: string): "solid" | "soft" | "outline" {
  if (["accepted", "shortlisted"].includes(s)) return "solid";
  if (s === "rejected") return "outline";
  return "soft";
}

export function EmployerDashboard({ user, employer, initialTab }: {
  user: { fullName: string; email: string }; employer: EmployerInfo; initialTab: string;
}) {
  const [tab, setTabState] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : "overview");
  const [editJob, setEditJob] = useState<EmployerJob | null>(null);
  const [status, setStatus] = useState(employer?.status ?? "pending");
  const [refreshKey, setRefreshKey] = useState(0);

  const setTab = useCallback((id: string) => {
    setTabState(id);
    window.history.replaceState(null, "", `/employer?tab=${id}`);
  }, []);

  const startEdit = (j: EmployerJob | null) => { setEditJob(j); setTab("post"); };
  const bump = () => setRefreshKey((k) => k + 1);

  return (
    <DashboardShell user={user} roleLabel={`Employer${employer ? ` · ${employer.companyName}` : ""}`} tabs={TABS} active={tab} onTab={(id) => { if (id === "post") setEditJob(null); setTab(id); }}>
      {status !== "approved" && (
        <div className="mb-6">
          <Alert tone={status === "rejected" || status === "suspended" ? "error" : "info"}>
            {status === "pending" && (<span><Hourglass className="mr-1 inline h-4 w-4" /> <strong>Verification in progress.</strong> Our team is reviewing your company. You can prepare your profile now — job posting unlocks after approval.</span>)}
            {status === "rejected" && (<span><XCircle className="mr-1 inline h-4 w-4" /> <strong>Verification declined.</strong> Update your company profile to resubmit for review.</span>)}
            {status === "suspended" && (<span><XCircle className="mr-1 inline h-4 w-4" /> <strong>Account suspended.</strong> Contact support to resolve this.</span>)}
          </Alert>
        </div>
      )}
      {tab === "overview" && <OverviewTab key={refreshKey} goTab={setTab} onStatus={setStatus} />}
      {tab === "jobs" && <JobsTab key={refreshKey} onEdit={startEdit} onNew={() => startEdit(null)} approved={status === "approved"} />}
      {tab === "post" && <JobFormTab editJob={editJob} approved={status === "approved"} onDone={() => { bump(); setTab("jobs"); }} />}
      {tab === "applications" && <ApplicationsTab key={refreshKey} />}
      {tab === "company" && <CompanyTab onStatus={setStatus} />}
    </DashboardShell>
  );
}

/* --------------------------------- Overview --------------------------------- */

function OverviewTab({ goTab, onStatus }: { goTab: (t: string) => void; onStatus: (s: string) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Overview>("/api/employer").then((r) => { setData(r); onStatus(r.employer.status); }).catch((e) => setError(e.message));
  }, [onStatus]);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={4} />;
  const js = data.stats.jobsByStatus;
  return (
    <div className="space-y-6">
      <div className="hero-grid relative overflow-hidden rounded-3xl bg-navy p-6 text-white sm:p-8">
        <div className="hero-glow pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full" />
        <div className="hero-beam pointer-events-none absolute -top-1/4 left-[30%] h-[150%] w-[240px] rotate-[18deg]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <TodayDate className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/45" />
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">{data.employer.companyName}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Badge tone="solid" className="border border-white/20 bg-white/10">
                <ShieldCheck className="h-3 w-3" /> {EMPLOYER_STATUS_LABELS[data.employer.status]}
              </Badge>
              <span className="text-xs text-white/55">Recruitment at a glance</span>
            </div>
          </div>
          <Button variant="white" size="lg" onClick={() => goTab("post")}>
            <PlusCircle className="h-4 w-4" /> Post a job
          </Button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Published jobs" value={js.published ?? 0} icon={Briefcase} />
        <StatCard label="Awaiting review" value={(js.pending ?? 0) + (js.draft ?? 0)} icon={Hourglass} hint={`${js.draft ?? 0} drafts`} />
        <StatCard label="Applications" value={data.stats.totalApplications} icon={Users} />
        <StatCard label="Job views" value={data.stats.totalViews} icon={Eye} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="card p-6">
          <h3 className="font-bold">Hiring pipeline</h3>
          <div className="mt-4 space-y-3">
            {Object.entries(APPLICATION_STATUS_LABELS).map(([k, label]) => {
              const n = data.stats.applicationsByStatus[k] ?? 0;
              const max = Math.max(1, data.stats.totalApplications);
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
            <h3 className="font-bold">Recent applications</h3>
            <button className="link text-sm" onClick={() => goTab("applications")}>View all →</button>
          </div>
          <div className="mt-4 divide-y divide-navy/5">
            {data.recentApplications.map((a) => (
              <div key={a.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                  {a.seekerName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{a.seekerName}</div>
                  <div className="truncate text-xs text-navy/55">{a.jobTitle}</div>
                </div>
                <Badge tone={appTone(a.status)}>{APPLICATION_STATUS_LABELS[a.status]}</Badge>
                <span className="text-xs text-navy/40">{timeAgo(a.createdAt)}</span>
              </div>
            ))}
            {data.recentApplications.length === 0 && (
              <p className="py-8 text-center text-sm text-navy/50">Applications will appear here once candidates apply.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- My jobs ---------------------------------- */

function JobsTab({ onEdit, onNew, approved }: { onEdit: (j: EmployerJob) => void; onNew: () => void; approved: boolean }) {
  const [data, setData] = useState<JobsResponse | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<{ kind: "close" | "delete"; job: EmployerJob } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = useCallback(() => {
    api<JobsResponse>("/api/employer/jobs").then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function doConfirm() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === "close") {
        await api("/api/employer/jobs", { method: "PATCH", body: { id: confirm.job.id, action: "close" } });
        toast.push("success", "Job closed. No new applications will be accepted.");
      } else {
        await api(`/api/employer/jobs?id=${confirm.job.id}`, { method: "DELETE" });
        toast.push("success", "Job deleted.");
      }
      setConfirm(null);
      load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Action failed");
    } finally { setBusy(false); }
  }

  async function submitDraft(j: EmployerJob) {
    try {
      await api("/api/employer/jobs", { method: "PATCH", body: { id: j.id, action: "submit_draft" } });
      toast.push("success", "Submitted for admin review.");
      load();
    } catch (e) { toast.push("error", e instanceof Error ? e.message : "Failed"); }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={3} />;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">My job postings</h2>
        <Button onClick={onNew} disabled={!approved}><PlusCircle className="h-4 w-4" /> Post a job</Button>
      </div>
      {!approved && <Alert tone="info">Job posting unlocks once your company is approved.</Alert>}
      {data.jobs.length === 0 ? (
        <EmptyState icon={Briefcase} title="No jobs yet" body="Create your first vacancy — it goes live after a quick admin review."
          action={<Button onClick={onNew} disabled={!approved}><PlusCircle className="h-4 w-4" /> Post a job</Button>} />
      ) : (
        <div className="space-y-3">
          {data.jobs.map((j) => (
            <div key={j.id} className="card p-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{j.title}</span>
                    <Badge tone={jobTone(j.status)}>{JOB_STATUS_LABELS[j.status]}</Badge>
                    {j.isFeatured && <Badge tone="outline">Featured</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy/55">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {j.location}</span>
                    <span>{j.categoryName}</span>
                    <span>{labelFor(EMPLOYMENT_TYPES, j.employmentType)}</span>
                    <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" /> {j.views} views</span>
                    <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {j.applicationCount} applicants</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {fmtDate(j.createdAt)}</span>
                  </div>
                  {j.status === "rejected" && j.reviewNote && (
                    <p className="mt-2 rounded-lg bg-navy/5 px-3 py-1.5 text-xs text-navy/70">Reviewer: {j.reviewNote}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {j.status === "published" && <Link href={`/jobs/${j.slug}`} className="btn-ghost btn-sm">View</Link>}
                  {(j.status === "draft" || j.status === "rejected") && (
                    <Button size="sm" variant="outline" onClick={() => submitDraft(j)}>Submit for review</Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => onEdit(j)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  {j.status === "published" && (
                    <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: "close", job: j })}>Close</Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: "delete", job: j })} aria-label="Delete job">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmModal open={!!confirm} onClose={() => setConfirm(null)} onConfirm={doConfirm} loading={busy}
        title={confirm?.kind === "close" ? "Close this job?" : "Delete this job?"}
        body={confirm?.kind === "close"
          ? "The listing will stop accepting applications. Existing applications remain reviewable."
          : "This permanently removes the job. Jobs with applications cannot be deleted — close them instead."}
        confirmLabel={confirm?.kind === "close" ? "Close job" : "Delete"} />
    </div>
  );
}

/* --------------------------------- Job form ---------------------------------- */

const EMPTY_FORM = {
  title: "", categoryId: "" as number | "", location: "", employmentType: "full_time",
  experienceLevel: "mid", educationLevel: "any", salaryMin: "", salaryMax: "",
  skills: "", description: "", responsibilities: "", applicationInstructions: "", deadline: "",
};

function JobFormTab({ editJob, approved, onDone }: { editJob: EmployerJob | null; approved: boolean; onDone: () => void }) {
  const [form, setForm] = useState(() =>
    editJob
      ? {
          title: editJob.title, categoryId: editJob.categoryId as number | "", location: editJob.location,
          employmentType: editJob.employmentType, experienceLevel: editJob.experienceLevel,
          educationLevel: editJob.educationLevel,
          salaryMin: editJob.salaryMin?.toString() ?? "", salaryMax: editJob.salaryMax?.toString() ?? "",
          skills: editJob.skills, description: editJob.description,
          responsibilities: editJob.responsibilities, applicationInstructions: editJob.applicationInstructions,
          deadline: editJob.deadline ? editJob.deadline.slice(0, 10) : "",
        }
      : EMPTY_FORM
  );
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [saving, setSaving] = useState<"submit" | "draft" | null>(null);
  const toast = useToast();

  useEffect(() => {
    api<JobsResponse>("/api/employer/jobs").then((r) => {
      setCategories(r.categories);
      setForm((f) => ({ ...f, categoryId: f.categoryId || r.categories[0]?.id || "" }));
    }).catch(() => {});
  }, []);

  const set = (k: string, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e: FormEvent, asDraft: boolean) {
    e.preventDefault();
    if (form.categoryId === "") { toast.push("error", "Choose a category."); return; }
    setSaving(asDraft ? "draft" : "submit");
    const payload = {
      ...form,
      categoryId: Number(form.categoryId),
      salaryMin: form.salaryMin === "" ? null : Number(form.salaryMin),
      salaryMax: form.salaryMax === "" ? null : Number(form.salaryMax),
      deadline: form.deadline || null,
      draft: asDraft,
    };
    try {
      if (editJob) {
        const r = await api<{ status: string }>("/api/employer/jobs", { method: "PATCH", body: { id: editJob.id, ...payload } });
        toast.push("success", r.status === "pending" ? "Saved — submitted for admin re-review." : "Job updated.");
      } else {
        await api("/api/employer/jobs", { body: payload });
        toast.push("success", asDraft ? "Draft saved." : "Job submitted for admin review.");
      }
      onDone();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Save failed");
      setSaving(null);
    }
  }

  if (!approved) {
    return <Alert tone="info">Your company must be approved before posting jobs. Complete your company profile while you wait.</Alert>;
  }

  return (
    <form onSubmit={(e) => save(e, false)} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{editJob ? `Edit: ${editJob.title}` : "Post a new job"}</h2>
        {editJob && editJob.status === "published" && (
          <Badge tone="soft">Edits to live jobs go through re-review</Badge>
        )}
      </div>

      <div className="card space-y-4 p-6">
        <h3 className="font-bold">Role details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title" required><Input required value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Senior Accountant" /></Field>
          <Field label="Category" required>
            <Select required value={form.categoryId} onChange={(e) => set("categoryId", parseInt(e.target.value, 10))}>
              <option value="" disabled>Choose category…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Location" required><Input required value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Dar es Salaam (Hybrid)" /></Field>
          <Field label="Employment type" required>
            <Select value={form.employmentType} onChange={(e) => set("employmentType", e.target.value)}>
              {EMPLOYMENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Experience level" required>
            <Select value={form.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)}>
              {EXPERIENCE_LEVELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Education requirement" required>
            <Select value={form.educationLevel} onChange={(e) => set("educationLevel", e.target.value)}>
              {EDUCATION_LEVELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Salary min (TZS / month)"><Input type="number" min={0} value={form.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} placeholder="800000" /></Field>
          <Field label="Salary max (TZS / month)"><Input type="number" min={0} value={form.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} placeholder="1500000" /></Field>
          <Field label="Application deadline"><Input type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} /></Field>
          <Field label="Required skills (comma separated)"><Input value={form.skills} onChange={(e) => set("skills", e.target.value)} placeholder="IFRS, Excel, ERP systems" /></Field>
        </div>
      </div>

      <div className="card space-y-4 p-6">
        <h3 className="font-bold">Description</h3>
        <Field label="Job description" required hint="Min 30 characters. Shown publicly as a preview; members see everything.">
          <Textarea required minLength={30} rows={6} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="About the role, team and what success looks like…" />
        </Field>
        <Field label="Responsibilities">
          <Textarea rows={5} value={form.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} placeholder={"• Prepare monthly management accounts\n• Lead audits…"} />
        </Field>
        <Field label="Application instructions">
          <Textarea rows={3} value={form.applicationInstructions} onChange={(e) => set("applicationInstructions", e.target.value)} placeholder="Apply through KaziLink with an updated CV. Shortlisted candidates are contacted within 2 weeks." />
        </Field>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        {!editJob && (
          <Button variant="outline" type="button" onClick={(e) => save(e as unknown as FormEvent, true)} loading={saving === "draft"}>
            Save as draft
          </Button>
        )}
        <Button type="submit" loading={saving === "submit"}>
          <CheckCircle2 className="h-4 w-4" /> {editJob ? "Save & submit for review" : "Submit for admin review"}
        </Button>
      </div>
    </form>
  );
}

/* -------------------------------- Applications ------------------------------- */

function ApplicationsTab() {
  const [data, setData] = useState<AppsResponse | null>(null);
  const [error, setError] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (jobFilter) params.set("jobId", jobFilter);
    if (statusFilter) params.set("status", statusFilter);
    api<AppsResponse>(`/api/employer/applications?${params.toString()}`)
      .then(setData).catch((e) => setError(e.message));
  }, [jobFilter, statusFilter, reload]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock rows={3} />;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Applicants</h2>
        <div className="flex gap-2">
          <Select className="w-52" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>
            <option value="">All jobs</option>
            {data.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </Select>
          <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {Object.entries(APPLICATION_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
      </div>
      {data.applications.length === 0 ? (
        <EmptyState icon={Users} title="No applications found" body="Applications from paid members will appear here with downloadable CVs." />
      ) : (
        <div className="space-y-3">
          {data.applications.map((a) => (
            <ApplicationRow key={a.id} app={a} onChanged={() => setReload((r) => r + 1)} />
          ))}
        </div>
      )}
    </div>
  );
}

function ApplicationRow({ app, onChanged }: { app: EmployerApp; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(app.status === "submitted" ? "under_review" : app.status);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  async function update() {
    setSaving(true);
    try {
      await api("/api/employer/applications", { method: "PATCH", body: { id: app.id, status, statusNote: note } });
      toast.push("success", `Applicant moved to "${APPLICATION_STATUS_LABELS[status]}". They've been notified.`);
      onChanged();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Update failed");
    } finally { setSaving(false); }
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">
          {app.seeker.fullName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{app.seeker.fullName}</span>
            <Badge tone={appTone(app.status)}>{APPLICATION_STATUS_LABELS[app.status]}</Badge>
          </div>
          <div className="mt-0.5 text-xs text-navy/55">
            {app.seeker.headline || app.seeker.location} · applied for <strong>{app.jobTitle}</strong> · {timeAgo(app.createdAt)}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <a href={`/api/files/${app.cvFileId}`} className="btn-outline btn-sm" target="_blank" rel="noreferrer">
            <FileText className="h-3.5 w-3.5" /> CV
          </a>
          {app.coverFileId && (
            <a href={`/api/files/${app.coverFileId}`} className="btn-ghost btn-sm" target="_blank" rel="noreferrer">Cover letter</a>
          )}
          <Button size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? "Hide" : "Review"}</Button>
        </div>
      </div>
      {open && (
        <div className="fade-in mt-4 space-y-4 border-t border-navy/10 pt-4">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div><span className="text-navy/50">Email:</span> <strong>{app.seeker.email}</strong></div>
            <div><span className="text-navy/50">Phone:</span> <strong>{app.seeker.phone}</strong></div>
            <div><span className="text-navy/50">Location:</span> <strong>{app.seeker.location}</strong></div>
            <div><span className="text-navy/50">Skills:</span> <strong>{app.seeker.skills || "—"}</strong></div>
          </div>
          {app.seeker.summary && <p className="rounded-xl bg-navy/5 p-3 text-sm text-navy/75">{app.seeker.summary}</p>}
          {app.note && (
            <p className="rounded-xl border border-navy/10 p-3 text-sm text-navy/75"><strong>Candidate note:</strong> {app.note}</p>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Update status">
              <Select className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(APPLICATION_STATUS_LABELS).filter(([k]) => k !== "submitted").map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </Field>
            <div className="min-w-52 flex-1">
              <Field label="Note to applicant (optional)">
                <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Interview invite, feedback…" />
              </Field>
            </div>
            <Button onClick={update} loading={saving}>Update & notify</Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------- Company profile ------------------------------ */

function CompanyTab({ onStatus }: { onStatus: (s: string) => void }) {
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  useEffect(() => {
    api<{ employer: CompanyProfile }>("/api/employer?view=profile")
      .then((r) => { setProfile(r.employer); onStatus(r.employer.status); })
      .catch((e) => setError(e.message));
  }, [onStatus]);

  async function uploadLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("kind", "logo");
      form.append("file", file);
      const r = await api<{ file: { id: number } }>("/api/files", { form });
      setProfile({ ...profile, logoFileId: r.file.id });
      toast.push("success", "Logo uploaded. Save to apply.");
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Upload failed");
    } finally { setUploading(false); e.target.value = ""; }
  }

  async function save() {
    if (!profile) return;
    setSaving(true);
    try {
      const r = await api<{ resubmitted: boolean }>("/api/employer", { method: "PUT", body: profile });
      toast.push("success", r.resubmitted ? "Profile updated & resubmitted for verification." : "Company profile saved.");
      if (r.resubmitted) { setProfile({ ...profile, status: "pending" }); onStatus("pending"); }
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Save failed");
    } finally { setSaving(false); }
  }

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!profile) return <LoadingBlock rows={3} />;
  const set = (k: keyof CompanyProfile, v: string) => setProfile({ ...profile, [k]: v });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Company profile</h2>
        <Badge tone={profile.status === "approved" ? "solid" : "soft"}>
          <ShieldCheck className="h-3 w-3" /> {EMPLOYER_STATUS_LABELS[profile.status]}
        </Badge>
      </div>
      {profile.status === "rejected" && profile.reviewNote && (
        <Alert tone="error"><strong>Reviewer note:</strong> {profile.reviewNote} — saving changes resubmits your company for review.</Alert>
      )}
      <div className="card p-6">
        <div className="flex items-center gap-4">
          <CompanyMark name={profile.companyName} logoFileId={profile.logoFileId} size="h-16 w-16 text-xl" />
          <label className="btn-outline btn-sm cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading…" : "Upload logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading} onChange={uploadLogo} />
          </label>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Field label="Company name" required><Input value={profile.companyName} onChange={(e) => set("companyName", e.target.value)} /></Field>
          <Field label="Industry" required><Input value={profile.industry} onChange={(e) => set("industry", e.target.value)} /></Field>
          <Field label="Location" required><Input value={profile.location} onChange={(e) => set("location", e.target.value)} /></Field>
          <Field label="Phone" required><Input value={profile.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="Website"><Input value={profile.website} onChange={(e) => set("website", e.target.value)} placeholder="https://…" /></Field>
        </div>
        <div className="mt-4">
          <Field label="Company description" required hint="Shown on your job listings.">
            <Textarea rows={5} minLength={20} value={profile.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>
        <div className="mt-6 flex items-center justify-between">
          <p className="flex items-center gap-2 text-xs text-navy/50">
            <Globe className="h-3.5 w-3.5" /> Verified companies get a trust badge on every listing.
          </p>
          <Button onClick={save} loading={saving}><CheckCircle2 className="h-4 w-4" /> Save profile</Button>
        </div>
      </div>
    </div>
  );
}