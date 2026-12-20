import { Row, iso, shift, period, stats, pct, sum, income } from "./model";
export function health(rows: Row[], settings: Row[]) {
  const s = stats(rows),
    employees = rows.filter((r) => r.kind === "employees");
  const values: [string, number | null, number, number][] = [
    ["Finance", s["Margin %"], 25, 20],
    ["Sales", s["Conversion %"], 20, 25],
    ["Operations", s["Completion %"], 20, 90],
    ["Marketing", s["Marketing ROI %"], 15, 100],
    [
      "Manpower",
      employees.every(
        (r) => r.details.available_hours && r.details.productive_hours != null,
      )
        ? pct(
            sum(employees, "productive_hours"),
            sum(employees, "available_hours"),
          )
        : null,
      10,
      80,
    ],
    ["Growth", s["Sales target %"], 10, 100],
  ];
  const parts = values.map(([name, value, w, t]) => {
    const config = settings.find(
      (r) => r.kind === "kpi_definitions" && r.name === name,
    );
    const weight = Number(config?.details.weight ?? w),
      threshold = Number(config?.details.threshold || t);
    return {
      name,
      value,
      weight,
      threshold,
      score:
        value === null || threshold <= 0
          ? null
          : Math.min(100, Math.max(0, (100 * value) / threshold)),
    };
  });
  const included = parts.filter((p) => p.score != null && p.weight > 0);
  const total = included.reduce((v, p) => v + p.weight, 0);
  return {
    parts,
    score: total
      ? included.reduce((v, p) => v + Number(p.score) * p.weight, 0) / total
      : null,
    complete:
      included.length === parts.filter((p) => p.weight > 0).length && !!total,
  };
}
export function projection(rows: Row[], end: string) {
  const months = [];
  let d = period("Month", end)[3];
  for (let i = 0; i < 3; i++) {
    const start = period("Month", d)[0],
      items = rows.filter((r) => r.day >= start && r.day <= d);
    months.push({ start, items, metrics: stats(items) });
    d = shift(start, -1);
  }
  return months;
}
export function profitability(rows: Row[], key: string) {
  const tx = rows.filter((r) => r.kind === "transactions");
  return [
    ...new Set(
      tx.map((r) => (r as any)[key] || r.details[key] || "Unallocated"),
    ),
  ].map((name) => {
    const group = tx.filter(
      (r) => ((r as any)[key] || r.details[key] || "Unallocated") === name,
    );
    const revenue = sum(group.filter(income)),
      cost = sum(group.filter((r) => !income(r)));
    return {
      name,
      revenue,
      cost,
      profit: revenue - cost,
      roi: pct(revenue - cost, cost),
    };
  });
}
