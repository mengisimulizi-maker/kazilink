"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Briefcase, Check, ChevronDown, Loader2, MapPin, Search } from "lucide-react";
import { api } from "@/lib/client";
import { salaryCompact } from "@/lib/job-constants";

const CITIES = [
  "Arusha",
  "Babati",
  "Bagamoyo",
  "Bariadi",
  "Bukoba",
  "Chake Chake",
  "Dar es Salaam",
  "Dodoma",
  "Geita",
  "Iringa",
  "Kibaha",
  "Kigoma",
  "Kilimanjaro",
  "Lindi",
  "Mbeya",
  "Mköani",
  "Morogoro",
  "Moshi",
  "Mpanda",
  "Mtwara",
  "Musoma",
  "Mwanza",
  "Njombe",
  "Pemba",
  "Shinyanga",
  "Singida",
  "Songea",
  "Stone Town",
  "Sumbawanga",
  "Tabora",
  "Tanga",
  "Tunduma",
  "Wete",
  "Zanzibar",
];

type Suggestion = {
  slug: string;
  title: string;
  companyName: string;
  location: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
};

/**
 * Hero search with live typeahead and dropdown filters — progressive
 * enhancement over a plain GET form: without JS native selects still submit.
 */
export function HeroSearch({ categories }: { categories: { name: string; slug: string }[] }) {
  const [q, setQ] = useState("");
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [openMenu, setOpenMenu] = useState<"location" | "category" | null>(null);
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setSugs([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api<{ jobs: Suggestion[] }>(`/api/jobs?q=${encodeURIComponent(term)}&perPage=5`);
        setSugs(r.jobs);
        setOpen(true);
        setActive(-1);
      } catch {
        setSugs([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (formRef.current && !formRef.current.contains(e.target as Node)) {
        setOpen(false);
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      setOpenMenu(null);
      setActive(-1);
      return;
    }
    if (!open || sugs.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % sugs.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? sugs.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      window.location.href = `/jobs/${sugs[active].slug}`;
    }
  }

  function Dropdown({
    kind,
    label,
    placeholder,
    value,
    onChange,
    options,
    Icon,
  }: {
    kind: "location" | "category";
    label: string;
    placeholder: string;
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string }[];
    Icon: typeof MapPin;
  }) {
    const isOpen = openMenu === kind;
    return (
      <div className="relative flex flex-1 items-center gap-2 rounded-xl bg-navy-05 px-3 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-navy/20">
        <Icon className="h-4 w-4 shrink-0 text-navy/85" />
        <span className="hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-navy/85 sm:inline">{label}</span>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setOpenMenu(isOpen ? null : kind)}
          className="flex w-full min-w-0 items-center justify-between gap-2 py-3 text-left text-sm text-navy focus:outline-none"
        >
          <span className={`truncate ${value ? "font-medium" : "text-navy/85"}`}>{value || placeholder}</span>
          <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-navy/85 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div
            role="listbox"
            aria-label={placeholder}
            className="fade-in absolute left-0 right-0 top-full z-40 mt-2 max-h-64 overflow-y-auto rounded-xl border border-navy/10 bg-white py-1 shadow-[0_20px_50px_rgba(14,31,58,.35)]"
          >
            <button
              type="button"
              role="option"
              aria-selected={value === ""}
              onClick={() => { onChange(""); setOpenMenu(null); }}
              className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${value === "" ? "bg-navy-05 font-bold text-navy" : "text-navy/85 hover:bg-navy-05"}`}
            >
              <span>{placeholder}</span>
              {value === "" && <Check className="h-3.5 w-3.5 text-navy" />}
            </button>
            {options.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={value === o.value}
                onClick={() => { onChange(o.value); setOpenMenu(null); }}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${value === o.value ? "bg-navy-05 font-bold text-navy" : "text-navy/85 hover:bg-navy-05"}`}
              >
                <span>{o.label}</span>
                {value === o.value && <Check className="h-3.5 w-3.5 text-navy" />}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <form ref={formRef} action="/jobs" method="GET" className="mt-5 rounded-2xl border border-navy/5 bg-white p-2.5 shadow-[0_24px_60px_rgba(14,31,58,.5)]">
      {hydrated && (
        <>
          <input type="hidden" name="location" value={location} />
          <input type="hidden" name="category" value={category} />
        </>
      )}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
        <div className="relative flex-[1.3]" ref={boxRef}>
          <div className="flex h-full items-center gap-2 rounded-xl bg-navy-05 px-3 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-navy/20">
            <Search className="h-4 w-4 shrink-0 text-navy/85" />
            <label htmlFor="hero-q" className="hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-navy/85 sm:inline">What</label>
            <input
              id="hero-q"
              name="q"
              defaultValue=""
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKey}
              onFocus={() => { if (sugs.length > 0) setOpen(true); }}
              placeholder="Job title, skill or company"
              autoComplete="off"
              role="combobox"
              aria-expanded={open}
              aria-controls="hero-suggestions"
              aria-autocomplete="list"
              aria-label="Search jobs"
              className="w-full min-w-0 bg-transparent py-3 text-sm font-medium text-navy placeholder:text-navy/85 focus:outline-none"
            />
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-navy/85" aria-label="Searching" />
            ) : (
              <kbd className="hidden shrink-0 rounded-md border border-navy/15 bg-white px-1.5 py-0.5 text-[10px] font-bold text-navy/85 lg:block" aria-hidden>/</kbd>
            )}
          </div>

          {open && (
            <div
              id="hero-suggestions"
              role="listbox"
              aria-label="Job suggestions"
              className="fade-in absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-navy/10 bg-white shadow-[0_20px_50px_rgba(14,31,58,.35)]"
            >
              {sugs.length === 0 ? (
                <p className="px-4 py-3 text-sm text-navy/80">No matches — press Enter to search all jobs.</p>
              ) : (
                sugs.map((s, i) => (
                  <Link
                    key={s.slug}
                    href={`/jobs/${s.slug}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
                      i === active ? "bg-navy-05" : "hover:bg-navy-05"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-navy">{s.title}</span>
                      <span className="block truncate text-xs text-navy/80">{s.companyName} · {s.location}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-xs font-bold text-navy/85">
                      {salaryCompact(s) ?? ""}
                    </span>
                  </Link>
                ))
              )}
              <div className="border-t border-navy/5 bg-navy-05/60 px-4 py-1.5 text-[10px] font-medium text-navy/85">
                ↑↓ Navigate · Enter Open · Esc Close
              </div>
            </div>
          )}
        </div>

        {hydrated ? (
          <>
            <Dropdown
              kind="location"
              label="Where"
              placeholder="All cities"
              value={location}
              onChange={setLocation}
              options={CITIES.map((c) => ({ value: c, label: c }))}
              Icon={MapPin}
            />
            <Dropdown
              kind="category"
              label="Category"
              placeholder="All categories"
              value={category}
              onChange={setCategory}
              options={categories.map((c) => ({ value: c.slug, label: c.name }))}
              Icon={Briefcase}
            />
          </>
        ) : (
          <>
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-navy-05 px-3">
              <MapPin className="h-4 w-4 shrink-0 text-navy/85" />
              <label htmlFor="hero-location" className="hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-navy/85 sm:inline">Where</label>
              <select id="hero-location" name="location" defaultValue="" aria-label="Location" className="w-full min-w-0 bg-transparent py-3 text-sm text-navy focus:outline-none">
                <option value="">All cities</option>
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-navy-05 px-3">
              <Briefcase className="h-4 w-4 shrink-0 text-navy/85" />
              <label htmlFor="hero-category" className="hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-navy/85 sm:inline">Category</label>
              <select id="hero-category" name="category" defaultValue="" aria-label="Category" className="w-full min-w-0 bg-transparent py-3 text-sm text-navy focus:outline-none">
                <option value="">All categories</option>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
          </>
        )}

        <button type="submit" className="btn-primary btn-lg shrink-0 gap-2 px-6">
          <Search className="h-4 w-4" /> Search
        </button>
      </div>
    </form>
  );
}
