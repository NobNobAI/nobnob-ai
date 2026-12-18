import fs from "node:fs";
import path from "node:path";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";
import { withWorkflow } from "workflow/next";

function supportWorkflowWatcherOnExfat() {
  if (process.platform !== "win32" || fs.readlinkSync.name === "readlinkExfatSync") return;

  // On Windows exFAT, readlink can report EISDIR for ordinary paths.
  // Watchpack expects EINVAL to indicate that a path is not a link.
  const readlink = fs.readlinkSync;
  try {
    readlink(import.meta.dirname);
    return;
  } catch (error) {
    if (error.code !== "EISDIR") return;
  }

  const root = import.meta.dirname.toLowerCase();
  fs.readlinkSync = function readlinkExfatSync(file, options) {
    try {
      return readlink(file, options);
    } catch (error) {
      if (error.code !== "EISDIR" || typeof file !== "string") throw error;
      const target = path.resolve(file).toLowerCase();
      const inWorkspace = target === root || target.startsWith(root + path.sep) || root.startsWith(target + path.sep);
      if (inWorkspace && fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() === false)
        error.code = "EINVAL";
      throw error;
    }
  };
}

// ONNX loads its native binding and the CPU runtime libraries at runtime.
const onnxRuntimeFiles = [
  `./node_modules/onnxruntime-node/bin/napi-v3/${process.platform}/${process.arch}/{onnxruntime_binding.node,libonnxruntime.so.*,libonnxruntime_providers_shared.so,libonnxruntime.*.dylib,onnxruntime.dll}`,
];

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
  serverExternalPackages: ["@huggingface/transformers"],
  outputFileTracingIncludes: {
    "/api/ai/conversations/*/{run,proposal}": onnxRuntimeFiles,
    "/api/posts": onnxRuntimeFiles,
    "/api/posts/*": onnxRuntimeFiles,
  },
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

export default withWorkflow(async (phase) => {
  if (phase === PHASE_DEVELOPMENT_SERVER) supportWorkflowWatcherOnExfat();
  return nextConfig;
});
