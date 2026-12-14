import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "/" has no page of its own: send people to the dashboard (or sign-in, via the proxy).
  async redirects() {
    return [{ source: "/", destination: "/dashboard", permanent: false }];
  },
  cacheComponents: true,
  experimental: {
    // Bank CSV uploads go through a Server Action; allow files up to 4 MB (default is 1 MB).
    serverActions: { bodySizeLimit: "4mb" },
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
