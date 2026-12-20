import { states, kinds, links } from "./model";
export function validate(k: string, x: any, organisation_id: string) {
  const details = { ...x.details };
  let amount = x.amount == null || x.amount === "" ? null : Number(x.amount);
  if (
    !kinds.includes(k) ||
    k === "audit_logs" ||
    !x.name?.trim() ||
    !x.department?.trim() ||
    !x.status ||
    !/^\d{4}-\d\d-\d\d$/.test(x.day) ||
    (states[k] && !states[k].split("|").includes(x.status)) ||
    (amount !== null && (!Number.isFinite(amount) || amount < 0)) ||
    JSON.stringify(details).length > 20000 ||
    Object.values(details).some(
      (v) => typeof v !== "string" && typeof v !== "number",
    )
  )
    throw Error("Invalid");
  for (const key of "progress probability budget leads conversions revenue students cost actual gst_rate qualified available_hours productive_hours weight threshold".split(
    " ",
  ))
    if (
      details[key] != null &&
      (!Number.isFinite(+details[key]) ||
        +details[key] < 0 ||
        (["probability", "progress"].includes(key) && +details[key] > 100))
    )
      throw Error("Invalid");
  if (
    k === "transactions" &&
    (!details.reference?.trim() ||
      !["Paid", "Pending"].includes(details.settlement) ||
      !amount ||
      (details.currency && details.currency !== "INR"))
  )
    throw Error("Invalid");
  if (k === "invoices") {
    if (
      !details.number ||
      !details.customer ||
      !details.items ||
      details.gst_rate == null
    )
      throw Error("Invalid");
    let base = 0;
    for (const line of details.items.split("\n")) {
      const [name, q, p] = line.split("|");
      if (!name || !(+q > 0) || !(+p >= 0) || !Number.isFinite(q * p))
        throw Error("Invalid");
      base += Math.round(q * p * 100);
    }
    amount = (base + Math.round((base * details.gst_rate) / 100)) / 100;
  }
  return {
    organisation_id,
    name: x.name.trim(),
    status: x.status,
    day: x.day,
    due: x.due || null,
    department: x.department,
    amount,
    owner_id: x.owner_id || null,
    parent_id: links[k] ? x.parent_id || null : null,
    details,
  };
}
