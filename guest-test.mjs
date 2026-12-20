import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const url = "http://127.0.0.1:3159";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3159"],
  {
    windowsHide: true,
    env: { ...process.env, LOCAL_DEMO: "0" },
    stdio: "inherit",
  },
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const page = await browser.newPage();
  page.setDefaultTimeout(60000);
  await page.goto(url);
  await page.waitForSelector(".kpi");
  assert.equal(await page.locator("input[type=password]").count(), 0);
  assert.match(
    await page.locator("article").innerText(),
    /Saved in this browser/,
  );
  await page.getByText("Add entry", { exact: true }).click();
  await page.fill("[name=name]", "Visitor test");
  await page.fill("[name=reference]", "TEMP-100");
  await page.fill("[name=amount]", "10");
  await page.getByText("Save record", { exact: true }).click();
  await page.waitForSelector(".dialog", { state: "hidden" });
  await page.reload();
  await page.waitForSelector(".kpi");
  const find = async (p) =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("work2hire.sample.v1")).rows.some(
        (r) => r.name === "Visitor test",
      ),
    );
  assert(await find(page));
  const other = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await other.goto(url);
  await other.waitForSelector(".kpi");
  assert(!(await find(other)));
  const res = await other.request.post(url + "/api", {
    headers: { "x-work": "1" },
    data: { action: "audit" },
  });
  assert(!res.ok());
  console.log(
    "Direct dashboard, browser persistence, visitor isolation and private API checks passed",
  );
} finally {
  await browser.close();
  server.kill();
}
