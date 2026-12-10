import { describe, expect, it } from "vitest";
import { dampAngle } from "../../src/game/motion";
import { initialSave, parseSave, transition } from "../../src/game/state";

describe("presentation remains compatible with play and saves", () => {
  it("turns across the ±pi seam by the short arc", () => {
    const start = Math.PI - 0.01;
    const turned = dampAngle(start, -Math.PI + 0.01, 1 / 60);
    expect(turned).toBeGreaterThan(start);
    expect(turned - start).toBeLessThan(0.02);
  });
  it("has the same turn response at 30, 60 and 120 fps", () => {
    const turn = (fps: number) => {
      let angle = 0;
      for (let i = 0; i < fps; i++) angle = dampAngle(angle, 2, 1 / fps);
      return angle;
    };
    expect(turn(30)).toBeCloseTo(turn(60), 10);
    expect(turn(60)).toBeCloseTo(turn(120), 10);
  });
  it("adds a modest music default without changing an existing game's progress", () => {
    const current = initialSave(17);
    current.desertAccess = true;
    current.appearance.shirt = "#ef6860";
    const old = JSON.parse(JSON.stringify(current));
    delete old.musicVolume;
    const migrated = parseSave(JSON.stringify(old));
    expect(migrated.musicVolume).toBe(0.22);
    expect(migrated.desertAccess).toBe(true);
    expect(migrated.questionSet).toEqual(current.questionSet);
    expect(migrated.appearance).toEqual(current.appearance);
    expect(migrated.desert).toEqual(current.desert);
    expect(migrated.sky).toEqual(current.sky);
  });
  it("persists music-off separately from effects and speech through level changes and replay", () => {
    let save = initialSave(18);
    save = transition(save, {
      type: "volume",
      channel: "musicVolume",
      value: 0,
    });
    save = transition(save, { type: "level", level: 2, parentUAT: true });
    save = transition(save, { type: "desert", action: { type: "restart" } });
    const loaded = parseSave(JSON.stringify(save));
    expect(loaded.musicVolume).toBe(0);
    expect(loaded.effectsVolume).toBe(0.65);
    expect(loaded.voiceVolume).toBe(0.8);
  });
  it("rejects invalid volumes and caps a corrupt save's music level", () => {
    const save = initialSave(19);
    expect(
      transition(save, { type: "volume", channel: "musicVolume", value: NaN }),
    ).toBe(save);
    expect(
      transition(save, {
        type: "volume",
        channel: "musicVolume",
        value: Infinity,
      }),
    ).toBe(save);
    expect(
      transition(save, { type: "volume", channel: "musicVolume", value: 2 })
        .musicVolume,
    ).toBe(0.6);
    expect(
      parseSave(JSON.stringify({ ...save, musicVolume: -3 })).musicVolume,
    ).toBe(0);
    expect(
      parseSave(JSON.stringify({ ...save, musicVolume: "broken" })).musicVolume,
    ).toBe(0.22);
  });
});
