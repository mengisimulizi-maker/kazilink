import { ApiError } from "./auth";

export function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new ApiError(400, msg);
}

export function s(v: unknown, name: string, min = 1, max = 5000): string {
  need(
    typeof v === "string" && v.trim().length >= min && v.trim().length <= max,
    `${name} must be between ${min} and ${max} characters.`
  );
  return (v as string).trim();
}

export function optS(v: unknown, name: string, max = 5000): string {
  if (v === undefined || v === null || v === "") return "";
  return s(v, name, 0, max);
}

export function emailV(v: unknown): string {
  const str = s(v, "Email", 3, 254);
  need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str), "Enter a valid email address.");
  return str.toLowerCase();
}

export function phoneV(v: unknown): string {
  const str = s(v, "Phone number", 7, 20);
  need(/^[+\d][\d\s-]{6,19}$/.test(str), "Enter a valid phone number.");
  return str.replace(/[\s-]/g, "");
}

export function passwordV(v: unknown): string {
  need(
    typeof v === "string" && v.length >= 8 && v.length <= 128,
    "Password must be at least 8 characters."
  );
  const pw = v as string;
  need(/[A-Za-z]/.test(pw) && /\d/.test(pw), "Password must contain both letters and numbers.");
  return pw;
}

export function oneOf<T extends string>(
  v: unknown,
  options: readonly T[],
  name: string
): T {
  need(
    typeof v === "string" && (options as readonly string[]).includes(v),
    `${name} is invalid.`
  );
  return v as T;
}

export function intV(v: unknown, name: string, min: number, max: number): number {
  const n = typeof v === "string" ? parseInt(v, 10) : v;
  need(
    typeof n === "number" && Number.isInteger(n) && n >= min && n <= max,
    `${name} must be a whole number between ${min.toLocaleString()} and ${max.toLocaleString()}.`
  );
  return n as number;
}

export function optInt(v: unknown, name: string, min: number, max: number): number | null {
  if (v === undefined || v === null || v === "") return null;
  return intV(v, name, min, max);
}

export function boolV(v: unknown): boolean {
  return v === true || v === "true" || v === 1 || v === "1";
}

export function dateV(v: unknown, name: string): Date | null {
  if (v === undefined || v === null || v === "") return null;
  need(typeof v === "string", `${name} is invalid.`);
  const d = new Date(v as string);
  need(!isNaN(d.getTime()), `${name} is not a valid date.`);
  return d;
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  need(b && typeof b === "object" && !Array.isArray(b), "Invalid request body.");
  return b as Record<string, unknown>;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}