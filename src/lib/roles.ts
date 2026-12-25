export function dashboardPath(role: string): string {
  return role === "admin" ? "/admin" : role === "employer" ? "/employer" : "/dashboard";
}