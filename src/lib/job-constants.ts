// Pure constants & formatters — safe for both server and client bundles.

export const EMPLOYMENT_TYPES = [
  { id: "full_time", label: "Full-time" },
  { id: "part_time", label: "Part-time" },
  { id: "contract", label: "Contract" },
  { id: "internship", label: "Internship" },
  { id: "temporary", label: "Temporary" },
  { id: "remote", label: "Remote" },
] as const;

export const EXPERIENCE_LEVELS = [
  { id: "entry", label: "Entry level" },
  { id: "mid", label: "Mid level" },
  { id: "senior", label: "Senior" },
  { id: "executive", label: "Executive" },
] as const;

export const EDUCATION_LEVELS = [
  { id: "any", label: "Any education" },
  { id: "certificate", label: "Certificate" },
  { id: "diploma", label: "Diploma" },
  { id: "degree", label: "Bachelor's degree" },
  { id: "masters", label: "Master's degree" },
  { id: "phd", label: "PhD" },
] as const;

export function labelFor(list: readonly { id: string; label: string }[], id: string): string {
  return list.find((x) => x.id === id)?.label ?? id;
}

export function salaryRange(j: { salaryMin: number | null; salaryMax: number | null; currency: string }): string | null {
  if (!j.salaryMin && !j.salaryMax) return null;
  const fmt = (n: number) => n.toLocaleString("en-US");
  if (j.salaryMin && j.salaryMax) return `${j.currency} ${fmt(j.salaryMin)} – ${fmt(j.salaryMax)}`;
  if (j.salaryMin) return `From ${j.currency} ${fmt(j.salaryMin)}`;
  return `Up to ${j.currency} ${fmt(j.salaryMax!)}`;
}

export function excerptOf(text: string, len = 170): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > len ? clean.slice(0, len).trimEnd() + "…" : clean;
}

/** Compact salary for tight spaces: "TZS 1.8M – 2.6M". Full range via salaryRange. */
export function salaryCompact(j: { salaryMin: number | null; salaryMax: number | null; currency: string }): string | null {
  if (!j.salaryMin && !j.salaryMax) return null;
  const fmt = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  if (j.salaryMin && j.salaryMax) return `${j.currency} ${fmt.format(j.salaryMin)} – ${fmt.format(j.salaryMax)}`;
  if (j.salaryMin) return `${j.currency} ${fmt.format(j.salaryMin)}+`;
  return `Up to ${j.currency} ${fmt.format(j.salaryMax!)}`;
}

/** Whole days until a deadline (negative = past). Null when open-ended. */
export function daysUntil(deadline: string | Date | null | undefined): number | null {
  if (!deadline) return null;
  const t = typeof deadline === "string" ? new Date(deadline) : deadline;
  return Math.ceil((t.getTime() - Date.now()) / 86400000);
}

export type EmploymentTypeId = (typeof EMPLOYMENT_TYPES)[number]["id"];
export type ExperienceLevelId = (typeof EXPERIENCE_LEVELS)[number]["id"];
export type EducationLevelId = (typeof EDUCATION_LEVELS)[number]["id"];