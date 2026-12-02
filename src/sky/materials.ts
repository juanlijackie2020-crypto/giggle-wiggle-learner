export const ISLAND_SPACING = 15;
export const cloudOres = [
  { id: "camp", name: "起点岛左侧", x: -3, z: 0 },
  { id: "garden", name: "云端花园入口右侧", x: 8.5, z: -ISLAND_SPACING + 1.8 },
  {
    id: "second-island",
    name: "第二座中途安全岛右侧",
    x: 3,
    z: -2 * ISLAND_SPACING,
  },
] as const;
export type CloudOreId = (typeof cloudOres)[number]["id"];
export const CLOUD_ORE_RANGE = 1.4;
