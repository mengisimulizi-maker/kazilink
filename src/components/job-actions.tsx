"use client";

import Link from "next/link";
import { useState, type ChangeEvent } from "react";
import { Bookmark, BookmarkCheck, FileText, Lock, Send, Share2, Upload } from "lucide-react";
import { Button, Field, Modal, Select, Spinner, Textarea, useToast } from "./ui";
import { api } from "@/lib/client";

export function SaveButton({
  jobId,
  initialSaved,
  onChange,
}: {
  jobId: number;
  initialSaved: boolean;
  onChange?: (saved: boolean) => void;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function toggle() {
    // Optimistic update: reflect the new state instantly, roll back on failure.
    const next = !saved;
    setSaved(next);
    onChange?.(next);
    setBusy(true);
    try {
      const res = await api<{ saved: boolean }>("/api/seeker/actions", {
        body: { action: next ? "save" : "unsave", jobId },
      });
      if (res.saved !== next) {
        setSaved(res.saved);
        onChange?.(res.saved);
      }
      toast.push("success", res.saved ? "Job saved to your list." : "Removed from saved jobs.");
    } catch (e) {
      setSaved(!next);
      onChange?.(!next);
      toast.push("error", e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      onClick={toggle}
      disabled={busy}
      className="btn-ghost btn-sm"
      aria-label={saved ? "Unsave job" : "Save job"}
      aria-pressed={saved}
      title={saved ? "Unsave job" : "Save job"}
    >
      <span key={String(saved)} className="pop inline-flex">
        {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      </span>
    </button>
  );
}

export function ShareButton({ title, slug }: { title: string; slug: string }) {
  const toast = useToast();
  async function share() {
    const url = `${window.location.origin}/jobs/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} — KaziLink`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.push("success", "Job link copied to clipboard.");
      }
    } catch {
      /* user cancelled share */
    }
  }
  return (
    <button onClick={share} className="btn-ghost btn-sm" aria-label="Share job" title="Share job">
      <Share2 className="h-4 w-4" />
    </button>
  );
}

type FileMeta = { id: number; originalName: string; kind: string };

export function ApplyButton({
  jobId,
  jobTitle,
  member,
  applied,
  onApplied,
  big,
}: {
  jobId: number;
  jobTitle: string;
  member: boolean;
  applied: boolean;
  onApplied?: () => void;
  big?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [cvs, setCvs] = useState<FileMeta[]>([]);
  const [cvFileId, setCvFileId] = useState<number | "">("");
  const [coverFileId, setCoverFileId] = useState<number | null>(null);
  const [coverName, setCoverName] = useState("");
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  if (!member) {
    return (
      <Link href="/dashboard?tab=membership" className={`btn-primary ${big ? "btn-lg" : "btn-md"}`}>
        <Lock className="h-4 w-4" /> Unlock to apply
      </Link>
    );
  }
  if (applied) {
    return (
      <Button variant="outline" size={big ? "lg" : "md"} disabled>
        <FileText className="h-4 w-4" /> Applied ✓
      </Button>
    );
  }

  async function openModal() {
    setOpen(true);
    setLoadingFiles(true);
    try {
      const res = await api<{ files: FileMeta[] }>("/api/files?kind=cv");
      setCvs(res.files);
      if (res.files[0]) setCvFileId(res.files[0].id);
    } catch {
      setCvs([]);
    } finally {
      setLoadingFiles(false);
    }
  }

  async function upload(e: ChangeEvent<HTMLInputElement>, kind: "cv" | "cover") {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      const res = await api<{ file: FileMeta }>("/api/files", { form });
      if (kind === "cv") {
        setCvs((c) => [res.file, ...c]);
        setCvFileId(res.file.id);
      } else {
        setCoverFileId(res.file.id);
        setCoverName(res.file.originalName);
      }
      toast.push("success", `${file.name} uploaded.`);
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function submit() {
    if (cvFileId === "") {
      toast.push("error", "Select or upload your CV first.");
      return;
    }
    setSubmitting(true);
    try {
      await api("/api/seeker/actions", {
        body: { action: "apply", jobId, cvFileId, coverFileId, note },
      });
      toast.push("success", "Application submitted! Track it under Applications.");
      setOpen(false);
      onApplied?.();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Could not apply");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button size={big ? "lg" : "md"} onClick={openModal}>
        <Send className="h-4 w-4" /> Apply now
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Apply: ${jobTitle}`} wide>
        <div className="space-y-4">
          {loadingFiles ? (
            <div className="flex justify-center py-8"><Spinner className="h-6 w-6 text-navy" /></div>
          ) : (
            <>
              <Field label="Your CV (PDF, max 5MB)" required>
                {cvs.length > 0 ? (
                  <Select value={cvFileId} onChange={(e) => setCvFileId(parseInt(e.target.value, 10))}>
                    {cvs.map((f) => (
                      <option key={f.id} value={f.id}>{f.originalName}</option>
                    ))}
                  </Select>
                ) : (
                  <p className="rounded-xl border border-dashed border-navy/25 bg-navy-05 px-4 py-3 text-sm text-navy/60">
                    No CV uploaded yet — upload one below.
                  </p>
                )}
              </Field>
              <label className="btn-outline btn-sm cursor-pointer">
                <Upload className="h-4 w-4" /> {uploading ? "Uploading…" : "Upload new CV"}
                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => upload(e, "cv")} disabled={uploading} />
              </label>

              <Field label="Cover letter (optional, PDF)">
                {coverFileId ? (
                  <p className="chip"><FileText className="h-3 w-3" /> {coverName}</p>
                ) : (
                  <label className="btn-outline btn-sm cursor-pointer">
                    <Upload className="h-4 w-4" /> Upload cover letter
                    <input type="file" accept="application/pdf" className="hidden" onChange={(e) => upload(e, "cover")} disabled={uploading} />
                  </label>
                )}
              </Field>

              <Field label="Note to employer (optional)">
                <Textarea rows={4} maxLength={3000} value={note} onChange={(e) => setNote(e.target.value)}
                  placeholder="Briefly explain why you are a great fit…" />
              </Field>
              <div className="flex justify-end gap-2 border-t border-navy/10 pt-4">
                <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={submit} loading={submitting} disabled={uploading}>
                  <Send className="h-4 w-4" /> Submit application
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}