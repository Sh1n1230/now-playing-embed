/** The bars next to "NOW PLAYING" that move while a track is playing. The SVG card and the HTML card both draw them from here. */

export const BAR_WIDTH = 3;
export const BAR_GAP = 2.5;
/** Between the bars and the text of the label */
export const BARS_TO_LABEL = 7;
/** Scale of the bars for viewers who prefer reduced motion. They stand still. */
export const STILL = 'scaleY(0.667)';

/** Heights (px) are [start, middle] of the movement. */
const MOVEMENTS = [
  { duration: '0.9s', heights: [4, 12] },
  { duration: '1.25s', heights: [11, 4] },
  { duration: '0.75s', heights: [6, 13] },
] as const;

/**
 * Each bar has a fixed height, and transform does the scaling (animating height would trigger layout on every frame).
 * keyframes is the body of an @keyframes rule, and animation what follows its name.
 */
export const BARS = MOVEMENTS.map(({ duration, heights }) => {
  const height = Math.max(...heights);
  const [start, middle] = heights.map((h) => (h / height).toFixed(3));
  return {
    height,
    animation: `${duration} ease-in-out infinite`,
    keyframes: `0%, 100% { transform: scaleY(${start}); } 50% { transform: scaleY(${middle}); }`,
  };
});

export const BARS_HEIGHT = Math.max(...BARS.map((bar) => bar.height));
export const BARS_WIDTH = BARS.length * (BAR_WIDTH + BAR_GAP) - BAR_GAP;
