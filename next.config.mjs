import { withWorkflow } from "workflow/next";

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    ...(process.env.NOBNOB_DEV_TUNNEL_HOST ? [process.env.NOBNOB_DEV_TUNNEL_HOST] : []),
    "receivers-norman-gem-enquiries.trycloudflare.com",
    "placing-invalid-instructor-created.trycloudflare.com",
  ],
  distDir: process.env.NOBNOB_TEST_BUILD_DIR || ".next",
  // Bundle pg to avoid external-package junctions on Windows workspaces.
  transpilePackages: ["pg"],
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withWorkflow(nextConfig);
