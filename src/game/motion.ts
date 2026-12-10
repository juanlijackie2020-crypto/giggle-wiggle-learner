/** Frame-rate independent presentation only; never changes collision or rewards. */
export function dampAngle(
  current: number,
  target: number,
  delta: number,
  rate = 18,
) {
  const difference = Math.atan2(
    Math.sin(target - current),
    Math.cos(target - current),
  );
  return current + difference * (1 - Math.exp(-rate * Math.min(delta, 0.1)));
}
export type AvatarMotion = { speed: number; airborne: boolean };
