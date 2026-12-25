import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";

export default function JobNotFound() {
  return (
    <div className="container-x flex justify-center py-14">
      <div className="card w-full max-w-md p-7 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-navy/5">
          <SearchX className="h-7 w-7 text-navy/50" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">Job not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-navy/85">
          This vacancy may have been filled, closed, or removed by the employer.
          Hundreds of other verified opportunities are waiting.
        </p>
        <div className="mt-7 flex flex-col gap-2.5">
          <Link href="/jobs" className="btn-primary btn-md w-full">
            Browse open jobs <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/" className="btn-outline btn-md w-full">Back to homepage</Link>
        </div>
      </div>
    </div>
  );
}