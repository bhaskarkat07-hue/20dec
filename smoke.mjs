import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) =>
    console.log("Browser error", e.message.slice(0, 300)),
  );
  page.on("response", async (r) => {
    if (!r.ok())
      console.log(r.status(), r.url(), (await r.text()).slice(0, 300));
  });
  await page.goto("http://127.0.0.1:3147");
  await page.waitForSelector(".kpi");
  await page.screenshot({ path: ".demo-preview.png" });
  console.log("Dashboard loaded", await page.locator(".kpi").allTextContents());
  const request = async (action, kind, rows) => {
    const r = await page.request.post("http://127.0.0.1:3147/api", {
      headers: { "x-work": "1" },
      data: { action, kind, rows },
    });
    const data = await r.json();
    assert(r.ok(), JSON.stringify(data).slice(0, 150));
    return data;
  };
  const list = await request("list");
  assert.equal(list.local, true);
  for (const i of await page.locator("aside button").all()) {
    await i.click();
    await page.waitForTimeout(100);
    assert(await page.locator("h1").count());
  }
  console.log("Navigation passed");
  const name = "Smoke " + Date.now();
  const [item] = await request("create", "leads", [
    {
      name,
      day: "2026-01-01",
      department: "Sales",
      status: "New",
      details: {},
    },
  ]);
  const row = async () =>
    (await request("list")).rows.find((r) => r.id === item.id);
  await request("update", "leads", [{ ...(await row()), status: "Converted" }]);
  assert.equal((await row()).status, "Converted");
  await request("delete", "leads", [await row()]);
  assert.equal(await row(), undefined);
  console.log("HTTP CRUD passed");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector(".kpi");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("Mobile width passed");
} finally {
  await browser.close();
}
