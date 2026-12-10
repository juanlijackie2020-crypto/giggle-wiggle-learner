import { ISLAND_SPACING } from "./materials";
import { BRIDGE_COUNT } from "./state";

export const TILE_LIFETIME = 5000;
export const JUMP_GRACE = 150;
export function canJump(now: number, requestedAt: number, supportedAt: number) {
  return now - requestedAt <= JUMP_GRACE && now - supportedAt <= JUMP_GRACE;
}
export { ISLAND_SPACING } from "./materials";
export type Platform = {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  island?: number;
  segment?: number;
  color: string;
};

const colors = ["#ff8195", "#ffcb68", "#7ee1aa", "#a9a0ff"];
export const islands: Platform[] = Array.from(
  { length: BRIDGE_COUNT + 1 },
  (_, island) => ({
    id: `island-${island}`,
    x: 0,
    z: -island * ISLAND_SPACING,
    width: 9,
    depth: 5,
    island,
    color: "#68c5ab",
  }),
);
export const tiles: Platform[] = Array.from(
  { length: BRIDGE_COUNT },
  (_, segment) =>
    [3.65, 6.2, 8.75, 11.3].map((distance, index) => ({
      id: `bridge-${segment}-${index}`,
      x: 0,
      z: -segment * ISLAND_SPACING - distance,
      width: 2.4,
      depth: 1.95,
      segment,
      color: colors[index],
    })),
).flat();
for (const [index, x] of [5.65, 8.2].entries()) {
  tiles.push({
    id: `practice-${index}`,
    x,
    z: 0,
    width: 1.95,
    depth: 2.4,
    segment: -1,
    color: colors[index],
  });
}
export const gardenZ = -ISLAND_SPACING;
export const platforms: Platform[] = [
  ...islands,
  ...tiles,
  {
    id: "garden-path",
    x: 5.3,
    z: gardenZ,
    width: 1.8,
    depth: 2,
    color: "#f7e0ac",
  },
  {
    id: "cloud-garden",
    x: 10,
    z: gardenZ,
    width: 8,
    depth: 6,
    color: "#a9dea4",
  },
];

export function tileRemaining(started: number | undefined, now: number) {
  return started === undefined
    ? TILE_LIFETIME
    : Math.max(0, TILE_LIFETIME - (now - started));
}

export function supportAt(
  x: number,
  z: number,
  starts: Map<string, number>,
  now: number,
) {
  return platforms.find(
    (p) =>
      Math.abs(x - p.x) <= p.width / 2 &&
      Math.abs(z - p.z) <= p.depth / 2 &&
      tileRemaining(starts.get(p.id), now) > 0,
  );
}

// Accumulate only time between active frames. Pausing discards the frame anchor.
export class PlayClock {
  now = 0;
  private last: number | undefined;
  tick(time: number) {
    if (this.last !== undefined) this.now += time - this.last;
    this.last = time;
    return this.now;
  }
  pause() {
    this.last = undefined;
  }
}
