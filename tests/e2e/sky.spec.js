import { expect, test } from "@playwright/test";

const saveKey = "qianqian-forest-v1";
async function start(page) {
  await page.goto("/?level=3");
  const picker = page.getByRole("dialog", { name: "选择冒险关卡" });
  await picker
    .getByRole("button", { name: "家长 UAT：直接体验第三关" })
    .click();
  await picker
    .getByRole("button", { name: "我是家长，进入第三关测试" })
    .click();
  await page.getByRole("button", { name: "开始过桥" }).click();
  const world = page.getByTestId("sky-world");
  await expect(world).toHaveAttribute("data-grounded", "true");
  return world;
}

async function travel(page, world, code, target, jump = false) {
  const axis = code === "KeyA" || code === "KeyD" ? "x" : "z";
  const direction = code === "KeyD" || code === "KeyS" ? 1 : -1;
  await world.evaluate(
    (el, { axis, code, target, direction }) => {
      const observer = new MutationObserver(() => {
        if ((Number(el.dataset[axis]) - target) * direction >= 0) {
          window.dispatchEvent(
            new KeyboardEvent("keyup", { code, bubbles: true }),
          );
          observer.disconnect();
        }
      });
      observer.observe(el, {
        attributes: true,
        attributeFilter: [`data-${axis}`],
      });
      setTimeout(() => observer.disconnect(), 7000);
    },
    { axis, code, target, direction },
  );
  await page.keyboard.down(code);
  try {
    if (jump) await page.keyboard.press("Space");
    await expect
      .poll(
        async () =>
          (Number(await world.getAttribute(`data-${axis}`)) - target) *
          direction,
        { timeout: 6000 },
      )
      .toBeGreaterThanOrEqual(0);
  } finally {
    await page.keyboard.up(code);
  }
  await expect(world).toHaveAttribute("data-grounded", "true", {
    timeout: 4000,
  });
}

const goNorth = (page, world, target, jump) =>
  travel(page, world, "KeyW", target, jump);

test("all three bridges, checkpoint retry, questions and permanent rainbow reward", async ({
  page,
}) => {
  const world = await start(page);
  const music = page.locator('audio[src$="rainbow-hop.mp3"]');
  await expect
    .poll(() => music.evaluate((audio) => audio.currentTime))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await expect.poll(() => music.evaluate((audio) => audio.paused)).toBe(true);
  await page.getByRole("checkbox", { name: "静音" }).check();
  await page.getByRole("button", { name: "继续过桥" }).click();
  await expect.poll(() => music.evaluate((audio) => audio.paused)).toBe(true);
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await page.getByRole("checkbox", { name: "静音" }).uncheck();
  await page.getByRole("button", { name: "继续过桥" }).click();
  await expect.poll(() => music.evaluate((audio) => audio.paused)).toBe(false);
  await page.getByRole("button", { name: "任务", exact: true }).click();
  await page.getByRole("button", { name: "追踪云晶采集" }).click();
  await expect(page.getByText("下一处：起点岛左侧。")).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.getByText(/站稳并靠近发光的云晶矿/)).toBeVisible();
  await travel(page, world, "KeyA", -2.5);
  await page.keyboard.press("f");
  await expect(page.getByText("追踪：云晶采集 1 / 3")).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.getByText("追踪：云晶采集 1 / 3")).toBeVisible();
  await travel(page, world, "KeyD", -0.03);
  await page.getByRole("button", { name: "任务", exact: true }).click();
  await page.getByRole("button", { name: "追踪安全岛巡游" }).click();
  await expect(
    page.getByText("下一站：第一座中途安全岛的蓝旗。"),
  ).toBeVisible();
  await goNorth(page, world, -2.12);
  await goNorth(page, world, -3.58, true);
  await expect(world).toHaveAttribute("data-tile", "bridge-0-0");
  const timer = page.getByTestId("bridge-0-0");
  await expect(timer).toBeVisible();
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  const digit = await timer.textContent();
  await page.waitForTimeout(3200);
  await expect(timer).toHaveText(digit);
  await page.getByRole("button", { name: "继续过桥" }).click();
  await expect(timer).toHaveText("2");
  await expect(world).toHaveAttribute("data-tile", "bridge-0-0");
  await goNorth(page, world, -6.13, true);
  await expect(world).toHaveAttribute("data-tile", "bridge-0-1");
  await expect(timer).toHaveCount(0, { timeout: 6000 });
  await expect(page.getByText(/回到安全岛了/)).toBeVisible();
  await expect(world).toHaveAttribute("data-checkpoint", "0");

  for (let segment = 0; segment < 3; segment++) {
    const start = -15 * segment;
    await goNorth(page, world, start - 2.12);
    for (let i = 0; i < 4; i++) {
      await goNorth(page, world, start - [3.58, 6.13, 8.68, 11.23][i], true);
      await expect(world).toHaveAttribute(
        "data-tile",
        `bridge-${segment}-${i}`,
      );
    }
    await goNorth(page, world, start - 13.82, true);
    await expect(world).toHaveAttribute("data-checkpoint", String(segment + 1));
    if (segment === 0) {
      await goNorth(page, world, -14.94);
      await travel(page, world, "KeyD", 7.65);
      await expect(page.getByText("发现爱心云！")).toBeVisible();
      await goNorth(page, world, -16);
      await travel(page, world, "KeyD", 10.05);
      await expect(page.getByText("发现星星云！")).toBeVisible();
      await travel(page, world, "KeyS", -14.16);
      await travel(page, world, "KeyD", 12.55);
      await expect(page.getByText("获得「云形发现家」徽章！")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "打开宝箱机关" }),
      ).toHaveCount(0);
      await expect(
        page.getByText("下一站：第二座中途安全岛的蓝旗。"),
      ).toBeVisible();
      await travel(page, world, "KeyA", 8.53);
      await page.getByRole("button", { name: "挥镐", exact: true }).click();
      await expect(page.getByText("采到云晶 ×1，已放入背包。")).toBeVisible();
      await goNorth(page, world, -14.58);
      await travel(page, world, "KeyA", 0.06);
      await expect(world).toHaveAttribute("data-tile", "island-1");
      await page.goto("/");
      await page.getByRole("button", { name: "开始过桥" }).click();
      await expect(world).toHaveAttribute("data-checkpoint", "1");
      await expect(page.getByText("云形探索 3 / 3")).toBeVisible();
    } else if (segment === 1) {
      await goNorth(page, world, -29.94);
      await travel(page, world, "KeyD", 2.7);
      await page.keyboard.press("f");
      await expect(page.getByText("采到云晶 ×1，已放入背包。")).toBeVisible();
      await travel(page, world, "KeyA", 0.06);
      await page.getByRole("button", { name: "任务", exact: true }).click();
      await expect(
        page.getByText("云晶采集 3 / 3", { exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "返回天空岛", exact: true })
        .click();
    }
  }

  await page.getByRole("button", { name: "打开宝箱机关" }).click();
  const quiz = page.getByRole("dialog", { name: "彩虹宝箱机关" });
  await quiz.getByRole("button", { name: "2", exact: true }).click();
  await expect(quiz.getByRole("status")).toContainText("轮廓");
  for (const value of ["3", "4", "△"])
    await quiz.getByRole("button", { name: value, exact: true }).click();
  await quiz.getByRole("button", { name: "开启彩虹宝箱" }).click();
  await expect(page.getByText(/彩虹方块 ×8/)).toBeVisible();
  await expect.poll(async () => Number(await world.getAttribute("data-chest-angle"))).toBeLessThan(-0.9);
  await page.goto("/");
  await page.getByRole("button", { name: "开始过桥" }).click();
  await expect(page.getByTestId("sky-world")).toHaveAttribute(
    "data-checkpoint",
    "3",
  );
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await page.getByRole("button", { name: "重新挑战第三关" }).click();
  await expect(page.getByTestId("sky-world")).toHaveAttribute(
    "data-checkpoint",
    "0",
  );
  await page.getByRole("button", { name: "背包", exact: true }).click();
  await expect(page.getByRole("button", { name: "彩虹方块 ×8" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "云形发现家 ×1" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "材料", exact: true }).click();
  await expect(page.getByRole("button", { name: "云晶 ×3" })).toBeVisible();
  const save = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)),
    saveKey,
  );
  expect(save.everCompleted).toBe(false);
  expect(save.desert.claims).toEqual([]);
  expect(save.sky).toEqual({
    checkpoint: 0,
    answered: 0,
    claimed: true,
    clouds: ["heart", "star", "rabbit"],
    mined: ["camp", "garden", "second-island"],
  });
});

test("mobile touch moves and jumps without keyboard", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const world = await start(page);
    const box = await page.getByTestId("joystick").boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: box.x + box.width / 2, y: box.y + box.height / 2 - 30 },
      ],
    });
    await expect
      .poll(async () => Number(await world.getAttribute("data-z")))
      .toBeLessThan(-0.3);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: box.x + box.width / 2 - 30, y: box.y + box.height / 2 },
      ],
    });
    await expect
      .poll(async () => Number(await world.getAttribute("data-x")))
      .toBeLessThan(-2);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await page.getByRole("button", { name: "挥镐", exact: true }).tap();
    await expect(page.getByText("采到云晶 ×1，已放入背包。")).toBeVisible();
    await page.getByRole("button", { name: "跳跃" }).tap();
    await expect
      .poll(async () => Number(await world.getAttribute("data-y")))
      .toBeGreaterThan(0.1);
  } finally {
    await page.close();
  }
});
