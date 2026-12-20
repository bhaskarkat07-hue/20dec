import assert from "node:assert/strict";
import { open } from "./lib/demo";
import { stats, pct, period } from "./lib/model";
import { validate } from "./lib/validate";
import { org, user } from "./lib/seed";
async function test() {
  const db = await open();
  const count = async (t: string) =>
    (await db.query("select * from " + t)).rows.length;
  assert.equal(await count("transactions"), 192);
  assert.equal(pct(1, 0), null);
  assert.deepEqual(period("Month", "2024-03-10"), [
    "2024-03-01",
    "2024-03-31",
    "2024-02-01",
    "2024-02-29",
  ]);
  assert.equal(
    validate(
      "invoices",
      {
        name: "x",
        day: "2025-01-01",
        status: "Paid",
        department: "X",
        details: {
          items: "Course|2|50",
          number: "1",
          customer: "x",
          gst_rate: "18",
        },
      },
      org,
    ).amount,
    118,
  );
  const rows = (
    await db.query("select *, 'transactions' as kind from transactions")
  ).rows;
  assert.equal(
    stats(rows as any)["Net profit"],
    Number(
      (
        await db.query(
          "select sum(case when status='Income' then amount else -amount end) s from transactions",
        )
      ).rows.map((r: any) => r.s)[0],
    ),
  );
  await db.exec(
    `insert into leads(organisation_id,name,day,status,department) values('${org}','Test',current_date,'New','Sales');update leads set status='Lost' where name='Test';delete from leads where name='Test'`,
  );
  assert.equal(await count("audit_logs where operation='DELETE'"), 1);
  await assert.rejects(
    db.exec(
      'update transactions set details=details||\'{"reference":"same"}\'',
    ),
  );
  await db.exec(
    `reset role;update profiles set role='Employee' where id='${user}';set role authenticated`,
  );
  assert.equal(await count("transactions"), 0);
  await db.exec("update tasks set status='Completed'");
  await assert.rejects(db.exec("update tasks set owner_id=null"));
  await db.exec(
    `reset role;insert into organisations values('00000000-0000-4000-8000-000000000003','Other');update profiles set role='Founder',organisation_id='00000000-0000-4000-8000-000000000003' where false;insert into auth.users values('00000000-0000-4000-8000-000000000004');insert into profiles values('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003','B','Founder','X');set app.uid='00000000-0000-4000-8000-000000000004';set role authenticated`,
  );
  assert.equal(await count("leads"), 0);
  await db.close();
  console.log("Database and calculation tests passed");
}
test().catch((e) => {
  console.error(e.message, e.stack?.slice(0, 600));
  process.exit(1);
});
