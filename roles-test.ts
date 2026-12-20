import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { open } from "./lib/demo";
import { org, user } from "./lib/seed";
import { health } from "./lib/intelligence";
import { stats, Row } from "./lib/model";
async function check() {
  const db = await open();
  const uid = "00000000-0000-4000-8000-000000000010";
  const count = async (table: string) =>
    (await db.query("select id from " + table)).rows.length;
  await db.exec(`reset role;insert into auth.users values('${uid}');set role authenticated;
 insert into profiles values('${uid}','${org}','Test User','Employee','Operations');
 update tasks set owner_id='${uid}' where name='Confirm workshop mentors';
 set app.uid='${uid}'`);
  assert.equal(await count("tasks"), 1);
  assert.equal(await count("audit_logs"), 0);
  await db.exec("update profiles set role='Founder' where id=auth.uid()");
  assert.equal(await count("transactions"), 0);
  await assert.rejects(
    db.exec(
      `insert into transactions(organisation_id,name,status,day,amount,department,details) values('${org}','Test','Income',current_date,500,'Operations','{"reference":"TEST","settlement":"Paid"}')`,
    ),
  );
  await db.exec("update tasks set details=details||'{\"progress\":50}'");
  assert.equal(await count("tasks where details->>'progress'='50'"), 1);
  for (const [role, table, hidden] of [
    ["Finance", "transactions", "employees"],
    ["HR", "employees", "transactions"],
    ["Manager", "tasks", "leads"],
    ["Department Head", "projects", "transactions"],
  ]) {
    await db.exec(
      `set app.uid='${user}';update profiles set role='${role}' where id='${uid}';set app.uid='${uid}'`,
    );
    assert((await count(table)) > 0, role);
    assert.equal(await count(hidden), 0, role);
  }
  await db.exec(
    "reset role;" +
      readFileSync("automation.sql", "utf8").split("revoke execute")[0] +
      "select send_reminders()",
  );
  const notices = await count("notifications");
  assert(notices > 0);
  await db.exec("select send_reminders()");
  assert.equal(notices, await count("notifications"));
  assert.equal(health([], []).score, null);
  assert.equal(health([], []).complete, false);
  const rows = [
    {
      kind: "campaigns",
      amount: 100,
      details: { revenue: 180, leads: 4, conversions: 2 },
    },
    {
      kind: "deals",
      status: "Negotiation",
      amount: 1000,
      details: { probability: 25 },
    },
  ].map((r, i) => ({
    id: String(i),
    name: r.kind,
    day: "2026-01-01",
    department: "Sales",
    ...r,
    status: r.status || "Active",
  })) satisfies Row[];
  assert.equal(stats(rows)["Acquisition cost"], 50);
  assert.equal(stats(rows)["Marketing ROI %"], 80);
  assert.equal(stats(rows)["Weighted forecast"], 250);
  await db.close();
  console.log("Role matrix, reminders and additional metric checks passed");
}
check().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
