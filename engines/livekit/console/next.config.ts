// Next.js settings for the console: a standalone server for the image, no vendor services.
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // The app's own folder, not a parent that also has a lock file.
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
};

export default nextConfig;
