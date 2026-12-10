import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
const screenshots = "test-results/polish";
const key = "qianqian-forest-v1";
async function forest(page, base = "/") {
  await page.goto(base);
  await page.getByRole("button", { name: "创建角色，开始冒险 →" }).click();
  await page.getByRole("button", { name: "准备好了，出发 →" }).click();
  await expect(page.getByTestId("world")).toHaveAttribute(
    "data-grounded",
    "true",
  );
}
async function playing(music) {
  await expect
    .poll(() => music.evaluate((a) => a.currentTime))
    .toBeGreaterThan(0);
  await expect.poll(() => music.evaluate((a) => a.paused)).toBe(false);
}
test("forest music: real playback, pause, independent volume, saved silence, and no audio after leaving", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await forest(page);
  const music = page.getByTestId("level-music");
  await playing(music);
  await expect(music).toHaveAttribute("loop", "");
  await page.getByRole("button", { name: "暂停游戏" }).click();
  await expect.poll(() => music.evaluate((a) => a.paused)).toBe(true);
  await page.getByRole("slider", { name: "背景音乐音量" }).fill("0");
  await page.getByRole("button", { name: "继续游戏 →" }).click();
  await expect.poll(() => music.evaluate((a) => a.paused)).toBe(true);
  await forest(page);
  await expect.poll(() => music.evaluate((a) => a.paused)).toBe(true);
  await page.getByRole("button", { name: "暂停游戏" }).click();
  await page.getByRole("slider", { name: "背景音乐音量" }).fill("0.3");
  await page.getByRole("button", { name: "继续游戏 →" }).click();
  await playing(music);
  await expect.poll(() => music.evaluate((a) => a.volume)).toBe(0.3);
  await page.getByRole("button", { name: "静音音效", exact: true }).click();
  await expect.poll(() => music.evaluate((a) => a.paused)).toBe(true);
  await page.getByRole("button", { name: "开启音效", exact: true }).click();
  await playing(music);
  await music.evaluate((a) => {
    window.oldMusic = a;
  });
  await page.getByRole("button", { name: "关卡", exact: true }).click();
  await expect.poll(() => music.evaluate((a) => a.paused)).toBe(true);
  const picker = page.getByRole("dialog", { name: "选择冒险关卡" });
  await picker
    .getByRole("button", { name: "家长 UAT：直接体验第二关" })
    .click();
  await picker
    .getByRole("button", { name: "我是家长，进入第二关测试" })
    .click();
  await page.getByRole("button", { name: "进入沙漠冒险 →" }).click();
  await playing(page.getByTestId("level-music"));
  expect(await page.evaluate(() => window.oldMusic.paused)).toBe(true);
  expect(
    await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)).effectsVolume,
      key,
    ),
  ).toBe(0.65);
  expect(errors).toEqual([]);
});
test("music rejection offers a real retry and never prevents walking", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    window.rejectMusic = true;
    HTMLMediaElement.prototype.play = function () {
      if (window.rejectMusic && this.dataset.testid === "level-music")
        return Promise.reject(
          new DOMException("gesture required", "NotAllowedError"),
        );
      return play.call(this);
    };
  });
  await forest(page, "http://127.0.0.1:4174/giggle-wiggle-learner/");
  await expect(
    page.getByRole("button", { name: "♫ 背景音乐未播放，点此重试" }),
  ).toBeVisible();
  const world = page.getByTestId("world");
  const before = Number(await world.getAttribute("data-x"));
  await page.keyboard.down("d");
  await expect
    .poll(async () => Number(await world.getAttribute("data-x")))
    .toBeGreaterThan(before + 0.4);
  await page.keyboard.up("d");
  await page.evaluate(() => {
    window.rejectMusic = false;
  });
  await page
    .getByRole("button", { name: "♫ 背景音乐未播放，点此重试" })
    .click();
  await playing(page.getByTestId("level-music"));
  await expect(
    page.getByRole("button", { name: "♫ 背景音乐未播放，点此重试" }),
  ).toHaveCount(0);
});
test("adventure atlas and dialogs fit desktop, portrait and landscape; reduced motion is respected", async ({
  page,
}) => {
  mkdirSync(screenshots, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "创建角色，开始冒险 →" }),
  ).toBeEnabled();
  await page.screenshot({ path: `${screenshots}/forest-welcome.png` });
  await page.getByRole("button", { name: "关卡", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "选择冒险关卡" });
  await expect(picker.locator(".world-ticket")).toHaveCount(3);
  await expect(
    picker.getByRole("button", { name: /第二关 · 沙漠神殿大迷宫/ }),
  ).toBeDisabled();
  for (const [name, width, height] of [
    ["atlas-desktop", 1440, 900],
    ["atlas-portrait", 390, 844],
    ["atlas-landscape", 844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    expect(
      await picker.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: `${screenshots}/${name}.png` });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await picker
      .locator(".postcard-island")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await picker
    .getByRole("button", { name: "家长 UAT：直接体验第三关" })
    .click();
  await picker
    .getByRole("button", { name: "我是家长，进入第三关测试" })
    .click();
  await page.getByRole("button", { name: "开始过桥" }).click();
  await expect(page.getByTestId("sky-world")).toHaveAttribute(
    "data-grounded",
    "true",
  );
  await page.screenshot({ path: `${screenshots}/sky-landscape.png` });
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await expect(
    page.getByRole("slider", { name: "背景音乐音量" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${screenshots}/sky-settings-portrait.png` });
});
