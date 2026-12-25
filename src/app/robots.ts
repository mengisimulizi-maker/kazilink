import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/employer", "/admin", "/api/", "/pay/", "/payment/", "/reset-password", "/verify-email"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}