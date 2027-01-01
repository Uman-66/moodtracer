import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  ...(process.env.CAPACITOR_BUILD === "1"
    ? { output: "export", images: { unoptimized: true } }
    : {}),
};

export default nextConfig;
