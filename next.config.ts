// https://nextjs.org/docs/messages/export-image-api

import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const withMDX = createMDX();

const basePath = process.env.NODE_ENV === "production" ? "/new-website" : "";

const config: NextConfig = {
  output: "export",
  reactStrictMode: true,
  images: {
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "avatars.githubusercontent.com" }],
  },
  basePath,
  distDir: basePath ? `out${basePath}` : ".next",
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default withMDX(config);
