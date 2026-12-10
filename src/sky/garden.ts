export const cloudLandmarks = [
  {
    id: "heart",
    name: "爱心云",
    x: 7.7,
    z: 0,
    color: "#ffa3c1",
    shape: ["11011", "11111", "01110", "00100"],
  },
  {
    id: "star",
    name: "星星云",
    x: 10.1,
    z: -1.05,
    color: "#ffe38e",
    shape: ["00100", "11111", "01110", "01010"],
  },
  {
    id: "rabbit",
    name: "兔耳云",
    x: 12.6,
    z: 0.9,
    color: "#e5dcff",
    shape: ["01010", "01010", "01110", "11111", "01110"],
  },
] as const;
export type CloudId = (typeof cloudLandmarks)[number]["id"];
export const gardenBadge = "云形发现家";
