import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(10000);
  await p.goto("http://127.0.0.1:3147");
  await p.waitForSelector(".kpi");
  const menu = p.getByLabel("Toggle navigation");
  const check = async (w, i) => {
    const overflow = await p.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      ...[
        ...document.querySelectorAll(
          ".dialog,.records,.heading,.tools,.kpi,header",
        ),
      ].map((e) => e.scrollWidth - e.clientWidth),
    ]);
    if (Math.max(...overflow) > 1) console.log("overflow", w, i, overflow);
  };
  for (const w of [390, 320, 768, 900, 1024, 1440]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(180);
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
      if (w <= 1100) await menu.tap();
      await p.locator("aside button").nth(i).tap();
      await check(w, i);
      if (w === 390 && [0, 2].includes(i)) {
        await p.waitForTimeout(400);
        await p.screenshot({ path: ".demo-mobile" + i + ".png" });
      }
      if (i === 2) {
        await p.locator(".records td button").first().tap();
        await p.waitForSelector(".dialog");
        await check(w, "edit");
        await p.getByText("Cancel", { exact: true }).tap();
      }
    }
    console.log(w, "navigation and editor passed");
  }
} finally {
  await browser.close();
}

