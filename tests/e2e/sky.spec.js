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

async function goNorth(page, world, target, jump = false) {
  await world.evaluate((el, z) => {
    const observer = new MutationObserver(() => {
      if (Number(el.dataset.z) <= z) {
        window.dispatchEvent(
          new KeyboardEvent("keyup", { code: "KeyW", bubbles: true }),
        );
        observer.disconnect();
      }
    });
    observer.observe(el, { attributes: true, attributeFilter: ["data-z"] });
    setTimeout(() => observer.disconnect(), 7000);
  }, target);
  await page.keyboard.down("w");
  try {
    if (jump) await page.keyboard.press("Space");
    await expect
      .poll(async () => Number(await world.getAttribute("data-z")), {
        timeout: 6000,
      })
      .toBeLessThanOrEqual(target);
  } finally {
    await page.keyboard.up("w");
  }
  await expect(world).toHaveAttribute("data-grounded", "true", {
    timeout: 4000,
  });
}

test("all three bridges, checkpoint retry, questions and permanent rainbow reward", async ({
  page,
}) => {
  const world = await start(page);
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
  await expect(timer).toHaveCount(0, { timeout: 5000 });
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
  }

  await page.getByRole("button", { name: "打开宝箱机关" }).click();
  const quiz = page.getByRole("dialog", { name: "彩虹宝箱机关" });
  await quiz.getByRole("button", { name: "2", exact: true }).click();
  await expect(quiz.getByRole("status")).toContainText("轮廓");
  for (const value of ["3", "4", "△"])
    await quiz.getByRole("button", { name: value, exact: true }).click();
  await quiz.getByRole("button", { name: "开启彩虹宝箱" }).click();
  await expect(page.getByText(/彩虹方块 ×8/)).toBeVisible();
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
  const save = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)),
    saveKey,
  );
  expect(save.everCompleted).toBe(false);
  expect(save.desert.claims).toEqual([]);
  expect(save.sky).toEqual({ checkpoint: 0, answered: 0, claimed: true });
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
    await page.getByRole("button", { name: "跳跃" }).tap();
    await expect
      .poll(async () => Number(await world.getAttribute("data-y")))
      .toBeGreaterThan(0.1);
  } finally {
    await page.close();
  }
});
