const PHONE_WIDTH = 640;

/**
 * The sharpest version a silent preview needs. The video covers its box, so a tall phone box
 * needs its height and a wide one needs its width. Returns a level index, or -1 for no limit.
 */
export function previewLevelCap(heights: number[], boxWidth: number, boxHeight: number): number {
  const covers = Math.max(boxHeight, (boxWidth * 9) / 16) * 0.85;
  // A phone gets 480 at most: half the data for an eight-second tease.
  const needed = boxWidth < PHONE_WIDTH ? Math.min(covers, 480) : covers;
  if (!needed) return -1;
  let best = -1;
  heights.forEach((height, i) => {
    if (height >= needed && (best < 0 || height < heights[best])) best = i;
  });
  return best;
}
