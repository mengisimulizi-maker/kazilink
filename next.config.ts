import type { NextConfig } from "next";

const securityHeaders = [
  // NOTE: deliberately no X-Frame-Options / CSP frame-ancestors here — the
  // Arena preview panel embeds the app in an iframe and any framing
  // restriction renders as "refused to connect". For a standalone production
  // deployment, add CSP frame-ancestors with YOUR exact parent origins.
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;