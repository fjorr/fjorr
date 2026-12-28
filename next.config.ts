import type { NextConfig } from "next";
import path from "path";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/**
 * Anything named NEXT_PUBLIC_ is sent to every visitor. Staging once shipped the Supabase
 * master key that way, so a build with a secret in one of them stops here.
 */
function refusePublicSecrets() {
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.startsWith("NEXT_PUBLIC_") || !value) continue;
    let secret = /^(sb_secret_|sk_live_|sk_test_|rk_live_|whsec_)/.test(value);
    const payload = value.startsWith("eyJ") ? value.split(".")[1] : undefined;
    if (payload) {
      try {
        secret ||= JSON.parse(Buffer.from(payload, "base64url").toString()).role === "service_role";
      } catch {
        // Not a key we know.
      }
    }
    if (secret) throw new Error(`${name} holds a secret key, and it would be sent to every visitor. Use the public key.`);
  }
}
refusePublicSecrets();

const nextConfig: NextConfig = {
  // Pin Turbopack to this app — a stray ~/package-lock.json otherwise wins the root.
  turbopack: {
    root: path.join(__dirname),
  },
  cacheComponents: false,
  images: {
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.fjorr.com",
      },
    ],
  },
  async headers() {
    const year = "public, max-age=31536000, immutable";
    const baseline = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
      },
    ];
    return [
      {
        source: "/:path*",
        headers: baseline,
      },
      {
        // Allow partner sites to iframe /embed/* (omit X-Frame-Options; CSP controls this).
        source: "/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: year }],
      },
      {
        source: "/:path*.woff2",
        headers: [{ key: "Cache-Control", value: year }],
      },
      {
        source: "/:path*.mp4",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        source: "/:path*.(avif|webp|png|jpg|jpeg|svg|ico)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async rewrites() {
    // Avoid app/feed.xml/ (dotted folder) — Turbopack breaks on that path.
    return [{ source: '/feed.xml', destination: '/api/feed' }];
  },
  async redirects() {
    const localePrefix = "/:locale(es|fr|it|de|pt|sv|hi|ko|ja|zh-tw)";
    const cut = (source: string, destination: string, permanent = true) => [
      { source, destination, permanent },
      {
        source: `${localePrefix}${source}`,
        destination: destination === "/" ? "/:locale" : `/:locale${destination}`,
        permanent,
      },
    ];
    return [
      ...cut("/contact", "/about"),
      ...cut("/account/voyages", "/account/film-log"),
      // Legacy sheet deep-link → real search page (keep ?q=)
      {
        source: "/",
        has: [{ type: "query", key: "q" }],
        destination: "/search",
        permanent: false,
      },
      {
        source: `${localePrefix}`,
        has: [{ type: "query", key: "q" }],
        destination: "/:locale/search",
        permanent: false,
      },
      // Launch cut — archived / deleted surfaces
      ...cut("/slate/propose", "/nominate", false),
      ...cut("/slate/:edition/:story", "/", false),
      ...cut("/slate/:edition", "/", false),
      ...cut("/slate", "/", false),
      ...cut("/account/voting", "/account/film-log", false),
      ...cut("/bounties", "/nominate", false),
      ...cut("/bounties/:slug", "/nominate", false),
      ...cut("/plus", "/"),
      ...cut("/cabinet", "/"),
      ...cut("/bureau", "/membership"),
      ...cut("/bureaux", "/membership"),
      ...cut("/account/bureaux", "/account/membership"),
      ...cut("/manual", "/about"),
      ...cut("/manual/:slug", "/about"),
      ...cut("/help", "/about"),
      ...cut("/help/:slug", "/about"),
      ...cut("/principles", "/about"),
      ...cut("/manual/principles", "/about"),
      ...cut("/help/principles", "/about"),
      ...cut("/account/plus", "/account/film-log"),
      ...cut("/account/cabinet", "/account/film-log"),
      ...cut("/account/profile", "/account/membership"),
      ...cut("/account/privacy", "/account/film-log"),
      ...cut("/account/logs", "/account/film-log"),
      ...cut("/account/recut", "/account/film-log"),
      ...cut("/partner", "/about"),
      ...cut("/feed", "/subscribe"),
      ...cut("/auth/login", "/signin"),
      ...cut("/auth/sign-up", "/signin"),
      ...cut("/auth/sign-up-success", "/signin"),
      ...cut("/auth/forgot-password", "/signin"),
      ...cut("/auth/update-password", "/signin"),
      ...cut("/auth/protected", "/signin"),
      ...cut("/bureaux/gift/:token", "/membership"),
      // Legacy account profile URLs → public member profile paths
      {
        source: "/account/:memberNumber(\\d+)",
        destination: "/:memberNumber",
        permanent: true,
      },
      {
        source: `${localePrefix}/account/:memberNumber(\\d+)`,
        destination: "/:locale/:memberNumber",
        permanent: true,
      },
      {
        source: "/account/:memberNumber(\\d+)/:slug",
        destination: "/:memberNumber/:slug",
        permanent: true,
      },
      {
        source: `${localePrefix}/account/:memberNumber(\\d+)/:slug`,
        destination: "/:locale/:memberNumber/:slug",
        permanent: true,
      },
      ...cut("/admin", "/"),
      ...cut("/admin/:path*", "/"),
    ];
  },
};

export default withNextIntl(nextConfig);
