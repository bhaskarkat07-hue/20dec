import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { seed, user, org } from "./seed";
import { kinds } from "./model";
export async function open(path?: string) {
  const db = new PGlite(path);
  await db.waitReady;
  if (
    !(await db.query("select 1 from pg_namespace where nspname='auth'")).rows
      .length
  )
    await db.transaction(async (tx) => {
      await tx.exec(
        `create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values('${user}');
create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;
grant usage on schema auth to authenticated;
select set_config('app.uid','${user}',false);
` +
          readFileSync("migration.sql", "utf8").split(
            "insert into storage.buckets",
          )[0] +
          `
insert into organisations values('${org}','Demo');insert into profiles values('${user}','${org}','Bhaskar','Founder','Leadership');`,
      );
      await populate(tx);
    });
  await db.exec(
    `select set_config('app.uid','${user}',false);set role authenticated`,
  );
  return db;
}
export async function populate(tx: any) {
  for (const k of new Set<string>(sample.map((r) => r.kind))) {
    const data = sample.filter((r) => r.kind === k);
    if (data.length) await insert(tx, k, data);
  }
}
const sample = seed();
export async function insert(tx: any, k: string, data: any[]) {
  return tx.query(
    `insert into ${k}(id,organisation_id,name,day,due,status,amount,department,owner_id,parent_id,details)
select coalesce(id,gen_random_uuid()),organisation_id,name,day,due,status,amount,department,owner_id,parent_id,details from jsonb_populate_recordset(null::${k},$1) returning id`,
    [JSON.stringify(data)],
  );
}
export async function demo(action: string, k: string, data: any[]) {
  const g = globalThis as any;
  const db: PGlite = await (g.workdb ??= open(".demo-db"));
  if (action === "reset" || action === "clear")
    return db.transaction(async (tx) => {
      await tx.exec(
        "reset role;truncate " + kinds.join(",") + ";set role authenticated",
      );
      if (action === "reset") await populate(tx);
      return { ok: true };
    });
  if (action === "list")
    return (
      await db.query(
        kinds
          .filter((x) => x !== "audit_logs")
          .map(
            (x) =>
              `select to_jsonb(t)||jsonb_build_object('kind','${x}') as r from ${x} t`,
          )
          .join(" union all "),
      )
    ).rows.map((x: any) => x.r);
  if (action === "audit")
    return (
      await db.query(
        "select entity,operation,actor,created_at,record_id from audit_logs order by created_at desc limit 100",
      )
    ).rows;
  if (action === "create") return (await insert(db, k, data)).rows;
  const { id, updated_at, ...r } = data[0];
  const result = await db.query(
    action === "delete"
      ? `delete from ${k} where id=$1 and updated_at=$2 returning id`
      : `update ${k} set name=$3,status=$4,day=$5,due=$6,amount=$7,department=$8,owner_id=$9,parent_id=$10,details=$11 where id=$1 and updated_at=$2 returning id`,
    action === "delete"
      ? [id, updated_at]
      : [
          id,
          updated_at,
          r.name,
          r.status,
          r.day,
          r.due,
          r.amount,
          r.department,
          r.owner_id,
          r.parent_id,
          JSON.stringify(r.details),
        ],
  );
  if (!result.rows.length) throw Error("Conflict");
  return result.rows;
}

