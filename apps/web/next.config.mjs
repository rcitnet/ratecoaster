import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@ratecoaster/shared"],

  // Emit blocking <title>, <meta name="description">, <meta name="robots">,
  // and <link rel="canonical"> directly inside <head> for search, AdSense,
  // and social crawlers instead of streaming them into <body>.
  htmlLimitedBots:
    /Googlebot|AdsBot-Google|Google-InspectionTool|Mediapartners-Google|Bingbot|BingPreview|Slurp|DuckDuckBot|applebot|baiduspider|yandex|sogou|redditbot|ia_archiver|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview/i,

  // The older whole-trip calendar. /plan replaced it and answers the same query.
  async redirects() {
    return [{ source: "/planner", destination: "/plan", permanent: true }];
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "X-XSS-Protection", value: "0" },
          { key: "Origin-Agent-Cluster", value: "?1" },
          {
            key: "Permissions-Policy",
            value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
          },
        ],
      },
    ];
  },

  /*
   * Pin the workspace root. Next infers it by walking up looking for lockfiles,
   * and any stray package-lock.json in a parent directory (a home folder, say)
   * hijacks that inference — which silently breaks CSS module resolution and
   * server-file tracing. Being explicit costs one line and removes the class.
   */
  outputFileTracingRoot: resolve(here, "../.."),

  webpack: (config) => {
    /*
     * The shared package uses explicit `.js` specifiers on relative imports,
     * which Node's ESM resolver requires and which lets the same source run
     * unbuilt under tsx in the API. Webpack needs to be taught the same rule.
     */
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    return config;
  },
};
