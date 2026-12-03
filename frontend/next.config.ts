import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the Next.js dev-only floating indicator (the "N" badge) so it never overlaps the UI.
  devIndicators: false,
  async rewrites() {
    // Local dev: proxy API calls to the YARP gateway.
    return [{ source: "/api/:path*", destination: "http://localhost:8080/api/:path*" }];
  },
};

export default nextConfig;
