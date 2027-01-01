import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The Windows app needs plain files: `pnpm app:build` writes them to out/.
  output: process.env.AGENT_FLEET_APP ? "export" : undefined,
};

export default nextConfig;
