/**
 * media.fjorr.com via Cloudflare.
 * Vercel’s optimizer is blocked by the CDN, so we use a custom loader.
 *
 * Resizing is off on purpose. Measured 2026-12-28: the files are already so
 * well compressed that Cloudflare's phone-size copies came out bigger.
 * NEXT_PUBLIC_CF_IMAGE_RESIZE=true (with transformations enabled in Cloudflare)
 * would turn it on.
 */

function cloudflareImageUrl(src: string, width: number, quality?: number) {
  if (process.env.NEXT_PUBLIC_CF_IMAGE_RESIZE !== 'true') return null;
  try {
    const url = new URL(src);
    if (url.hostname !== 'media.fjorr.com') return null;
    if (url.pathname.startsWith('/cdn-cgi/image/')) return src;

    const q = quality ?? 75;
    const params = `width=${width},quality=${q},format=auto,fit=cover`;
    return `${url.origin}/cdn-cgi/image/${params}${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export default function mediaImageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  const transformed = cloudflareImageUrl(src, width, quality);
  if (transformed) return transformed;

  // The file is already AVIF. A fake ?w= made every width a different cache key
  // for the same bytes, so the CDN never reused them.
  return src;
}
