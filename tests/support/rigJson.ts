// SKA-W1-R5 clip length of a Spine 4.2 JSON animation: the largest keyframe time, in ms.
// Copy of the function in tools/skins/import.mjs (tools may not import from tests).
type Json = Record<string, unknown>;

function maxTime(node: unknown): number {
  let max = 0;
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) {
      for (const item of n) {
        if (item && typeof item === 'object' && typeof (item as Json).time === 'number') max = Math.max(max, (item as Json).time as number);
        walk(item);
      }
    } else if (n && typeof n === 'object') {
      for (const v of Object.values(n as Json)) walk(v);
    }
  };
  walk(node);
  return max;
}

/** SKA-W1-R5 `Math.round(1000 * max time over every timeline key of animations[clip])`; 0 when the clip is missing. */
export function clipLengthMs(json: { animations: Record<string, unknown> }, clip: string): number {
  const anim = json.animations[clip];
  return anim === undefined ? 0 : Math.round(1000 * maxTime(anim));
}
