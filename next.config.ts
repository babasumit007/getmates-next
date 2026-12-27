import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const isCloudflareBuild = process.env.CF_BUILD === "true";

const nextConfig: NextConfig = {
  cacheComponents: !isCloudflareBuild,
  partialPrefetching: !isCloudflareBuild,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
initOpenNextCloudflareForDev();

export default withNextIntl(nextConfig);
