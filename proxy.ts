import { updateSession } from "@/lib/supabase/proxy";
import {
  isSearchCrawler,
  isSocialCrawler,
  isValidGateToken,
} from "@/lib/site-gate";
import { withSecurityHeaders } from "@/lib/security-headers";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

const handleI18nRouting = createMiddleware(routing);

function withGateNoIndex(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

/**
 * Site password gate is opt-in via SITE_GATE_ENABLED=true.
 * Keep enabled on staging + production until public launch.
 * When enabled, SITE_PASSWORD must be set; cookie value is an HMAC, not a forgeable flag.
 * Search crawlers that reach HTML while gated always get X-Robots-Tag: noindex.
 */
async function route(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();

  // Canonical host: apex → www (301). Prefer www to match live Vercel primary.
  if (host === "fjorr.com") {
    const url = request.nextUrl.clone();
    url.host = "www.fjorr.com";
    url.protocol = "https:";
    return NextResponse.redirect(url, 301);
  }

  const gateEnabled = process.env.SITE_GATE_ENABLED === "true";
  const ua = request.headers.get("user-agent");

  // Dev HMR websocket must not pass through session/gate logic — wrapping the
  // upgrade breaks Next hydration (ERR_INVALID_HTTP_RESPONSE on webpack-hmr).
  if (
    pathname.startsWith("/_next/webpack-hmr") ||
    pathname.startsWith("/__nextjs")
  ) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/feed.xml" ||
    pathname === "/llms.txt" ||
    pathname === "/manifest.webmanifest"
  ) {
    const response = await updateSession(request);
    if (gateEnabled && isSearchCrawler(ua)) {
      return withGateNoIndex(response);
    }
    return response;
  }

  // Partner embeds + client mocks: no i18n prefix, no site-password gate.
  if (pathname.startsWith("/embed") || pathname.startsWith("/preview")) {
    return await updateSession(request);
  }

  if (gateEnabled) {
    const sitePassword = process.env.SITE_PASSWORD;
    const gateCookie = request.cookies.get("site-auth")?.value;
    const isAuthenticated = await isValidGateToken(gateCookie, sitePassword);

    // Auth callbacks must pass through — gate would strip ?code= / token_hash.
    const isAuthCallback =
      pathname === "/auth/confirm" ||
      pathname.endsWith("/auth/confirm") ||
      pathname === "/auth/error" ||
      pathname.endsWith("/auth/error");

    // Link-preview bots need real film HTML + Supabase blok_ogrf, not the gate page.
    if (isSocialCrawler(ua)) {
      const response = handleI18nRouting(request);
      return await updateSession(request, response);
    }

    // Search bots: allow HTML through for correct status/body, but never index.
    if (isSearchCrawler(ua)) {
      const response = handleI18nRouting(request);
      return withGateNoIndex(await updateSession(request, response));
    }

    // Password page lives outside [locale] — skip i18n.
    if (pathname === "/password") {
      return withGateNoIndex(await updateSession(request));
    }

    // Auth callbacks must bypass the gate but still run locale rewrite.
    // Skipping i18n made /auth/confirm match /[locale]/[bureauxNumber] → 404
    // (breaks magic links, especially when opened from mobile mail clients).
    if (isAuthCallback) {
      const response = handleI18nRouting(request);
      return withGateNoIndex(await updateSession(request, response));
    }

    if (!isAuthenticated) {
      return withGateNoIndex(
        NextResponse.redirect(new URL("/password", request.nextUrl))
      );
    }

    const response = handleI18nRouting(request);
    return withGateNoIndex(await updateSession(request, response));
  } else if (pathname === "/password") {
    // Gate off in production — don't leave a public password entry page.
    return NextResponse.redirect(new URL("/", request.nextUrl));
  }

  const response = handleI18nRouting(request);
  return await updateSession(request, response);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = await route(request);
  if (
    pathname.startsWith("/_next/webpack-hmr") ||
    pathname.startsWith("/__nextjs")
  ) {
    return response;
  }
  return withSecurityHeaders(request, response);
}

export const config = {
  matcher: [
    "/((?!_vercel/|_next/static|_next/image|_next/webpack-hmr|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|mp4|webm|mov|m4v|woff2|woff|ttf|otf|ttc)$).*)",
  ],
};
