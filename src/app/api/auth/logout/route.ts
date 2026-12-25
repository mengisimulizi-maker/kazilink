import { destroySession, getSessionUser, withErrors, ApiError } from "@/lib/auth";

export const POST = withErrors(async (req) => {
  const user = await getSessionUser();
  if (user) {
    const token = req.headers.get("x-csrf-token") ?? "";
    if (token !== user.csrf) throw new ApiError(403, "Invalid CSRF token.");
  }
  await destroySession();
  return Response.json({ ok: true });
});