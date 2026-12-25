"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Briefcase, CalendarClock, Clock, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "./ui";
import {
  salaryRange, salaryCompact, daysUntil, labelFor,
  EMPLOYMENT_TYPES, EXPERIENCE_LEVELS,
} from "@/lib/job-constants";
import { timeAgo } from "@/lib/client";
import type { ReactNode } from "react";

export type JobCardData = {
  slug: string;
  title: string;
  companyName: string;
  location: string;
  employmentType: string;
  experienceLevel?: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  publishedAt: string | Date | null;
  deadline?: string | Date | null;
  applicationCount?: number;
  isFeatured?: boolean;
  categoryName?: string;
  logoFileId?: number | null;
  description?: string;
};

/* Deterministic navy-gradient monograms — variety within the two-color rule. */
const TINTS = [
  "bg-gradient-to-br from-navy to-navy-deep",
  "bg-gradient-to-br from-navy-90 to-navy",
  "bg-gradient-to-br from-navy-75 to-navy-90",
];
function tintFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function CompanyMark({
  name,
  logoFileId,
  size = "h-11 w-11 text-sm",
}: {
  name: string;
  logoFileId?: number | null;
  size?: string;
}) {
  if (logoFileId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/files/${logoFileId}`}
        alt={`${name} logo`}
        loading="lazy"
        decoding="async"
        className={`${size} shrink-0 rounded-2xl border border-navy/10 object-cover shadow-[0_2px_10px_rgba(20,43,79,.08)]`}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className={`${size} ${tintFor(name)} flex shrink-0 items-center justify-center rounded-2xl font-display font-extrabold tracking-tight text-white shadow-[inset_0_1px_0_rgba(255,255,255,.18),0_2px_10px_rgba(20,43,79,.12)] ring-1 ring-navy/8`}
    >
      {initials}
    </span>
  );
}

function isNew(publishedAt: string | Date | null): boolean {
  if (!publishedAt) return false;
  const t = typeof publishedAt === "string" ? new Date(publishedAt) : publishedAt;
  return Date.now() - t.getTime() < 48 * 3600 * 1000;
}

/**
 * Horizontal listing row — the whole row is a click target; nested actions
 * stop propagation. Featured rows carry a navy accent rail.
 */
export function JobCard({ job, actions }: { job: JobCardData; actions?: ReactNode }) {
  const router = useRouter();
  const href = `/jobs/${job.slug}`;
  const salaryFull = salaryRange(job);
  const salaryShort = salaryCompact(job);
  const closesIn = daysUntil(job.deadline);
  const urgent = closesIn !== null && closesIn > 0 && closesIn <= 7;
  const applicants = job.applicationCount ?? 0;
  const typeLabel = labelFor(EMPLOYMENT_TYPES, job.employmentType);
  const levelLabel = job.experienceLevel ? labelFor(EXPERIENCE_LEVELS, job.experienceLevel) : null;

  return (
    <article
      role="link"
      tabIndex={0}
      aria-label={`${job.title} at ${job.companyName}`}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(href);
      }}
      className={`card card-hover group relative flex cursor-pointer flex-col gap-4 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy sm:p-5 sm:flex-row sm:items-start sm:gap-5 ${
        job.isFeatured ? "border-l-[3px] border-l-navy" : ""
      }`}
    >
      {!job.isFeatured && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-4 left-0 w-[3px] rounded-r-full bg-navy/0 transition-all duration-200 group-hover:bg-navy/70"
        />
      )}

      {/* Left: identity + details */}
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <CompanyMark name={job.companyName} logoFileId={job.logoFileId} size="h-12 w-12 text-sm sm:h-[52px] sm:w-[52px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {job.categoryName && (
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy/75">
                {job.categoryName}
              </span>
            )}
            {job.isFeatured && (
              <Badge tone="solid" className="shadow-[0_2px_8px_rgba(20,43,79,.18)]">
                <Sparkles className="h-3 w-3" /> Featured
              </Badge>
            )}
            {!job.isFeatured && isNew(job.publishedAt) && (
              <Badge tone="outline" className="border-navy/20 bg-navy-05/70 font-bold text-navy">
                New
              </Badge>
            )}
            {urgent && (
              <Badge tone="soft" className="font-bold text-navy">
                <CalendarClock className="h-3 w-3" /> Closes in {closesIn}d
              </Badge>
            )}
          </div>

          <Link
            href={href}
            onClick={(e) => e.stopPropagation()}
            className="mt-1.5 block min-w-0"
          >
            <h3 className="text-[18px] font-extrabold leading-snug tracking-tight text-navy decoration-navy/20 underline-offset-4 transition-colors group-hover:text-navy-90 group-hover:underline sm:text-[19px]">
              {job.title}
            </h3>
          </Link>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-navy/85">
            <span className="inline-flex items-center gap-1.5 font-semibold text-navy/80">
              <span className="truncate">{job.companyName}</span>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-navy/75" aria-label="Verified employer" />
            </span>
            <span className="text-navy/25" aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-navy/65" />
              {job.location}
            </span>
          </div>

          {job.description && (
            <p className="mt-2.5 hidden line-clamp-2 max-w-3xl text-[13px] leading-relaxed text-navy/80 lg:block">
              {job.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] font-medium text-navy/80" suppressHydrationWarning>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-navy/[0.04] px-2 py-1 text-navy/85 ring-1 ring-navy/[0.05]">
              <Briefcase className="h-3.5 w-3.5 text-navy/50" />
              {typeLabel}
            </span>
            {levelLabel && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-navy/[0.04] px-2 py-1 text-navy/85 ring-1 ring-navy/[0.05]">
                {levelLabel}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-navy/65" />
              {timeAgo(job.publishedAt)}
            </span>
            {applicants > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-navy/25" aria-hidden="true" />
                {applicants} applicant{applicants === 1 ? "" : "s"}
              </span>
            )}
            {closesIn !== null && closesIn > 7 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-navy/25" aria-hidden="true" />
                Closes in {closesIn}d
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right rail: salary + actions */}
      <div className="flex shrink-0 items-center justify-between gap-4 border-t border-navy/8 pt-3 sm:w-[210px] sm:flex-col sm:items-end sm:justify-between sm:self-stretch sm:border-t-0 sm:border-l sm:border-navy/8 sm:pl-5 sm:pt-0">
        <div className="sm:text-right">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-navy/65">Salary</div>
          {salaryShort ? (
            <>
              <div
                className="mt-1 whitespace-nowrap font-display text-[18px] font-extrabold tracking-tight text-navy"
                title={salaryFull ?? undefined}
              >
                {salaryShort}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-navy/75">per month</div>
            </>
          ) : (
            <div className="mt-1 text-sm font-semibold text-navy/85">Negotiable</div>
          )}
        </div>
        <div
          className="flex flex-wrap items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {actions}
          <Link
            href={href}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(20,43,79,.18)] transition-all duration-200 hover:-translate-y-px hover:bg-navy-90 hover:shadow-[0_10px_22px_rgba(20,43,79,.24)]"
          >
            View details
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}