/** Enough for the sharpest version of a film. */
const MAX_ESTIMATE = 5_000_000;

/**
 * The speed, in bits per second, to assume when choosing the first version of a film to load.
 * Leaves some room, so a weak connection starts softer instead of waiting on a black screen.
 * Returns undefined when the browser does not report its speed, and hls.js then decides.
 */
export function startEstimate(downlinkMbps?: number): number | undefined {
  if (!downlinkMbps || !Number.isFinite(downlinkMbps) || downlinkMbps < 0) return undefined;
  return Math.min(downlinkMbps * 1_000_000 * 0.8, MAX_ESTIMATE);
}
