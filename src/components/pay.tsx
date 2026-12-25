"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, Lock, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { Alert, Button, Logo, Spinner, useToast } from "./ui";
import { api, money, fmtDate } from "@/lib/client";
import { METHOD_LABELS } from "@/lib/status-labels";

type PaymentInfo = {
  reference: string;
  amount: number;
  currency: string;
  method: string;
  provider: string;
  status: string;
  failureReason: string;
  phone: string;
  createdAt: string;
  verifiedAt: string | null;
  checkoutUrl: string | null;
};

export function SandboxCheckout({ reference }: { reference: string }) {
  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"success" | "failed" | null>(null);
  const toast = useToast();

  useEffect(() => {
    api<{ payment: PaymentInfo }>(`/api/payments/${reference}`)
      .then((r) => setPayment(r.payment))
      .catch((e) => setError(e instanceof Error ? e.message : "Payment not found"));
  }, [reference]);

  async function complete(outcome: "success" | "failed") {
    setBusy(outcome);
    try {
      await api("/api/payments/sandbox", { body: { reference, outcome } });
      window.location.href = `/payment/result?ref=${reference}`;
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Could not process the payment");
      setBusy(null);
    }
  }

  return (
    <div className="container-x flex justify-center py-14">
      <div className="w-full max-w-lg">
        <div className="card overflow-hidden">
          <div className="hero-grid relative flex items-center justify-between bg-navy px-6 py-5 text-white">
            <Logo light />
            <span className="badge border border-white/25 bg-white/10 text-white">Test mode</span>
          </div>
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-lg font-extrabold tracking-tight">Secure checkout</h1>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-navy/50">
                <Lock className="h-3.5 w-3.5" /> KaziLink Payments
              </span>
            </div>
            <p className="mt-1 text-xs text-navy/50">
              Sandbox environment — transactions are simulated and no money moves.
            </p>

            {error && <div className="mt-4"><Alert tone="error">{error}</Alert></div>}
            {!payment && !error && (
              <div className="flex justify-center py-10"><Spinner className="h-7 w-7 text-navy" /></div>
            )}
            {payment && (
              <>
                <dl className="mt-6 space-y-3 rounded-xl border border-navy/10 bg-navy-05 p-5 text-sm">
                  <div className="flex justify-between"><dt className="text-navy/55">Item</dt><dd className="font-semibold">Lifetime job access</dd></div>
                  <div className="flex justify-between"><dt className="text-navy/55">Method</dt><dd className="font-semibold">{METHOD_LABELS[payment.method] ?? payment.method}</dd></div>
                  <div className="flex justify-between"><dt className="text-navy/55">Paying phone</dt><dd className="font-semibold">{payment.phone}</dd></div>
                  <div className="flex justify-between"><dt className="text-navy/55">Reference</dt><dd className="font-mono text-xs font-semibold">{payment.reference}</dd></div>
                  <div className="flex justify-between border-t border-navy/10 pt-3"><dt className="font-bold">Total due</dt><dd className="font-display text-xl font-extrabold">{money(payment.amount, payment.currency)}</dd></div>
                </dl>
                {payment.status === "pending" ? (
                  <div className="mt-6 space-y-3">
                    <Button className="w-full" size="lg" loading={busy === "success"} disabled={!!busy} onClick={() => complete("success")}>
                      <CheckCircle2 className="h-4 w-4" /> Approve payment
                    </Button>
                    <Button variant="outline" className="w-full" loading={busy === "failed"} disabled={!!busy} onClick={() => complete("failed")}>
                      <XCircle className="h-4 w-4" /> Decline payment
                    </Button>
                  </div>
                ) : (
                  <div className="mt-6">
                    <Alert tone={payment.status === "success" ? "success" : "error"}>
                      This payment is already <strong>{payment.status}</strong>.
                    </Alert>
                    <Link href={`/payment/result?ref=${reference}`} className="btn-primary btn-md mt-4 w-full">
                      View payment receipt
                    </Link>
                  </div>
                )}
              </>
            )}
            <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] font-medium text-navy/45">
              <ShieldCheck className="h-3.5 w-3.5" /> Verified server-side before access activates
            </p>
            <Link href="/dashboard?tab=membership" className="mt-4 flex items-center justify-center gap-1.5 text-sm text-navy/60 hover:underline">
              <ArrowLeft className="h-4 w-4" /> Back to membership
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PaymentResult({ reference }: { reference: string }) {
  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [error, setError] = useState("");
  const ticksRef = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ payment: PaymentInfo }>(`/api/payments/${reference}`);
      setPayment(r.payment);
      return r.payment.status;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment not found");
      return "error";
    }
  }, [reference]);

  useEffect(() => {
    let active = true;
    load();
    timer.current = setInterval(async () => {
      const status = await load();
      if (!active) return;
      ticksRef.current += 1;
      // Stop on a final status, on error, or after ~100s of polling.
      if (status !== "pending" || ticksRef.current > 40) {
        if (timer.current) clearInterval(timer.current);
      }
    }, 2500);
    return () => {
      active = false;
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  return (
    <div className="container-x flex justify-center py-16">
      <div className="card w-full max-w-md p-8 text-center">
        {error && <Alert tone="error">{error}</Alert>}
        {!payment && !error && <Spinner className="mx-auto h-8 w-8 text-navy" />}
        {payment && payment.status === "pending" && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-navy" />
            <h1 className="mt-4 text-xl font-bold">Waiting for confirmation…</h1>
            <p className="mt-2 text-sm text-navy/60">
              {payment.provider === "azampay"
                ? "Check your phone and approve the payment prompt with your PIN. This page updates automatically once the gateway confirms."
                : "Awaiting confirmation from the payment provider. This page updates automatically."}
            </p>
            <p className="mt-4 font-mono text-xs text-navy/50">{payment.reference}</p>
            {payment.checkoutUrl && (
              <Link href={payment.checkoutUrl} className="btn-outline btn-md mt-6 w-full">
                <Smartphone className="h-4 w-4" /> Continue to checkout
              </Link>
            )}
          </>
        )}
        {payment && payment.status === "success" && (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-navy">
              <CheckCircle2 className="h-8 w-8 text-white" />
            </span>
            <h1 className="mt-5 text-2xl font-bold">Payment verified 🎉</h1>
            <p className="mt-2 text-sm text-navy/60">
              {money(payment.amount, payment.currency)} confirmed on {fmtDate(payment.verifiedAt ?? payment.createdAt)}.
              Your <strong>lifetime access</strong> is active.
            </p>
            <p className="mt-3 font-mono text-xs text-navy/50">{payment.reference}</p>
            <Link href="/dashboard?tab=jobs" className="btn-primary btn-lg mt-6 w-full">
              Browse verified jobs
            </Link>
            <Link href="/dashboard?tab=membership" className="mt-3 block text-sm text-navy/60 hover:underline">
              View receipt & payment history
            </Link>
          </>
        )}
        {payment && (payment.status === "failed" || payment.status === "cancelled") && (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-navy">
              <XCircle className="h-8 w-8 text-navy" />
            </span>
            <h1 className="mt-5 text-2xl font-bold">Payment {payment.status}</h1>
            <p className="mt-2 text-sm text-navy/60">
              {payment.failureReason || "The transaction did not complete."} You have not been
              charged, and you can try again anytime.
            </p>
            <p className="mt-3 font-mono text-xs text-navy/50">{payment.reference}</p>
            <Link href="/dashboard?tab=membership" className="btn-primary btn-lg mt-6 w-full">
              Try again
            </Link>
          </>
        )}
      </div>
    </div>
  );
}