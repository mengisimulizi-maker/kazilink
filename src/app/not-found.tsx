import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="hero-grid flex min-h-screen items-center justify-center bg-navy px-4 text-white">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="inline-block" aria-label="KaziLink home">
          <Logo light />
        </Link>
        <div className="mt-8 rounded-3xl border border-white/15 bg-white/6 p-10 backdrop-blur-md">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
            <Compass className="h-7 w-7" />
          </span>
          <p className="mt-5 font-display text-6xl font-extrabold tracking-tight">404</p>
          <h1 className="mt-2 text-xl font-bold">This page took a different career path</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/60">
            The page you&apos;re looking for doesn&apos;t exist or has moved.
            Let&apos;s get you back to the opportunities.
          </p>
          <div className="mt-7 flex flex-col gap-2.5">
            <Link href="/jobs" className="btn-white btn-md w-full">
              Browse verified jobs <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/" className="btn-md btn w-full border border-white/30 text-white hover:bg-white/10">
              Back to homepage
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}