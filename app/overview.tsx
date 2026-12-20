import { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  IndianRupee,
  Wallet,
  TrendingUp,
  Landmark,
  Users,
  ChevronRight,
  Clock3,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import {
  Row,
  stats,
  shift,
  iso,
  sum,
  income,
  alerts,
  states,
} from "../lib/model";
export const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const label = (s: string) =>
  s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
const colors = [
  "#2364ed",
  "#0eaa80",
  "#8864e9",
  "#ee942b",
  "#629dfd",
  "#f15f72",
];
export function split(rows: Row[], key: string, amount = false) {
  return [
    ...new Set(
      rows.map((r) => String((r as any)[key] || r.details[key] || "Other")),
    ),
  ]
    .map((name) => {
      let a = rows.filter(
        (r) => String((r as any)[key] || r.details[key] || "Other") === name,
      );
      return { name, value: amount ? sum(a) : a.length };
    })
    .sort((a, b) => b.value - a.value);
}
export function Bars({
  data,
  title,
  c = 0,
}: {
  data: any[];
  title: string;
  c?: number;
}) {
  return (
    <section>
      <h3>{title}</h3>
      {!data.length
        ? "No records in this period"
        : data.slice(0, 8).map(({ name, value }) => (
            <div key={name} className="bar">
              <div className="flex justify-between">
                {name}
                <b>{value.toLocaleString("en-IN")}</b>
              </div>
              <div className="track">
                <div
                  style={{
                    width: (100 * value) / (data[0].value || 1) + "%",
                    background: colors[c],
                  }}
                />
              </div>
            </div>
          ))}
    </section>
  );
}
export function Attention({
  rows,
  edit,
}: {
  rows: Row[];
  edit: (r: Row) => void;
}) {
  const [more, toggle] = useState(false),
    list = alerts(rows);
  return (
    <section>
      <h3>
        Action centre <small className="red">{list.length}</small>
      </h3>
      {!list.length
        ? "No pending alerts"
        : list.slice(0, more ? undefined : 4).map((r) => {
            const urgent = (r.due && r.due < iso()) || r.status === "Blocked";
            return (
              <button key={r.id} className="alert" onClick={() => edit(r)}>
                <span className={urgent ? "red" : "amber"}>
                  {urgent ? <AlertCircle /> : <Clock3 />}
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block truncate">{r.name}</b>
                  <p>
                    {urgent ? "Critical" : "Upcoming"} · {r.due || r.status}
                  </p>
                </div>
                <ChevronRight />
              </button>
            );
          })}
      {list.length > 4 && (
        <button className="link" onClick={() => toggle(!more)}>
          {more ? "Show fewer" : "View all actions →"}
        </button>
      )}
    </section>
  );
}
export function Overview({
  rows,
  old,
  all,
  edit,
  start,
  end,
}: {
  rows: Row[];
  old: Row[];
  all: Row[];
  edit: (r: Row) => void;
  start: string;
  end: string;
}) {
  const [more, set] = useState(false),
    a = stats(rows),
    b = stats(old),
    days = Math.max(1, 1 + (Date.parse(end) - Date.parse(start)) / 86400000),
    step = Math.max(1, Math.ceil(days / 31));
  const trend = Array.from({ length: Math.ceil(days / step) }, (_, i) => {
    const day = shift(start, i * step),
      s = stats(rows.filter((r) => r.day >= day && r.day < shift(day, step)));
    return {
      name: new Date(day).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
      ...s,
    };
  });
  const tx = rows.filter((r) => r.kind === "transactions"),
    expense = split(
      tx.filter((r) => !income(r)),
      "category",
      true,
    ),
    today = all.filter((r) => r.day === iso()),
    daily = stats(today);
  return (
    <>
      <div className="cards">
        {(Object.keys(a) as (keyof typeof a)[])
          .slice(0, more ? undefined : 4)
          .map((key, i) => {
            const Icon = [IndianRupee, Wallet, TrendingUp, Landmark, Users][
                i % 5
              ],
              v = a[key],
              prev = b[key],
              change =
                v != null && prev ? (100 * (v - prev)) / Math.abs(prev) : null,
              format = (n: number | null) =>
                n == null
                  ? "N/A"
                  : key.includes("%")
                    ? n.toFixed(1) + "%"
                    : [4, 5, 6, 8, 10].includes(i)
                      ? String(n)
                      : money(n);
            const col =
                colors[i % 4 === 1 ? 3 : i % 4 === 2 ? 1 : i % 4 === 3 ? 2 : 0],
              points = trend.map((t) => t[key] ?? 0),
              lo = Math.min(...points),
              hi = Math.max(...points);
            return (
              <section
                className="kpi"
                key={key}
                title={
                  [
                    "Income and customer payments, including pending",
                    "All non-income entries including refunds",
                    "Revenue less expenses",
                    "Paid receipts less paid outflows",
                  ][i] || key + " · records dated within selected period"
                }
              >
                <div className="flex items-center gap-2">
                  <span style={{ background: col + "13", color: col }}>
                    <Icon />
                  </span>
                  {key}
                </div>
                <strong>{format(v)}</strong>
                <svg viewBox="0 0 100 34" className="spark">
                  <polyline
                    fill="none"
                    stroke={col}
                    strokeWidth="2"
                    points={points
                      .map((p, j) =>
                        [
                          (j * 100) / (points.length - 1 || 1),
                          31 - (27 * (p - lo)) / (hi - lo || 1),
                        ].join(","),
                      )
                      .join(" ")}
                  />
                </svg>
                <div className="flex gap-2 items-center">
                  <small
                    className={
                      change == null
                        ? ""
                        : change >= 0 !== (i === 1)
                          ? "green"
                          : "red"
                    }
                  >
                    {change == null ? (
                      "N/A"
                    ) : (
                      <>
                        {change >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}
                        {Math.abs(change).toFixed(1)}%
                      </>
                    )}
                  </small>
                  <p>vs {format(prev)}</p>
                </div>
              </section>
            );
          })}
      </div>
      <button className="link self-end" onClick={() => set(!more)}>
        {more ? "Fewer metrics ↑" : "Show all metrics ↓"}
      </button>
      <div className="wide">
        <section>
          <h3>Revenue vs expenses</h3>
          <div className="flex gap-4 mb-5">
            <p style={{ color: colors[0] }}>● Revenue</p>
            <p style={{ color: colors[1] }}>● Expenses</p>
          </div>
          <ResponsiveContainer width="100%" height={236}>
            <AreaChart data={trend}>
              <CartesianGrid vertical={false} strokeDasharray="4 4" />
              <XAxis dataKey="name" minTickGap={24} />
              <YAxis
                tickFormatter={(v) =>
                  v >= 1000 ? "₹" + v / 1000 + "k" : "₹" + v
                }
              />
              <Tooltip formatter={(v) => money(Number(v))} />
              {["Revenue", "Expenses"].map((k, i) => (
                <Area
                  key={k}
                  dataKey={k}
                  stroke={colors[i]}
                  fill={colors[i]}
                  fillOpacity={0.07}
                  strokeWidth={2.5}
                  type="monotone"
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
          <p>{step}-day totals · includes pending entries</p>
        </section>
        <Attention rows={all} edit={edit} />
      </div>
      <div className="three">
        <Bars
          title="Sales pipeline · leads"
          data={split(
            rows.filter((r) => r.kind === "leads"),
            "status",
          )}
        />
        <section>
          <h3>Expense distribution</h3>
          {expense.length ? (
            <>
              <ResponsiveContainer width="100%" height={155}>
                <PieChart>
                  <Pie
                    data={expense}
                    innerRadius={48}
                    outerRadius={72}
                    dataKey="value"
                    paddingAngle={3}
                  >
                    {expense.map((e, i) => (
                      <Cell key={e.name} fill={colors[i % 6]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              {expense.map((e, i) => (
                <div key={e.name} className="flex justify-between">
                  <span style={{ color: colors[i % 6] }}>● {e.name}</span>
                  {money(e.value)}
                </div>
              ))}
            </>
          ) : (
            "No expenses"
          )}
        </section>
        <Bars
          title="Campaign revenue · ₹"
          data={split(
            rows
              .filter((r) => r.kind === "campaigns")
              .map((r) => ({ ...r, amount: r.details.revenue })),
            "channel",
            true,
          )}
          c={1}
        />
      </div>
      <section>
        <h3>Daily briefing · {iso()}</h3>
        {money(daily.Revenue)} revenue · {money(daily.Expenses)} expenses ·{" "}
        {daily.Leads} leads · {today.filter((r) => r.status === "Won").length}{" "}
        won deals ·{" "}
        {
          all.filter(
            (r) => r.kind === "tasks" && r.details.completed_on === iso(),
          ).length
        }{" "}
        completed tasks ·{" "}
        {alerts(all).filter((r) => r.due && r.due < iso()).length} past due
      </section>
    </>
  );
}
