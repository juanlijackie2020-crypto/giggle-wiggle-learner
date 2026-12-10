import level from "../data/level2.json";
export { level };
export type Point = [number, number, number];
const { columns, rows, cellSize, entrance, exit } = level.maze;
export const mazeCellCount = columns * rows;
// Align the entrance and exit with the path from the oasis to the temple.
const left = -(entrance % columns + 0.5) * cellSize;
const front = rows * cellSize / 2;
export const cellPosition = (cell: number): Point => [
  left + (cell % columns + 0.5) * cellSize,
  0,
  front - (Math.floor(cell / columns) + 0.5) * cellSize,
];
export const cellAt = (x: number, z: number) => {
  const c = Math.floor((x - left) / cellSize);
  const r = Math.floor((front - z) / cellSize);
  return c >= 0 && c < columns && r >= 0 && r < rows ? r * columns + c : -1;
};
export const neighbors = (cell: number) =>
  level.maze.edges
    .filter((e) => e.includes(cell))
    .map((e) => (e[0] === cell ? e[1] : e[0]));
export function route(from: number, to: number): number[] {
  const queue = [[from]],
    visited = new Set([from]);
  while (queue.length) {
    const path = queue.shift()!,
      last = path.at(-1)!;
    if (last === to) return path;
    for (const n of neighbors(last))
      if (!visited.has(n)) {
        visited.add(n);
        queue.push([...path, n]);
      }
  }
  return [];
}
export type Wall = { p: Point; s: Point };
const horizontalWall: Point = [cellSize + 0.6, 3.4, 0.6];
const verticalWall: Point = [0.6, 3.4, cellSize + 0.6];
export const edgeWall = (a: number, b: number): Wall => {
  const p = cellPosition(a),
    q = cellPosition(b);
  return {
    p: [(p[0] + q[0]) / 2, 1.7, (p[2] + q[2]) / 2],
    s: a % columns === b % columns ? horizontalWall : verticalWall,
  };
};
const connected = (a: number, b: number) => neighbors(a).includes(b);
export const mazeWalls: Wall[] = [];
for (let c = 0; c < mazeCellCount; c++) {
  if (c % columns < columns - 1 && !connected(c, c + 1))
    mazeWalls.push(edgeWall(c, c + 1));
  if (c + columns < mazeCellCount && !connected(c, c + columns))
    mazeWalls.push(edgeWall(c, c + columns));
}
for (let row = 0; row < rows; row++) {
  const [, , z] = cellPosition(row * columns);
  mazeWalls.push(
    { p: [left, 1.7, z], s: verticalWall },
    { p: [left + columns * cellSize, 1.7, z], s: verticalWall },
  );
}
for (let col = 0; col < columns; col++) {
  const [x] = cellPosition(col);
  if (col !== entrance % columns)
    mazeWalls.push({ p: [x, 1.7, front], s: horizontalWall });
  if (col !== exit % columns)
    mazeWalls.push({ p: [x, 1.7, -front], s: horizontalWall });
}
export const looseWall = edgeWall(level.looseEdge[0], level.looseEdge[1]);
export const templeWalls: Wall[] = [
  { p: [-10, 3, -33], s: [1, 6, 16] },
  { p: [10, 3, -33], s: [1, 6, 16] },
  { p: [0, 3, -41], s: [21, 6, 1] },
  { p: [-6.2, 3, -26], s: [8.4, 6, 1] },
  { p: [6.2, 3, -26], s: [8.4, 6, 1] },
  { p: [0, 5, -26], s: [4, 2, 1] },
];
export const gateWall: Wall = { p: [0, 2, -26], s: [4, 4, 0.7] };
export const bounds: Wall[] = [
  { p: [-48, 3, 0], s: [1, 6, 96] },
  { p: [48, 3, 0], s: [1, 6, 96] },
  { p: [0, 3, -48], s: [96, 6, 1] },
  { p: [0, 3, 48], s: [96, 6, 1] },
];
// Same wall geometry used by physics and interaction occlusion. Prevents collecting through walls.
export function clearLine(from: Point, to: Point, walls: Wall[]) {
  return !walls.some(({ p, s }) => {
    let lo = 0,
      hi = 1;
    for (const axis of [0, 1, 2]) {
      const d = to[axis] - from[axis],
        min = p[axis] - s[axis] / 2,
        max = p[axis] + s[axis] / 2;
      if (Math.abs(d) < 1e-8) {
        if (from[axis] < min || from[axis] > max) return false;
      } else {
        const a = (min - from[axis]) / d,
          b = (max - from[axis]) / d;
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
        if (lo > hi) return false;
      }
    }
    return hi > 0.01 && lo < 0.98;
  });
}
