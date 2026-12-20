import { Row, stats, iso, shift, sum, pct } from "../lib/model";
import { health, projection, profitability } from "../lib/intelligence";
import { money, label, split, Bars } from "./overview";
const fmt = (v: number | null) =>
  v == null ? "N/A" : v.toLocaleString("en-IN", { maximumFractionDigits: 1 });
export function Insights({
  current,
  old,
  base,
  end,
}: {
  current: Row[];
  old: Row[];
  base: Row[];
  end: string;
}) {
  const h = health(current, base),
    past = health(old, base),
    months = projection(base, end),
    tasks = current.filter((r) => r.kind === "tasks"),
    reasons = split(
      tasks.filter((r) => r.status !== "Completed" && r.due && r.due < iso()),
      "department",
    );
  return (
    <>
      <section>
        <h3>
          Business health · {fmt(h.score)} / 100{" "}
          {h.complete ? "" : "· Incomplete"}
        </h3>
        <p>
          Previous period {fmt(past.score)} · Each component is capped at 100.
          Missing components are excluded and available weights are rescaled.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Component",
                  "KPI",
                  "Actual %",
                  "Threshold %",
                  "Weight",
                  "Score",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {h.parts.map((p, i) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>
                    {
                      [
                        "Profit margin",
                        "Conversion",
                        "Task completion",
                        "Campaign ROI",
                        "Hours utilised",
                        "Team sales target",
                      ][i]
                    }
                  </td>
                  <td>{fmt(p.value)}</td>
                  <td>{p.threshold}</td>
                  <td>{p.weight}</td>
                  <td>{fmt(p.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h3>Forecast · {end.slice(0, 7)}</h3>
        <p>
          Simple average of the three prior calendar months. A month without
          source records makes the estimate unavailable. No seasonal adjustment.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                {months.map((m) => (
                  <th key={m.start}>{m.start.slice(0, 7)}</th>
                ))}
                <th>Estimate</th>
              </tr>
            </thead>
            <tbody>
              {(
                ["Revenue", "Expenses", "Net cash flow", "Converted"] as const
              ).map((k) => {
                const values = months.map((m) =>
                  m.items.some(
                    (r) =>
                      r.kind === (k === "Converted" ? "leads" : "transactions"),
                  )
                    ? m.metrics[k]
                    : null,
                );
                return (
                  <tr key={k}>
                    <td>{k}</td>
                    {values.map((v, i) => (
                      <td key={i}>{fmt(v)}</td>
                    ))}
                    <td>
                      {values.includes(null)
                        ? "N/A"
                        : fmt(
                            values.reduce<number>((s, v) => s + Number(v), 0) /
                              3,
                          )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {["department", "category", "parent_id"].map((key) => (
        <section key={key}>
          <h3>Profitability by {key === "parent_id" ? "project" : key} · ₹</h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["Group", "Revenue", "Expenses", "Profit", "ROI %"].map(
                    (k) => (
                      <th key={k}>{k}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {profitability(current, key).map((p) => (
                  <tr key={p.name}>
                    <td>{base.find((r) => r.id === p.name)?.name || p.name}</td>
                    <td>{money(p.revenue)}</td>
                    <td>{money(p.cost)}</td>
                    <td>{money(p.profit)}</td>
                    <td>{fmt(p.roi)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section>
        <h3>Delivery risks</h3>
        {!reasons.length
          ? "No past-due tasks in this cohort."
          : reasons.map((p) => (
              <p key={p.name}>
                {p.name} has {p.value} overdue tasks. Review blockers and
                reassign work before adding commitments.
              </p>
            ))}
        <p>{tasks.filter((r) => !r.owner_id).length} tasks without an owner</p>
      </section>
    </>
  );
}
