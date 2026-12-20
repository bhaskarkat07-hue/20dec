import { iso, shift, Row } from "./model";
export const org = "00000000-0000-4000-8000-000000000001",
  user = "00000000-0000-4000-8000-000000000002";
export function seed() {
  let rows: any[] = [];
  function add(
    kind: string,
    name: string,
    status: string,
    day: string,
    amount: number | null,
    details: any = {},
    due?: string,
    department = "Sales",
    parent_id?: string,
  ) {
    const id = crypto.randomUUID();
    rows.push({
      id,
      kind,
      name,
      status,
      day,
      amount,
      details,
      due: due || null,
      department,
      parent_id: parent_id || null,
      owner_id: user,
      organisation_id: org,
    });
    return id;
  }
  const names = [
      "Aditi Rao",
      "Kabir Shah",
      "Meera Iyer",
      "Nikhil Das",
      "Sara Khan",
      "Priya Nair",
    ],
    schools = [
      "Deccan College",
      "Pioneer Institute",
      "Lakeside University",
      "Aspire Academy",
      "Meridian College",
      "Riverdale Institute",
    ],
    today = iso();
  for (let i = 0; i < 96; i++) {
    let day = shift(today, -i),
      n = i % 6;
    add(
      "transactions",
      [
        "Placement bootcamp",
        "ATS resume service",
        "Campus training",
        "Mentorship",
      ][i % 4],
      "Income",
      day,
      12500 + ((i * 13331) % 38000),
      {
        settlement: i % 13 ? "Paid" : "Pending",
        reference: "R" + i,
        category: ["Training", "Resume", "Placement"][i % 3],
      },
      i % 13 ? undefined : shift(day, 5),
    );
    add(
      "transactions",
      ["Facilitator fees", "Campaign spend", "Office rent"][i % 3],
      "Expense",
      day,
      5600 + ((i * 3169) % 15900),
      {
        settlement: "Paid",
        reference: "E" + i,
        category: ["Delivery", "Ads", "Rent"][i % 3],
      },
      undefined,
      ["Operations", "Marketing", "HR"][i % 3],
    );
    const l = add(
      "leads",
      names[n] + " · " + schools[(i + Math.floor(i / 6)) % 6],
      [
        "Converted",
        "Qualified",
        "New",
        "Interested",
        "Proposal Sent",
        "Lost",
        "Contacted",
      ][i % 7],
      day,
      30000 + i * 700,
      {
        email: "lead" + i + "@example.org",
        source: ["Referral", "LinkedIn", "Events"][i % 3],
      },
      i < 6 ? shift(today, i) : undefined,
    );
    if (i < 6) {
      let s = add("institutions", schools[n], "Active", day, null, {
        contact: names[n],
      });
      add(
        "partnerships",
        schools[n],
        "Active",
        day,
        180000,
        { students: 65 + i * 11, revenue: 120000, cost: 35000 },
        shift(today, 20 + i),
        "Partnerships",
        s,
      );
      add(
        "employees",
        names[n],
        "Active",
        day,
        null,
        { designation: "Coordinator", rating: 4 },
        undefined,
        "Operations",
      );
      add(
        "deals",
        schools[n] + " placement programme",
        "Negotiation",
        day,
        90000 + i * 5000,
        { probability: 60 },
        shift(today, 12 + i),
        "Sales",
        l,
      );
      let p = add(
        "projects",
        schools[n] + " onboarding",
        "Active",
        day,
        26000,
        { budget: 45000, progress: 20 + i * 10 },
        shift(today, 8 + i),
        "Operations",
      );
      add(
        "tasks",
        [
          "Confirm workshop mentors",
          "Review student roster",
          "Send placement report",
          "Book seminar room",
          "Check CV submissions",
          "Review attendance",
        ][i],
        ["Blocked", "In Progress", "Completed"][i % 3],
        day,
        null,
        { priority: "High" },
        shift(today, 2 - i),
        "Operations",
        p,
      );
      add(
        "campaigns",
        schools[n] + " outreach",
        "Active",
        day,
        12000 + i * 500,
        {
          channel: ["LinkedIn", "Email", "Instagram"][i % 3],
          revenue: 38000 + i * 1300,
          leads: 40 + i,
          conversions: 8 + i,
          budget: 18000,
        },
        undefined,
        "Marketing",
      );
    }
  }
  for (const [k, n, s, a] of [
    ["goals", "Campus revenue", "Active", 1200000],
    ["budgets", "Outreach", "Active", 80000],
    ["approvals", "Workshop travel", "Pending", 18000],
    ["calendar_events", "Campus partner review", "Scheduled", null],
    ["sales_targets", "Team quota", "Active", 900000],
    ["sales_records", "Training contract", "Won", 165000],
    ["report_configurations", "Monthly review", "Active", null],
  ] as const)
    add(k, n, s, today, a, { actual: 165000 }, shift(today, 3));
  return rows;
}
