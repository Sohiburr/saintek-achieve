import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/api/files/[...path]": ["./public/demo-assets/**/*"],
  },
};

export default nextConfig;
