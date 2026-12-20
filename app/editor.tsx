import { Row, links, fields, states, iso } from "../lib/model";
import { label, money } from "./overview";
import { X } from "lucide-react";
import { guestRequest } from "../lib/guest";
let guest = false;
export async function api(action: string, p: any = {}) {
  if (guest) return guestRequest(action, p);
  const response = await fetch("/api", {
    method: "POST",
    headers: { "x-work": "1" },
    body: p instanceof FormData ? p : JSON.stringify({ action, ...p }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data);
  if (action === "list" && data.guest) {
    guest = true;
    return guestRequest(action, p);
  }
  return data;
}
const choices: Record<string, string> = {
  settlement: "Paid|Pending",
  priority: "Low|Medium|High|Critical",
  channel:
    "Instagram|LinkedIn|Facebook|Google Ads|Meta Ads|Email|WhatsApp|Cold Calling|Influencer Marketing|Events and Seminars|Organic Website Traffic|Referral Marketing|Other",
};
export function Editor({
  r,
  close,
  save,
  people,
  rows,
  local,
  error,
  busy,
}: any) {
  const k = r.kind,
    keys = fields[k]?.split(" ") || ["notes"],
    invoice = k === "invoices";
  return (
    <div className="overlay">
      <form
        className="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget),
            obj: any = Object.fromEntries(form);
          const details = { ...r.details };
          for (const key of keys) {
            if (obj[key]) details[key] = obj[key];
            else delete details[key];
            delete obj[key];
          }
          if (
            k === "tasks" &&
            obj.status === "Completed" &&
            r.status !== "Completed"
          )
            details.completed_on = iso();
          delete obj.file;
          save(r.id ? "update" : "create", { ...r, ...obj, details }, form);
        }}
      >
        <div className="flex justify-between items-start">
          <h2>
            {r.id ? "Edit" : "New"} · {label(k)}
          </h2>
          <button type="button" onClick={close}>
            <X />
          </button>
        </div>
        {r.id && <p>{r.id}</p>}
        <div className="grid sm:grid-cols-2 gap-3 my-5">
          {[
            "name",
            "status",
            "day",
            "due",
            "department",
            "owner_id",
            ...(links[k] ? ["parent_id"] : []),
            ...(invoice ? [] : ["amount"]),
            ...keys,
          ].map((key) => {
            const options = key === "status" ? states[k] : choices[key],
              value = r[key] ?? r.details?.[key] ?? "",
              required =
                ["name", "day", "department", "status"].includes(key) ||
                (invoice &&
                  ["items", "gst_rate", "number", "customer"].includes(key)) ||
                (k === "transactions" &&
                  ["amount", "reference", "settlement"].includes(key));
            return (
              <label key={key}>
                {(
                  {
                    day: "Record date",
                    due: "Due / end date",
                    owner_id: "Assigned to",
                    parent_id: label(links[k] || ""),
                    amount:
                      k === "campaigns"
                        ? "Spend (₹)"
                        : k === "goals"
                          ? "Target"
                          : "Amount (₹)",
                    items: "One item per line · name|qty|price",
                    gst_rate: "GST (%)",
                  } as any
                )[key] || label(key)}
                {required ? " *" : ""}
                {options ? (
                  <select name={key} defaultValue={value}>
                    {options.split("|").map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                ) : key === "owner_id" || key === "parent_id" ? (
                  <select name={key} defaultValue={value}>
                    <option value="">Unassigned</option>
                    {(key === "owner_id"
                      ? people
                      : rows.filter((x: Row) => x.kind === links[k])
                    ).map((x: Row) => (
                      <option value={x.id} key={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                ) : [
                    "items",
                    "notes",
                    "comments",
                    "history",
                    "description",
                  ].includes(key) ? (
                  <textarea
                    required={required}
                    name={key}
                    defaultValue={value}
                  />
                ) : (
                  <input
                    name={key}
                    required={required}
                    defaultValue={value}
                    type={
                      ["day", "due", "completed_on", "decision_date"].includes(
                        key,
                      )
                        ? "date"
                        : key === "email"
                          ? "email"
                          : key === "amount"
                            ? "number"
                            : "text"
                    }
                    step="0.01"
                  />
                )}
              </label>
            );
          })}
        </div>
        {!local && k === "documents" && (
          <input
            type="file"
            name="file"
            required={!r.id}
            accept="application/pdf,image/png,image/jpeg"
          />
        )}
        {r.details?.path && (
          <button
            type="button"
            onClick={async () =>
              location.assign(await api("download", { path: r.details.path }))
            }
          >
            Download
          </button>
        )}
        {invoice && r.id && (
          <button type="button" onClick={() => window.print()}>
            Print saved invoice · {money(+r.amount)} / PDF
          </button>
        )}
        {error && <p className="red">{error}</p>}
        <footer>
          {r.id && (
            <button
              className="red"
              disabled={busy}
              type="button"
              onClick={() =>
                confirm("Delete this record permanently?") && save("delete", r)
              }
            >
              Delete
            </button>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className="primary">
            Save record
          </button>
        </footer>
      </form>
      {invoice && (
        <div className="invoice">
          <h1>Work2Hire · Invoice {r.details.number}</h1>
          {r.day} · Due {r.due}
          <h2>{r.details.customer}</h2>
          {r.details.address} · GSTIN {r.details.gstin}
          <pre>{r.details.items}</pre>GST {r.details.gst_rate}%
          <h2>Total {money(+r.amount)}</h2>
          {r.status}
        </div>
      )}
    </div>
  );
}
export async function sheet(rows: Row[], file?: File, csv = false) {
  const { Workbook } = await import("exceljs"),
    book = new Workbook();
  if (file) {
    if (file.size > 2000000) throw Error("Maximum 2 MB");
    if (file.name.endsWith(".csv")) {
      const data = await file.text(),
        s = book.addWorksheet(),
        line: string[] = [];
      let v = "",
        quote = false;
      for (let i = 0; i <= data.length; i++) {
        let c = data[i] ?? "\n";
        if (c === '"') {
          if (quote && data[i + 1] === '"') {
            v += '"';
            i++;
          } else quote = !quote;
        } else if (!quote && (c === "," || c === "\n")) {
          line.push(v.trim());
          v = "";
          if (c === "\n") {
            s.addRow([...line]);
            line.length = 0;
          }
        } else v += c;
      }
      if (quote) throw Error("Unclosed quote");
    } else await book.xlsx.load(await file.arrayBuffer());
    const s = book.worksheets[0],
      out: any[] = [];
    s.eachRow((row, i) => {
      if (i === 1) return;
      const r: any = {
        details: {},
        department: "Sales",
        day: iso(),
        status: "New",
      };
      row.eachCell((cell, j) => {
        let key = s.getRow(1).getCell(j).text.trim().toLowerCase();
        if (
          ["name", "department", "day", "due", "amount", "status"].includes(key)
        )
          r[key] = cell.text;
        else if (fields.leads.split(" ").includes(key))
          r.details[key] = cell.text;
      });
      if (r.name) out.push(r);
    });
    if (!out.length || out.length > 500)
      throw Error("Expected 1–500 leads with a name column");
    return out;
  }
  const s = book.addWorksheet("Work2Hire"),
    flat = rows.map(({ details, ...r }) => ({ ...details, ...r })),
    keys = [...new Set(flat.flatMap(Object.keys))];
  s.addRow(keys);
  for (const row of flat)
    s.addRow(
      keys.map((key) => {
        const v = (row as any)[key];
        return typeof v === "string" && /^[\s=+@-]/.test(v) ? "'" + v : v;
      }),
    );
  const buffer = await (csv ? book.csv : book.xlsx).writeBuffer();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([buffer as BlobPart]));
  link.download = "Work2Hire." + (csv ? "csv" : "xlsx");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return [];
}
