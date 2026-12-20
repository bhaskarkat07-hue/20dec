import { seed, org, user } from "./seed";
import { validate } from "./validate";
import type { Row } from "./model";

const key = "work2hire.sample.v1";
const profile = {
  id: user,
  organisation_id: org,
  name: "Bhaskar",
  role: "Founder",
  department: "Leadership",
};
type Change = {
  entity: string;
  record_id: string;
  created_at: string;
  operation: string;
};
type State = { rows: Row[]; audit: Change[] };

export function guestRequest(
  action: string,
  p: { kind?: string; rows?: Row[] },
) {
  const stored = localStorage.getItem(key);
  const state: State = stored
    ? JSON.parse(stored)
    : { rows: seed(), audit: [] };
  if (action === "list") {
    if (!stored) localStorage.setItem(key, JSON.stringify(state));
    return {
      guest: true,
      local: true,
      profile,
      people: [profile],
      rows: state.rows,
    };
  }
  if (action === "audit") return state.audit;
  if (action === "clear" || action === "reset") {
    state.rows = action === "reset" ? seed() : [];
    state.audit = [];
  } else {
    const kind = p.kind;
    if (
      !kind ||
      !p.rows?.length ||
      !["create", "update", "delete"].includes(action)
    )
      throw Error("Unavailable in sample mode");
    for (const input of p.rows) {
      const id = action === "create" ? crypto.randomUUID() : input.id;
      const index = state.rows.findIndex((r) => r.id === id && r.kind === kind);
      if (
        action !== "create" &&
        (index < 0 || state.rows[index].updated_at !== input.updated_at)
      )
        throw Error("Record changed. Refresh and retry.");
      const now = new Date().toISOString();
      if (action === "delete") {
        if (state.rows.some((r) => r.parent_id === id))
          throw Error("Remove linked records first.");
        state.rows.splice(index, 1);
      } else {
        const row = {
          ...validate(kind, input, org),
          kind,
          id,
          updated_at: now,
        };
        const unique = (
          {
            transactions: "reference",
            leads: "email",
            invoices: "number",
          } as Record<string, string>
        )[kind];
        const normalize = (v: unknown) =>
          String(v ?? "")
            .trim()
            .toLowerCase();
        if (
          unique &&
          row.details[unique] &&
          state.rows.some(
            (r) =>
              r.kind === kind &&
              r.id !== id &&
              normalize(r.details[unique]) === normalize(row.details[unique]),
          )
        )
          throw Error("Duplicate " + unique);
        if (index < 0) state.rows.push(row);
        else state.rows[index] = row;
      }
      state.audit.unshift({
        entity: kind,
        record_id: id,
        created_at: now,
        operation: action,
      });
    }
    state.audit = state.audit.slice(0, 100);
  }
  localStorage.setItem(key, JSON.stringify(state));
  return true;
}
