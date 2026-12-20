import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { demo } from "../../lib/demo";
import { kinds, stats, iso, period } from "../../lib/model";
import { validate } from "../../lib/validate";
import { org, user } from "../../lib/seed";
const reply = (data: any, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const limits = new Map<string, number>();
export async function POST(req: Request) {
  try {
    const local =
      process.env.LOCAL_DEMO === "1" &&
      !process.env.VERCEL &&
      process.env.NODE_ENV === "development";
    if (
      req.headers.get("x-work") !== "1" ||
      (local &&
        !/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.get("host") || ""))
    )
      return reply("Forbidden", 403);
    const jar = await cookies(),
      token = jar.get("work")?.value;
    const form = req.headers.get("content-type")?.startsWith("multipart")
      ? await req.formData()
      : null;
    const b = form ? { action: "upload" } : await req.json(),
      { action, kind: k } = b;
    if (action === "logout") {
      jar.delete("work");
      return reply(true);
    }
    const url = process.env.SUPABASE_URL,
      key = process.env.SUPABASE_ANON_KEY;
    if (!local && action === "list" && (!token || !url || !key))
      return reply({ guest: true });
    if (!local && (!url || !key))
      return reply("Configure Supabase or run npm run demo", 503);
    const db = local
      ? null
      : createClient(url!, key!, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            headers: token ? { Authorization: "Bearer " + token } : {},
          },
        });
    if (action === "login" && db) {
      const { data } = await db.auth.signInWithPassword({
        email: b.email,
        password: b.password,
      });
      if (!data.session) return reply("Invalid credentials", 401);
      jar.set("work", data.session.access_token, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: data.session.expires_in,
        path: "/",
      });
      return reply(true);
    }
    let profile: any = {
        id: user,
        organisation_id: org,
        name: "Bhaskar",
        role: "Founder",
        department: "Leadership",
      },
      people = [profile];
    if (db) {
      if (!token) return reply("Sign in", 401);
      const { data } = await db.auth.getUser(token);
      if (!data.user) return reply("Please sign in again", 401);
      people = (await db.from("profiles").select("*")).data || [];
      profile = people.find((p) => p.id === data.user!.id);
      if (!profile) return reply("Membership required", 403);
    }
    const oid = profile.organisation_id;
    if (db && action === "membership" && profile.role === "Founder") {
      const { id, name, role, department } = b.values;
      if (!id || id === profile.id || !name?.trim() || !department?.trim())
        throw Error();
      const table = db.from("profiles");
      const { error, data } = await (
        b.update
          ? table.update({ name, role, department }).eq("id", id)
          : table.insert({ id, name, role, department, organisation_id: oid })
      ).select("id");
      if (error || !data?.length) throw Error();
      return reply(true);
    }
    if (action === "list" || action === "ask") {
      let rows: any[] = [];
      if (db) {
        const tables = kinds.filter((t) => t !== "audit_logs");
        for (let i = 0; i < tables.length; i += 6)
          await Promise.all(
            tables.slice(i, i + 6).map(async (kind) => {
              for (let j = 0; ; j += 500) {
                let { data, error } = await db
                  .from(kind)
                  .select("*")
                  .order("id")
                  .range(j, j + 499);
                if (error || !data) throw Error();
                rows.push(...data.map((r) => ({ ...r, kind })));
                if (data.length < 500) break;
              }
            }),
          );
      } else rows = await demo("list", "", []);
      if (action === "list") return reply({ rows, people, profile, local });
      if (
        local ||
        !process.env.OPENAI_API_KEY ||
        !process.env.OPENAI_MODEL ||
        profile.role !== "Founder"
      )
        return reply(
          "Live founder access and configured AI credentials required",
          403,
        );
      const key = profile.id + Math.floor(Date.now() / 60000),
        count = limits.get(key) || 0;
      if (count >= 5) return reply("Try again next minute", 429);
      limits.set(key, count + 1);
      const [start, , prev, end] = period("Month");
      const result = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.OPENAI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL,
          store: false,
          messages: [
            {
              role: "system",
              content:
                "Use only these INR aggregates. State missing evidence. Never invent causes. Give observation, numbers, impact, priority and next action. Forecast is probability weighted. " +
                JSON.stringify({
                  monthToDate: stats(
                    rows.filter((r) => r.day >= start && r.day <= iso()),
                  ),
                  previousFullMonth: stats(
                    rows.filter((r) => r.day >= prev && r.day <= end),
                  ),
                }),
            },
            { role: "user", content: String(b.question).slice(0, 800) },
          ],
        }),
      });
      if (!result.ok) return reply("Analyst unavailable", 502);
      return reply((await result.json()).choices[0].message.content);
    }
    if (action === "audit")
      return reply(
        db
          ? (
              await db
                .from("audit_logs")
                .select("entity,operation,actor,record_id,created_at")
                .order("created_at", { ascending: false })
                .limit(100)
            ).data
          : await demo(action, "", []),
      );
    if (local && ["clear", "reset"].includes(action))
      return reply(await demo(action, "", []));
    if (db && action === "upload") {
      const f = form!.get("file") as File;
      if (
        !f ||
        f.size > 5242880 ||
        !["application/pdf", "image/png", "image/jpeg"].includes(f.type)
      )
        throw Error();
      const { data, error } = await db.storage
        .from("business")
        .upload(oid + "/" + crypto.randomUUID(), f);
      if (error) throw error;
      return reply(data.path);
    }
    if (db && action === "download") {
      const { data, error } = await db.storage
        .from("business")
        .createSignedUrl(b.path, 60, { download: true });
      if (error) throw error;
      return reply(data.signedUrl);
    }
    if (
      !kinds.includes(k) ||
      k === "audit_logs" ||
      !["create", "update", "delete"].includes(action) ||
      !b.rows?.length ||
      b.rows.length > 500
    )
      throw Error();
    const data = b.rows.map((r: any) =>
      action === "delete"
        ? { id: r.id, updated_at: r.updated_at }
        : {
            ...validate(k, r, oid),
            ...(action === "update"
              ? { id: r.id, updated_at: r.updated_at }
              : {}),
          },
    );
    if (!db) return reply(await demo(action, k, data));
    const { id, updated_at, ...rest } = data[0];
    const table = db.from(k);
    const result = await (
      action === "create"
        ? table.insert(data)
        : (action === "update" ? table.update(rest) : table.delete())
            .eq("id", id)
            .eq("updated_at", updated_at)
    ).select("id");
    if (result.error || !result.data?.length) throw result.error || Error();
    return reply(result.data);
  } catch (e: any) {
    console.warn("Request failed", e?.code || "validation");
    return reply(
      e?.code === "23505"
        ? "Duplicate email, reference or invoice number"
        : "Check required fields, linked records and permissions. Refresh if the record changed.",
      400,
    );
  }
}
