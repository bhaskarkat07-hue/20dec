import { chromium } from "playwright-core";
import Excel from "exceljs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(60000);
  await page.goto("http://127.0.0.1:3147");
  await page.waitForSelector(".kpi");
  await page.locator("aside button").nth(2).click();
  const list = async () =>
    (
      await page.request.post("http://127.0.0.1:3147/api", {
        headers: { "x-work": "1" },
        data: { action: "list" },
      })
    ).json();
  assert.equal((await list()).local, true);
  page.on("dialog", (d) => d.accept());
  page.on("pageerror", (e) => console.error(e.message));
  for (const format of ["CSV", "Excel"]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: format, exact: true }).click();
    const file = await download;
    assert.equal(await file.failure(), null);
    const name = "Import test " + Date.now();
    const b = new Excel.Workbook(),
      s = b.addWorksheet("Leads");
    s.addRows([
      ["name", "email"],
      [name, Date.now() + "@example.org"],
    ]);
    const csv = format === "CSV";
    const result = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api") &&
        r.request().postData()?.includes('"action":"create"'),
    );
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: csv ? "test.csv" : "test.xlsx",
        mimeType: csv
          ? "text/csv"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer: Buffer.from(await (csv ? b.csv : b.xlsx).writeBuffer()),
      });
    assert.equal((await result).status(), 200);
    const row = (await list()).rows.find((r) => r.name === name);
    assert(row);
    assert.equal(
      (
        await page.request.post("http://127.0.0.1:3147/api", {
          headers: { "x-work": "1" },
          data: { action: "delete", kind: "leads", rows: [row] },
        })
      ).status(),
      200,
    );
    console.log(format, "export and lead import passed");
  }
} finally {
  await browser.close();
}
