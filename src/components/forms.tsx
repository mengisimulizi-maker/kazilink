"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Briefcase, Building2, CheckCircle2, MailCheck } from "lucide-react";
import { Alert, Button, Field, Input, Spinner, Textarea, useToast } from "./ui";
import { api } from "@/lib/client";

/* --------------------------------- Login ---------------------------------- */

export function LoginForm() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api<{ redirect: string }>("/api/auth/login", { body: form });
      toast.push("success", "Welcome back!");
      window.location.href = res.redirect;
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Login failed");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email address" required>
        <Input type="email" required autoComplete="email" value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
      </Field>
      <Field label="Password" required>
        <Input type="password" required autoComplete="current-password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-xs font-medium text-navy/85 hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" loading={loading} className="w-full">
        Sign in <ArrowRight className="h-4 w-4" />
      </Button>
      <p className="text-center text-sm text-navy/85">
        New here?{" "}
        <Link href="/register" className="link">Create a free account</Link>
      </p>
    </form>
  );
}

/* -------------------------------- Register --------------------------------- */

export function RegisterForm({ initialRole }: { initialRole: "seeker" | "employer" }) {
  const toast = useToast();
  const [role, setRole] = useState<"seeker" | "employer">(initialRole);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ redirect: string; devVerificationUrl?: string } | null>(null);
  const [form, setForm] = useState({
    fullName: "", email: "", phone: "", location: "", password: "", confirmPassword: "",
    companyName: "", industry: "", companyDescription: "", website: "",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.push("error", "Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await api<{ redirect: string; devVerificationUrl?: string }>(
        "/api/auth/register",
        { body: { ...form, role } }
      );
      setDone(res);
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy/5">
          <MailCheck className="h-6 w-6 text-navy" />
        </div>
        <h3 className="text-lg font-bold">Account created 🎉</h3>
        <p className="text-sm text-navy/80">
          We sent a verification link to <strong>{form.email}</strong>. Verify your email to
          secure your account{role === "seeker" ? " and enable payments" : ""}.
        </p>
        {done.devVerificationUrl && (
          <Alert tone="info">
            <strong>Preview environment:</strong> email delivery is simulated here. Your secure
            verification link:{" "}
            <a className="link" href={done.devVerificationUrl}>Verify my email →</a>
          </Alert>
        )}
        <Button className="w-full" onClick={() => (window.location.href = done.redirect)}>
          Continue to my dashboard <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
        {(
          [
            { id: "seeker", label: "Job seeker", desc: "Find verified jobs", Icon: Briefcase },
            { id: "employer", label: "Employer", desc: "Hire talent", Icon: Building2 },
          ] as const
        ).map(({ id, label, desc, Icon }) => (
          <button
            type="button"
            key={id}
            role="radio"
            aria-checked={role === id}
            onClick={() => setRole(id)}
            className={`rounded-xl border p-4 text-left transition-all ${
              role === id ? "border-navy bg-navy text-white shadow-md" : "border-navy/20 bg-white hover:border-navy/50"
            }`}
          >
            <Icon className="h-5 w-5" />
            <div className="mt-2 text-sm font-bold">{label}</div>
            <div className={`text-xs ${role === id ? "text-white/85" : "text-navy/85"}`}>{desc}</div>
          </button>
        ))}
      </div>

      <Field label={role === "employer" ? "Contact person name" : "Full name"} required>
        <Input required value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Amina Juma" autoComplete="name" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email address" required>
          <Input type="email" required value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Phone number" required>
          <Input required value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+255 7XX XXX XXX" autoComplete="tel" />
        </Field>
      </div>
      <Field label="Location" required>
        <Input required value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Dar es Salaam, Tanzania" />
      </Field>

      {role === "employer" && (
        <div className="space-y-4 rounded-xl border border-navy/15 bg-navy-05 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-navy/85">Company details</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company name" required>
              <Input required value={form.companyName} onChange={(e) => set("companyName", e.target.value)} placeholder="Acme Logistics Ltd" />
            </Field>
            <Field label="Industry" required>
              <Input required value={form.industry} onChange={(e) => set("industry", e.target.value)} placeholder="Transport & Logistics" />
            </Field>
          </div>
          <Field label="Company description" required hint="Shown to candidates once your company is verified.">
            <Textarea required minLength={20} value={form.companyDescription} onChange={(e) => set("companyDescription", e.target.value)} placeholder="What your company does, size, values…" />
          </Field>
          <Field label="Website (optional)">
            <Input value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://example.co.tz" />
          </Field>
          <Alert tone="info">Employer accounts are reviewed by our team before job posting is enabled.</Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" required hint="Min 8 characters, letters + numbers.">
          <Input type="password" required minLength={8} value={form.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" required>
          <Input type="password" required value={form.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} autoComplete="new-password" />
        </Field>
      </div>
      <Button type="submit" loading={loading} className="w-full">
        Create {role === "employer" ? "employer" : "free"} account <ArrowRight className="h-4 w-4" />
      </Button>
      <p className="text-center text-xs text-navy/85">
        By registering you agree to our <Link className="link" href="/terms">Terms</Link> and{" "}
        <Link className="link" href="/privacy">Privacy Policy</Link>.
      </p>
    </form>
  );
}

/* ----------------------------- Forgot / Reset ------------------------------ */

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ devResetUrl?: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api<{ devResetUrl?: string }>("/api/auth/password", {
        body: { action: "forgot", email },
      });
      setDone(res);
    } catch {
      setDone({});
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-navy" />
        <p className="text-sm text-navy/85">
          If an account exists for <strong>{email}</strong>, a reset link is on its way. It expires in 1 hour.
        </p>
        {done.devResetUrl && (
          <Alert tone="info">
            <strong>Preview environment:</strong> email delivery is simulated here. Your secure
            reset link:{" "}
            <a className="link" href={done.devResetUrl}>Reset my password →</a>
          </Alert>
        )}
        <Link href="/login" className="link text-sm">Back to sign in</Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email address" required>
        <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Field>
      <Button type="submit" loading={loading} className="w-full">Send reset link</Button>
      <p className="text-center text-sm text-navy/85">
        Remembered it? <Link href="/login" className="link">Sign in</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ password: "", confirmPassword: "" });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.push("error", "Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await api("/api/auth/password", { body: { action: "reset", token, ...form } });
      setDone(true);
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-navy" />
        <p className="text-sm text-navy/85">Password updated. All previous sessions were signed out for security.</p>
        <Link href="/login" className="btn-primary btn-md w-full">Sign in with new password</Link>
      </div>
    );
  }
  if (!token) {
    return <Alert tone="error">This reset link is missing its token. <Link className="underline" href="/forgot-password">Request a new one</Link>.</Alert>;
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="New password" required hint="Min 8 characters, letters + numbers.">
        <Input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </Field>
      <Field label="Confirm new password" required>
        <Input type="password" required value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
      </Field>
      <Button type="submit" loading={loading} className="w-full">Set new password</Button>
    </form>
  );
}

/* ------------------------------ Verify email ------------------------------- */

export function VerifyEmailClient({ token }: { token: string }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");
  const [resending, setResending] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const ran = useRef(false);
  const toast = useToast();

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) {
      setState("error");
      setMessage("No verification token found in the link.");
      return;
    }
    api("/api/auth/verify", { body: { token } })
      .then(() => setState("ok"))
      .catch((e) => {
        setState("error");
        setMessage(e instanceof Error ? e.message : "Verification failed.");
      });
  }, [token]);

  async function resend() {
    setResending(true);
    try {
      const res = await api<{ devVerificationUrl?: string; alreadyVerified?: boolean }>("/api/auth/verify", {
        body: { resend: true },
      });
      if (res.alreadyVerified) {
        setState("ok");
      } else if (res.devVerificationUrl) {
        setDevUrl(res.devVerificationUrl);
        toast.push("info", "New verification link created (development mode).");
      } else {
        toast.push("success", "Verification email sent. Check your inbox.");
      }
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Sign in first to resend verification.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-4 text-center">
      {state === "loading" && (
        <>
          <Spinner className="mx-auto h-8 w-8 text-navy" />
          <p className="text-sm text-navy/85">Verifying your email…</p>
        </>
      )}
      {state === "ok" && (
        <>
          <CheckCircle2 className="mx-auto h-10 w-10 text-navy" />
          <h3 className="font-bold">Email verified</h3>
          <p className="text-sm text-navy/80">Your account is secured. You can now use every feature.</p>
          <Link href="/dashboard" className="btn-primary btn-md w-full">Go to my dashboard</Link>
        </>
      )}
      {state === "error" && (
        <>
          <Alert tone="error">{message}</Alert>
          {devUrl && (
            <Alert tone="info">
              Preview environment — secure link: <a className="link" href={devUrl}>Verify now →</a>
            </Alert>
          )}
          <div className="flex flex-col gap-2">
            <Button variant="outline" onClick={resend} loading={resending}>Resend verification email</Button>
            <Link href="/login" className="link text-sm">Sign in</Link>
          </div>
        </>
      )}
    </div>
  );
}

/* --------------------------------- Contact --------------------------------- */

export function ContactForm() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api("/api/contact", { body: form });
      setSent(true);
      toast.push("success", "Message sent. We reply within 1 business day.");
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Could not send message");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="card p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-navy" />
        <h3 className="mt-3 font-bold">Message received</h3>
        <p className="mt-1 text-sm text-navy/85">Our support team will get back to you shortly.</p>
        <Button variant="outline" className="mt-5" onClick={() => { setSent(false); setForm({ name: "", email: "", subject: "", message: "" }); }}>
          Send another message
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" required>
          <Input required value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Email" required>
          <Input type="email" required value={form.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
      </div>
      <Field label="Subject" required>
        <Input required value={form.subject} onChange={(e) => set("subject", e.target.value)} placeholder="Payment question, employer verification…" />
      </Field>
      <Field label="Message" required>
        <Textarea required minLength={10} rows={5} value={form.message} onChange={(e) => set("message", e.target.value)} />
      </Field>
      <Button type="submit" loading={loading}>Send message</Button>
    </form>
  );
}

