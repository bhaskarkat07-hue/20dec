export type Row = {
  parent_id?: string;
  id: string;
  kind: string;
  name: string;
  status: string;
  day: string;
  due?: string;
  department: string;
  owner_id?: string;
  amount: number | null;
  details: Record<string, any>;
  updated_at?: string;
};
export const modules = [
  "Founder Overview",
  "Business Analytics",
  "Sales & CRM",
  "Marketing & Growth",
  "Finance & Accounts",
  "Operations",
  "Projects & Tasks",
  "HR & Employees",
  "Institutional Partnerships",
  "Goals & Targets",
  "AI Business Analyst",
  "Reports & Insights",
  "Business Calendar",
  "Approvals & Decisions",
  "Document Management",
  "Settings & Access Control",
];
export const groups = [
  "",
  "",
  "leads deals contacts deal_activities sales_targets sales_records",
  "campaigns campaign_metrics marketing_channels",
  "tasks projects",
  "tasks projects subtasks task_comments",
  "employees employee_attendance employee_leaves payroll_records",
  "institutions partnerships",
  "goals goal_progress",
  "",
  "report_configurations",
  "calendar_events",
  "approvals decisions",
  "documents",
  "departments kpi_definitions",
];
groups.splice(
  4,
  0,
  "transactions invoices payments budgets vendors customers expense_categories",
);
export const states: Record<string, string> = {
  leads:
    "New|Contacted|Interested|Qualified|Proposal Sent|Negotiation|Converted|Lost|On Hold",
  deals: "Qualified|Proposal Sent|Negotiation|Won|Lost",
  transactions:
    "Income|Expense|Refund|Customer payment|Vendor payment|Salary|Commission",
  invoices: "Outstanding|Paid|Void",
  tasks: "Not Started|In Progress|Pending|Completed|Blocked",
  projects: "Planning|Active|On Hold|Completed|Cancelled",
  approvals: "Pending|Approved|Rejected",
  employee_leaves: "Pending|Approved|Rejected",
  campaigns: "Active|Planned|Completed|Paused",
  goals: "Active|Achieved|Closed",
};
export const fields: Record<string, string> = {
  leads: "email phone organisation source category priority notes history",
  deals: "client probability proposal contract actual_revenue lost_reason",
  campaigns:
    "channel budget leads qualified conversions revenue attribution visits followers notes",
  transactions:
    "settlement category party method reference description recurrence currency receipt",
  invoices: "number customer address gstin items gst_rate",
  tasks: "priority description progress comments attachment completed_on",
  projects: "client budget revenue team progress deliverables notes attachment",
  employees:
    "email phone designation manager skills rating productive_hours available_hours contribution benefits allocation",
  employee_attendance: "check_in check_out",
  employee_leaves: "reason comments",
  payroll_records: "incentives commission deductions benefits",
  institutions: "type location contact email phone history",
  partnerships:
    "type revenue cost students services deliverables renewal history agreement",
  goals: "metric scope actual parent",
  approvals: "type requester comments supporting_document decision_date",
  decisions: "description reason expected_outcome actual_outcome",
  calendar_events: "type location time notes",
  documents: "category version notes",
  kpi_definitions: "weight threshold",
  report_configurations: "module employee project",
};
export const links: Record<string, string> = {
  deals: "leads",
  deal_activities: "deals",
  sales_records: "deals",
  campaign_metrics: "campaigns",
  tasks: "projects",
  subtasks: "tasks",
  task_comments: "tasks",
  transactions: "projects",
  payments: "invoices",
  partnerships: "institutions",
  goal_progress: "goals",
  employee_attendance: "employees",
  employee_leaves: "employees",
  payroll_records: "employees",
  calendar_events: "projects",
  task_attachments: "tasks",
  approval_history: "approvals",
  invoice_items: "invoices",
};
export const kinds = [
  ...new Set(
    (
      groups.join(" ") +
      " notifications audit_logs ai_insights project_members task_attachments approval_history invoice_items kpi_snapshots"
    )
      .trim()
      .split(/ +/),
  ),
];
export const iso = (d = new Date()) =>
  new Date(+d + 19800000).toISOString().slice(0, 10);
export function shift(day: string, n: number) {
  return iso(new Date(Date.parse(day) + 86400000 * n));
}
export function period(unit: string, day = iso()) {
  const d = new Date(day),
    m = d.getUTCMonth(),
    y = d.getUTCFullYear();
  function start(offset: number) {
    return unit === "Day"
      ? shift(day, offset)
      : unit === "Week"
        ? shift(day, (-(d.getUTCDay() + 6) % 7) + 7 * offset)
        : iso(
            new Date(
              Date.UTC(
                y,
                unit === "Month"
                  ? m + offset
                  : unit === "Quarter"
                    ? 3 * (Math.floor(m / 3) + offset)
                    : offset * 12,
                1,
              ),
            ),
          );
  }
  return [start(0), shift(start(1), -1), start(-1), shift(start(0), -1)];
}
export const pct = (a: number, b: number) => (b ? (100 * a) / b : null);
export const sum = (rows: Row[], key = "amount") =>
  rows.reduce(
    (v, r) =>
      v +
      Math.round(
        100 * Number((key === "amount" ? r.amount : r.details[key]) || 0),
      ),
    0,
  ) / 100;
export const income = (r: Row) =>
  ["Income", "Customer payment"].includes(r.status);
export function stats(rows: Row[]) {
  const of = (k: string) => rows.filter((r) => r.kind === k),
    t = of("transactions"),
    l = of("leads"),
    c = l.filter((r) => r.status === "Converted"),
    a = of("campaigns"),
    q = of("tasks"),
    d = of("deals").filter((r) => !["Won", "Lost"].includes(r.status)),
    paid = t.filter((r) => r.details.settlement === "Paid"),
    net = (s: Row[]) =>
      sum(s.filter(income)) - sum(s.filter((r) => !income(r))),
    rev = sum(t.filter(income)),
    cost = sum(t.filter((r) => !income(r))),
    target = sum(of("sales_targets"));
  return {
    Revenue: rev,
    Expenses: cost,
    "Net profit": net(t),
    "Net cash flow": net(paid),
    Partners: of("partnerships").filter((r) => r.status === "Active").length,
    Leads: l.length,
    Converted: c.length,
    "Conversion %": pct(c.length, l.length),
    Enrolments: sum(of("partnerships"), "students"),
    Receivables: sum(
      t.filter((r) => income(r) && r.details.settlement === "Pending"),
    ),
    Employees: of("employees").length,
    "Completion %": pct(
      q.filter((r) => r.status === "Completed").length,
      q.length,
    ),
    "Marketing ROI %": a.every(
      (r) => r.amount != null && r.details.revenue != null,
    )
      ? pct(sum(a, "revenue") - sum(a), sum(a))
      : null,
    "Sales target %": pct(sum(of("sales_records")), target),
    "Margin %": pct(net(t), rev),
    "Weighted forecast": d.every(
      (r) => r.amount != null && r.details.probability != null,
    )
      ? d.reduce(
          (s, r) => s + (Number(r.amount) * r.details.probability) / 100,
          0,
        )
      : null,
    Payables: sum(
      t.filter((r) => !income(r) && r.details.settlement === "Pending"),
    ),
    "Cost per lead": a.every((r) => r.amount != null && r.details.leads != null)
      ? pct(sum(a), 100 * sum(a, "leads"))
      : null,
    "Acquisition cost": a.every(
      (r) => r.amount != null && r.details.conversions != null,
    )
      ? pct(sum(a), 100 * sum(a, "conversions"))
      : null,
    "Average won deal": pct(
      sum(of("deals").filter((r) => r.status === "Won")),
      100 * of("deals").filter((r) => r.status === "Won").length,
    ),
  };
}
export function alerts(rows: Row[]) {
  return rows
    .filter(
      (r) =>
        ([
          "tasks",
          "projects",
          "leads",
          "deals",
          "transactions",
          "invoices",
          "partnerships",
          "calendar_events",
        ].includes(r.kind) &&
          r.due &&
          r.due <= shift(iso(), 7) &&
          ![
            "Completed",
            "Paid",
            "Void",
            "Converted",
            "Lost",
            "Approved",
            "Rejected",
            "Cancelled",
            "Won",
          ].includes(r.status) &&
          r.details.settlement !== "Paid") ||
        (r.kind === "approvals" && r.status === "Pending") ||
        r.status === "Blocked" ||
        (r.kind === "tasks" && !r.owner_id),
    )
    .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
}
