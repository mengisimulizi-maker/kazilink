import { cookies } from "next/headers";
import { cache } from "react";
import {
  createHash,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { sessions, users, employers, memberships, loginAttempts } from "@/db/schema";
import { and, eq, gt, sql } from "drizzle-orm";

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;

export const SESSION_COOKIE = "kazi_session";
export const CSRF_COOKIE = "kazi_csrf";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/* ------------------------------ Password hashing ----------------------------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const key = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

/* --------------------------------- API errors -------------------------------- */

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Drizzle may wrap driver errors — unwrap to find the PostgreSQL code. */
export function pgCode(e: unknown): string | undefined {
  let cur = e as { code?: string; cause?: unknown } | null;
  for (let i = 0; i < 4 && cur; i++) {
    if (typeof cur.code === "string") return cur.code;
    cur = cur.cause as typeof cur;
  }
  return undefined;
}

export function withErrors<A extends unknown[]>(
  fn: (req: NextRequest, ...args: A) => Promise<Response>
) {
  return async (req: NextRequest, ...args: A): Promise<Response> => {
    try {
      return await fn(req, ...args);
    } catch (e) {
      if (e instanceof ApiError) {
        return Response.json({ error: e.message }, { status: e.status });
      }
      if (pgCode(e) === "23505") {
        return Response.json({ error: "That record already exists." }, { status: 409 });
      }
      console.error("[api-error]", e);
      return Response.json(
        { error: "Something went wrong. Please try again." },
        { status: 500 }
      );
    }
  };
}

/* ---------------------------------- Sessions --------------------------------- */

export async function createSession(
  userId: number,
  meta?: { ip?: string; userAgent?: string }
): Promise<string> {
  const token = randomToken();
  const csrf = randomToken(24);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    tokenHash: sha256(token),
    userId,
    csrf,
    expiresAt,
    ip: meta?.ip ?? "",
    userAgent: (meta?.userAgent ?? "").slice(0, 300),
  });
  const jar = await cookies();
  // Embedded previews run the app inside a cross-site iframe (arena.ai panels),
  // where SameSite=Lax cookies are withheld. COOKIE_SAMESITE=none (+Secure)
  // enables sessions there; standalone deployments keep the stricter Lax default.
  const envSame = process.env.COOKIE_SAMESITE;
  const sameSite: "lax" | "none" | "strict" =
    envSame === "none" || envSame === "strict" ? envSame : "lax";
  const secure = process.env.NODE_ENV === "production" || sameSite === "none";
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite,
    secure,
    path: "/",
    expires: expiresAt,
  });
  jar.set(CSRF_COOKIE, csrf, {
    httpOnly: false,
    sameSite,
    secure,
    path: "/",
    expires: expiresAt,
  });
  return csrf;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
  jar.delete(CSRF_COOKIE);
}

export type SessionUser = {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: "seeker" | "employer" | "admin";
  location: string;
  isActive: boolean;
  emailVerified: boolean;
  csrf: string;
  membershipActive: boolean;
  employer: { id: number; companyName: string; status: string } | null;
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const rows = await db
      .select({ csrf: sessions.csrf, u: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date()))
      )
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const u = row.u;
    let employer: SessionUser["employer"] = null;
    if (u.role === "employer") {
      const er = await db
        .select({ id: employers.id, companyName: employers.companyName, status: employers.status })
        .from(employers)
        .where(eq(employers.userId, u.id))
        .limit(1);
      employer = er[0] ?? null;
    }
    let membershipActive = false;
    if (u.role === "seeker") {
      const mr = await db
        .select({ id: memberships.id })
        .from(memberships)
        .where(and(eq(memberships.userId, u.id), eq(memberships.status, "active")))
        .limit(1);
      membershipActive = mr.length > 0;
    }
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role,
      location: u.location,
      isActive: u.isActive,
      emailVerified: !!u.emailVerifiedAt,
      csrf: row.csrf,
      membershipActive,
      employer,
    };
  } catch (err) {
    console.warn("[auth] DB unavailable, treating as signed out:", (err as Error)?.message ?? err);
    return null;
  }
});

export type Role = SessionUser["role"];

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Please sign in to continue.");
  if (!user.isActive) throw new ApiError(403, "Your account has been deactivated. Contact support.");
  if (roles && !roles.includes(user.role)) {
    throw new ApiError(403, "You do not have permission to perform this action.");
  }
  return user;
}

/** Guard for mutation endpoints: session + role + CSRF + same-origin. */
export async function guard(req: NextRequest, roles?: Role[]): Promise<SessionUser> {
  const user = await requireUser(roles);
  if (req.method !== "GET" && req.method !== "HEAD") {
    const headerToken = req.headers.get("x-csrf-token") ?? "";
    if (!headerToken || headerToken !== user.csrf) {
      throw new ApiError(403, "Invalid CSRF token. Refresh the page and try again.");
    }
    const origin = req.headers.get("origin");
    if (origin) {
      const host = req.headers.get("host");
      try {
        if (new URL(origin).host !== host) {
          throw new ApiError(403, "Cross-origin request blocked.");
        }
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw new ApiError(403, "Invalid request origin.");
      }
    }
  }
  return user;
}

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}

/* -------------------------------- Rate limiting ------------------------------- */

const g = globalThis as typeof globalThis & { __kaziRateMap?: Map<string, number[]> };
const rateMap = g.__kaziRateMap ?? new Map<string, number[]>();
g.__kaziRateMap = rateMap;

export function rateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  const hits = (rateMap.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    throw new ApiError(429, "Too many requests. Please wait a moment and try again.");
  }
  hits.push(now);
  rateMap.set(key, hits);
  if (rateMap.size > 5000) {
    for (const [k, v] of rateMap) {
      if (v.every((t) => now - t >= windowMs)) rateMap.delete(k);
    }
  }
}

export async function recordLoginAttempt(email: string, ip: string, success: boolean) {
  await db.insert(loginAttempts).values({ email, ip, success });
}

export async function assertLoginNotLocked(email: string): Promise<void> {
  const since = new Date(Date.now() - 15 * 60 * 1000);
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, email),
        eq(loginAttempts.success, false),
        gt(loginAttempts.createdAt, since)
      )
    );
  if ((rows[0]?.n ?? 0) >= 8) {
    throw new ApiError(429, "Too many failed login attempts. Try again in 15 minutes.");
  }
}