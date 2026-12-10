import { describe, expect, it } from "vitest";
import {
  initialSave,
  mergePermanent,
  parseSave,
  transition,
} from "../../src/game/state";
import {
  PlayClock,
  canJump,
  supportAt,
  tileRemaining,
  tiles,
} from "../../src/sky/bridge";
import {
  initialSky,
  parseSky,
  questions,
  skyTransition,
} from "../../src/sky/state";

describe("sky bridge", () => {
  it("expires independently and removes collision at exactly 5000 active milliseconds", () => {
    const [first, second] = tiles;
    const starts = new Map([
      [first.id, 0],
      [second.id, 1000],
    ]);
    expect(
      [0, 999, 1000, 3000, 3999, 4000, 4999, 5000].map((t) =>
        Math.ceil(tileRemaining(0, t) / 1000),
      ),
    ).toEqual([5, 5, 4, 2, 2, 1, 1, 0]);
    expect(supportAt(first.x, first.z, starts, 4999)).toBe(first);
    expect(supportAt(first.x, first.z, starts, 5000)).toBeUndefined();
    expect(supportAt(second.x, second.z, starts, 5000)).toBe(second);
  });

  it("accepts a recently buffered jump or a jump just after leaving support", () => {
    expect(canJump(1200, 1050, 1200)).toBe(true);
    expect(canJump(1200, 1200, 1050)).toBe(true);
    expect(canJump(1200, 1049, 1200)).toBe(false);
    expect(canJump(1200, 1200, 1049)).toBe(false);
    expect(canJump(1200, 1200, -Infinity)).toBe(false);
  });

  it("does not count the time between pause and resume", () => {
    const clock = new PlayClock();
    clock.tick(300);
    expect(clock.tick(1300)).toBe(1000);
    clock.pause();
    expect(clock.tick(10000)).toBe(1000);
    expect(clock.tick(12000)).toBe(3000);
  });

  it("requires three sequential landings and correct answers; restart and merge retain the reward", () => {
    expect(skyTransition(initialSky, { type: "land", island: 3 })).toBe(
      initialSky,
    );
    expect(
      skyTransition(initialSky, { type: "answer", index: 0, value: "3" }),
    ).toBe(initialSky);
    expect(skyTransition(initialSky, { type: "claim" })).toBe(initialSky);
    let s = initialSky;
    for (const island of [1, 2, 3])
      s = skyTransition(s, { type: "land", island });
    expect(skyTransition(s, { type: "answer", index: 0, value: "4" })).toBe(s);
    questions.forEach((q, index) => {
      s = skyTransition(s, { type: "answer", index, value: q.answer });
    });
    const claimed = skyTransition(s, { type: "claim" });
    expect(skyTransition(claimed, { type: "claim" })).toBe(claimed);
    expect(skyTransition(claimed, { type: "restart" })).toEqual({
      ...initialSky,
      claimed: true,
    });
    expect(
      mergePermanent(initialSave(), { ...initialSave(), sky: claimed }).sky,
    ).toEqual({ ...initialSky, claimed: true });
  });

  it("migrates older saves and keeps adult test access independent from the prior levels", () => {
    const { sky, skyAccess, ...old } = initialSave();
    const loaded = parseSave(JSON.stringify(old));
    expect(loaded.sky).toEqual(initialSky);
    expect(transition(loaded, { type: "level", level: 3 })).toBe(loaded);
    const trial = transition(loaded, {
      type: "level",
      level: 3,
      parentUAT: true,
    });
    expect(trial.activeLevel).toBe(3);
    expect(trial.desert).toBe(loaded.desert);
    expect(trial.everCompleted).toBe(false);
    expect(parseSave(JSON.stringify(trial)).activeLevel).toBe(3);
    expect(parseSky({ checkpoint: 9, answered: 3, claimed: true })).toEqual({
      ...initialSky,
      claimed: true,
    });
  });
});

it("connects the garden by permanent ground without advancing a checkpoint", () => {
  const starts = new Map<string, number>();
  for (let x = 0; x <= 13; x += 0.25)
    expect(supportAt(x, -15, starts, 60_000)).toBeDefined();
  const first = skyTransition(initialSky, { type: "land", island: 1 });
  const found = skyTransition(first, { type: "discover", id: "heart" });
  expect(found.checkpoint).toBe(1);
  expect(skyTransition(found, { type: "discover", id: "heart" })).toBe(found);
  expect(skyTransition(found, { type: "claim" })).toBe(found);
  expect(skyTransition(found, { type: "restart" }).clouds).toEqual(["heart"]);
  expect(parseSky({ clouds: ["unknown", "heart", "heart"] }).clouds).toEqual([
    "heart",
  ]);
  expect(
    mergePermanent(
      { ...initialSave(), sky: first },
      { ...initialSave(), sky: found },
    ).sky,
  ).toEqual(found);
});

it("requires the equipped pickaxe and preserves each distinct cloud crystal", () => {
  const action = { type: "mine", id: "camp" } as const;
  const startingSave = initialSave();
  const unequipped = transition(startingSave, {
    type: "equip",
    item: "pickaxe",
  });
  expect(transition(unequipped, { type: "sky", action })).toBe(unequipped);
  const gathered = transition(startingSave, { type: "sky", action });
  expect(gathered.sky.mined).toEqual(["camp"]);
  expect(transition(gathered, { type: "sky", action })).toBe(gathered);
  expect(skyTransition(gathered.sky, { type: "restart" }).mined).toEqual([
    "camp",
  ]);
  expect(parseSky({ mined: ["camp", "bad", "camp"] }).mined).toEqual(["camp"]);
  const other = transition(startingSave, {
    type: "sky",
    action: { type: "mine", id: "garden" },
  });
  expect(mergePermanent(gathered, other).sky.mined).toEqual(["camp", "garden"]);
});
