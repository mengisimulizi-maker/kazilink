import { getSessionUser, withErrors } from "@/lib/auth";

export const GET = withErrors(async () => {
  const user = await getSessionUser();
  if (!user) return Response.json({ user: null });
  return Response.json({
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      location: user.location,
      emailVerified: user.emailVerified,
      membershipActive: user.membershipActive,
      employer: user.employer,
    },
  });
});