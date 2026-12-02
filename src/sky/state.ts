import { cloudOres, type CloudOreId } from "./materials";
import { cloudLandmarks, type CloudId } from "./garden";
export const BRIDGE_COUNT = 3;
export const RAINBOW_QUANTITY = 8;
export const questions = [
  {
    prompt: "△ 三角形有几条边？",
    options: ["2", "3", "4", "5"],
    answer: "3",
    hint: "沿三角形的轮廓数一圈。",
  },
  {
    prompt: "□ 正方形有几个角？",
    options: ["3", "5", "4", "6"],
    answer: "4",
    hint: "每到一个尖尖的转弯处就数一次。",
  },
  {
    prompt: "○ △ ○ △ ○ 后面是什么？",
    options: ["□", "○", "☆", "△"],
    answer: "△",
    hint: "把 ○△ 看作一组，再找下一组缺少的图形。",
  },
] as const;

export type SkyProgress = {
  checkpoint: number;
  answered: number;
  claimed: boolean;
  clouds: CloudId[];
  mined: CloudOreId[];
};
export const initialSky: SkyProgress = {
  checkpoint: 0,
  answered: 0,
  claimed: false,
  clouds: [],
  mined: [],
};
export type SkyAction =
  | { type: "mine"; id: CloudOreId }
  | { type: "discover"; id: CloudId }
  | { type: "land"; island: number }
  | { type: "answer"; index: number; value: string }
  | { type: "claim" }
  | { type: "restart" };

export function parseSky(value: unknown): SkyProgress {
  const x = value as Partial<SkyProgress> | null;
  const savedCheckpoint = x?.checkpoint ?? 0;
  const checkpoint =
    Number.isInteger(savedCheckpoint) &&
    savedCheckpoint >= 0 &&
    savedCheckpoint <= BRIDGE_COUNT
      ? savedCheckpoint
      : 0;
  const answered = x?.answered ?? 0;
  const clouds = Array.isArray(x?.clouds) ? x.clouds : [];
  const mined = Array.isArray(x?.mined) ? x.mined : [];
  return {
    mined: cloudOres.map(({ id }) => id).filter((id) => mined.includes(id)),
    clouds: cloudLandmarks
      .map(({ id }) => id)
      .filter((id) => clouds.includes(id)),
    checkpoint,
    answered:
      checkpoint === BRIDGE_COUNT &&
      Number.isInteger(answered) &&
      answered >= 0 &&
      answered <= questions.length
        ? answered
        : 0,
    claimed: x?.claimed === true,
  };
}

export function skyTransition(
  s: SkyProgress,
  action: SkyAction,
  pickaxe = true,
): SkyProgress {
  switch (action.type) {
    case "mine":
      return pickaxe &&
        !s.mined.includes(action.id) &&
        cloudOres.some(({ id }) => id === action.id)
        ? { ...s, mined: [...s.mined, action.id] }
        : s;
    case "discover":
      return s.clouds.includes(action.id)
        ? s
        : {
            ...s,
            clouds: cloudLandmarks
              .map(({ id }) => id)
              .filter((id) => id === action.id || s.clouds.includes(id)),
          };
    case "land":
      return action.island === s.checkpoint + 1 && action.island <= BRIDGE_COUNT
        ? { ...s, checkpoint: action.island }
        : s;
    case "answer":
      return s.checkpoint === BRIDGE_COUNT &&
        s.answered === action.index &&
        questions[s.answered]?.answer === action.value
        ? { ...s, answered: s.answered + 1 }
        : s;
    case "claim":
      return s.answered === questions.length && !s.claimed
        ? { ...s, claimed: true }
        : s;
    case "restart":
      return {
        ...initialSky,
        claimed: s.claimed,
        clouds: s.clouds,
        mined: s.mined,
      };
  }
}
