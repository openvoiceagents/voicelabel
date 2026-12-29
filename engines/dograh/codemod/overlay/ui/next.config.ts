// Next.js settings for the rebranded UI: a standalone server for the image, and nothing
// else. Upstream's config forwarded /ingest/* to PostHog and wrapped the build in Sentry's
// plugin (source maps, a /monitoring route); a branded platform calls neither, and
// leaving them out makes the build faster.
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
};

export default nextConfig;
