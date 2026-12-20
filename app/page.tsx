"use client";
import { Access } from "./access";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Handshake,
  Megaphone,
  Wallet,
  Layers,
  ListChecks,
  Users,
  GraduationCap,
  Target,
  Sparkles,
  FileChartColumn,
  CalendarDays,
  ClipboardCheck,
  Folder,
  Settings,
  PanelLeft,
  Search,
  Bell,
  Plus,
  ChevronDown,
  RefreshCw,
} from "lucide-react";
import {
  modules,
  groups,
  Row,
  states,
  period,
  iso,
  shift,
  alerts,
  stats,
  sum,
  pct,
} from "../lib/model";
import { Overview, Attention, Bars, split, label, money } from "./overview";
import { Insights } from "./insights";
import { Editor, api, sheet } from "./editor";
const icons = [
  LayoutDashboard,
  ChartNoAxesCombined,
  Handshake,
  Megaphone,
  Wallet,
  Layers,
  ListChecks,
  Users,
  GraduationCap,
  Target,
  Sparkles,
  FileChartColumn,
  CalendarDays,
  ClipboardCheck,
  Folder,
  Settings,
];
export default function Page() {
  const [session, load] = useState<any>(),
    [page, go] = useState(0),
    [kind, choose] = useState(""),
    [compact, fold] = useState(false),
    [popup, pop] = useState(""),
    [unit, select] = useState("Month"),
    [dates, setDates] = useState(period("Month")),
    [search, find] = useState(""),
    [department, dept] = useState(""),
    [status, filter] = useState(""),
    [mode, view] = useState("Table"),
    [record, edit] = useState<any>(),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [answer, show] = useState(""),
    [audit, log] = useState<any[]>([]),
    [owner, assign] = useState(""),
    [project, link] = useState("");
  async function refresh() {
    const result = await api("list");
    if (!session)
      go(
        (
          {
            Employee: 6,
            Manager: 6,
            Finance: 4,
            HR: 7,
            "Department Head": 5,
          } as any
        )[result.profile.role] || 0,
      );
    load(result);
  }
  async function run(fn: () => Promise<any>) {
    lock(true);
    warn("");
    try {
      await fn();
    } catch (e: any) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    run(refresh);
    const mobile = window.matchMedia("(max-width: 1100px)");
    const sync = () => fold(mobile.matches);
    sync();
    mobile.addEventListener("change", sync);
    return () => mobile.removeEventListener("change", sync);
  }, []);
  if (!session)
    return (
      <main className="login">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api("login", values);
              await refresh();
            });
          }}
        >
          <h1>Work2Hire</h1>
          <p>Business Command Centre</p>
          <input required type="email" name="email" placeholder="Work email" />
          <input
            required
            type="password"
            name="password"
            placeholder="Password"
          />
          <button disabled={busy} className="primary">
            {busy ? "Connecting…" : "Sign in"}
          </button>
          {error && <p>{error}</p>}
        </form>
      </main>
    );
  const { people, profile, local } = session,
    rows: Row[] = session.rows;
  const [start, stop, prev, previousEnd] = dates,
    partial = page < 2 && unit !== "Custom" && stop > iso(),
    end = partial ? iso() : stop,
    limit = shift(prev, (Date.parse(end) - Date.parse(start)) / 86400000),
    last = partial && limit < previousEnd ? limit : previousEnd,
    base = rows.filter(
      (r) =>
        (!department || r.department === department) &&
        (!owner || r.owner_id === owner) &&
        (!project || r.parent_id === project || r.id === project),
    ),
    current = base.filter((r) => r.day >= start && r.day <= end),
    old = base.filter((r) => r.day >= prev && r.day <= last);
  const tabs = groups[page].split(" ").filter(Boolean),
    k = kind || tabs[0],
    allowed: Record<string, number[]> = {
      Employee: [6, 7, 12],
      Manager: [5, 6, 12],
      Finance: [4, 11],
      HR: [7, 11],
      "Department Head": [2, 3, 5, 6, 8, 9, 11, 12, 13],
    };
  function navigate(i: number) {
    go(i);
    assign("");
    link("");
    choose("");
    pop("");
    filter("");
    find("");
    view(i === 12 ? "Calendar" : "Table");
    if (innerWidth <= 1100) fold(true);
    window.scrollTo(0, 0);
  }
  function save(action: string, r: any, form?: FormData) {
    run(async () => {
      if (form?.get("file") instanceof File && (form.get("file") as File).size)
        r.details.path = await api("upload", form);
      if (
        profile.role === "Employee" &&
        r.kind === "tasks" &&
        action === "update"
      ) {
        const original = rows.find((v) => v.id === r.id)!;
        r = {
          ...original,
          status: r.status,
          details: {
            ...original.details,
            comments: r.details.comments || "",
            progress: r.details.progress || "0",
            completed_on: r.details.completed_on || "",
          },
        };
      }
      await api(action, { kind: r.kind, rows: [r] });
      edit(null);
      await refresh();
    });
  }
  function open(r: any) {
    warn("");
    pop("");
    find("");
    edit(r);
  }
  const scheduled = base.filter(
    (r) =>
      [
        "calendar_events",
        "employee_leaves",
        "tasks",
        "projects",
        "transactions",
        "partnerships",
        "campaigns",
        "invoices",
      ].includes(r.kind) &&
      (r.due || r.day) >= start &&
      (r.due || r.day) <= end,
  );
  const data = (
    page === 12
      ? scheduled
      : current.filter((r) => r.kind === k || (page === 11 && !kind))
  )
    .filter((r) => !status || r.status === status)
    .sort((a, b) => b.day.localeCompare(a.day));
  const metrics = stats(current);
  return (
    <div className={compact ? "shell compact" : "shell"}>
      <aside id="navigation">
        <div className="brand">
          <span>W</span>
          <div>
            Work<span>2</span>Hire
          </div>
        </div>
        {modules.map((m, i) => {
          const Icon = icons[i];
          return allowed[profile.role] &&
            !allowed[profile.role].includes(i) ? null : (
            <div key={m}>
              {[0, 2, 7, 10, 15].includes(i) && (
                <h4>
                  {
                    (
                      {
                        0: "Command centre",
                        2: "Business",
                        7: "Organisation",
                        10: "Workspace",
                        15: "System",
                      } as any
                    )[i]
                  }
                </h4>
              )}
              <button
                title={m}
                onClick={() => navigate(i)}
                className={page === i ? "active" : ""}
              >
                <Icon />
                <span>{m}</span>
              </button>
            </div>
          );
        })}
      </aside>
      {!compact && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => fold(true)}
        />
      )}
      <main>
        <header>
          <button
            aria-label="Toggle navigation"
            aria-expanded={!compact}
            aria-controls="navigation"
            onClick={() => fold(!compact)}
          >
            <PanelLeft />
          </button>
          <div className="search">
            <Search />
            <input
              aria-label="Search across Work2Hire"
              placeholder="Search across Work2Hire…"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </div>
          {local && <small className="amber">Demo data</small>}
          <button title="Refresh" onClick={() => run(refresh)}>
            <RefreshCw />
          </button>
          <button
            className="bell"
            title="Alerts"
            onClick={() => pop(popup === "alerts" ? "" : "alerts")}
          >
            <Bell />
            {alerts(rows).length > 0 && <i />}
          </button>
          <button
            className="profile"
            onClick={() => pop(popup === "user" ? "" : "user")}
          >
            <span>
              {profile.name
                .split(" ")
                .map((n: string) => n[0])
                .join("")
                .slice(0, 2)}
            </span>
            <div>
              {profile.name}
              <p>{profile.role}</p>
            </div>
            <ChevronDown />
          </button>
        </header>
        {(search || popup) && (
          <div className="popover">
            {search ? (
              <section>
                <h3>Search results</h3>
                {rows
                  .filter((r) =>
                    JSON.stringify(r)
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .slice(0, 30)
                  .map((r) => (
                    <button
                      className="alert"
                      key={r.id}
                      onClick={() => open(r)}
                    >
                      {r.name} · {label(r.kind)}
                    </button>
                  ))}
                <button onClick={() => find("")}>Close</button>
              </section>
            ) : popup === "alerts" ? (
              <Attention rows={rows} edit={open} />
            ) : (
              <section>
                {profile.name} · {profile.role}
                {!local && (
                  <button
                    onClick={() =>
                      run(async () => {
                        await api("logout");
                        location.reload();
                      })
                    }
                  >
                    Sign out
                  </button>
                )}
              </section>
            )}
          </div>
        )}
        <article>
          <div className="heading">
            <div>
              <h1>{modules[page]}</h1>
              <p>
                {start} – {end} · {local ? "Sample organisation" : "Work2Hire"}{" "}
                · INR
              </p>
            </div>
            <div className="tools">
              <select
                aria-label="Department"
                value={department}
                onChange={(e) => dept(e.target.value)}
              >
                <option value="">All departments</option>
                {[...new Set(rows.map((r) => r.department))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <select
                aria-label="Period"
                value={unit}
                onChange={(e) => {
                  select(e.target.value);
                  if (e.target.value !== "Custom")
                    setDates(period(e.target.value));
                }}
              >
                {["Day", "Week", "Month", "Quarter", "Year", "Custom"].map(
                  (u) => (
                    <option value={u} key={u}>
                      {u === "Custom"
                        ? u
                        : u === "Day"
                          ? "Today"
                          : "This " + u.toLowerCase()}
                    </option>
                  ),
                )}
              </select>
              {page !== 10 && (
                <button
                  className="primary"
                  onClick={() => {
                    const type = k || "transactions";
                    open({
                      kind: type,
                      day: iso(),
                      department: department || profile.department,
                      status: states[type]?.split("|")[0] || "Active",
                      details: {},
                    });
                  }}
                >
                  <Plus /> {k ? "New record" : "Add entry"}
                </button>
              )}
            </div>
          </div>
          {unit === "Custom" && (
            <div className="tools">
              {[start, end].map((v, i) => (
                <input
                  type="date"
                  key={i}
                  value={v}
                  onChange={(e) => {
                    const d = e.target.value;
                    if (!d) return;
                    const a = i ? start : d,
                      b = i ? d : end;
                    if (a <= b)
                      setDates([
                        a,
                        b,
                        shift(
                          a,
                          -1 - (Date.parse(b) - Date.parse(a)) / 86400000,
                        ),
                        shift(a, -1),
                      ]);
                  }}
                />
              ))}
            </div>
          )}
          {error && !record && <section className="red">{error}</section>}
          {(page === 0 || page === 1) && (
            <Overview
              rows={current}
              old={old}
              all={base}
              start={start}
              end={end}
              edit={open}
            />
          )}
          {page === 1 && <Insights {...{ current, old, base, end }} />}
          {page === 1 && (
            <div className="three">
              <Bars
                data={split(
                  current.filter((r) => r.kind === "tasks"),
                  "department",
                )}
                title="Tasks by department"
              />
              <Bars
                data={split(
                  current.filter((r) => r.kind === "leads"),
                  "source",
                )}
                title="Lead sources"
              />
              <Bars
                data={split(
                  current.filter((r) => r.kind === "transactions"),
                  "category",
                  true,
                )}
                title="Transaction volume · ₹"
              />
            </div>
          )}
          {page === 10 && (
            <section>
              <h3>Business analyst</h3>
              <p>
                Uses organisation-wide month-to-date totals compared with the
                previous full month. Review any AI-generated conclusions.
              </p>
              {local ? (
                "AI calls are disabled for sample data."
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const question = new FormData(e.currentTarget).get(
                      "question",
                    );
                    run(async () => show(await api("ask", { question })));
                  }}
                >
                  <textarea
                    required
                    name="question"
                    placeholder="What should I prioritise this week?"
                  />
                  <button disabled={busy} className="primary">
                    Ask analyst
                  </button>
                  <pre>{answer}</pre>
                </form>
              )}
            </section>
          )}
          {page === 15 && !local && (
            <Access {...{ people, profile, run, refresh }} />
          )}
          {page === 15 && (
            <section>
              <h3>Workspace controls</h3>
              <p>External integrations · No sync history</p>
              <div className="tools">
                {local &&
                  ["reset", "clear"].map((a) => (
                    <button
                      key={a}
                      onClick={() =>
                        confirm(label(a) + " all demo records?") &&
                        run(async () => {
                          await api(a);
                          await refresh();
                        })
                      }
                    >
                      {label(a)} demo
                    </button>
                  ))}
                <button
                  onClick={() => run(async () => log(await api("audit")))}
                >
                  Recent audit history
                </button>
              </div>
              {audit.map((a, i) => (
                <p key={i}>
                  {a.created_at} · {a.operation} {a.entity} · {a.record_id}
                </p>
              ))}
            </section>
          )}
          {tabs.length > 0 && (
            <>
              <div className="tools">
                {page === 11 && (
                  <>
                    <button
                      onClick={() => {
                        choose("");
                        filter("");
                      }}
                    >
                      All records
                    </button>
                    {profile.role === "Founder" && (
                      <button
                        onClick={() => {
                          const name = prompt("Report name");
                          if (name)
                            save("create", {
                              name,
                              kind: "report_configurations",
                              status: "Saved",
                              day: start,
                              due: end,
                              department: department || "All",
                              details: {
                                employee: owner,
                                project,
                                module: kind,
                              },
                            });
                        }}
                      >
                        Save report
                      </button>
                    )}
                    {rows
                      .filter(
                        (r) =>
                          r.kind === "report_configurations" &&
                          r.status === "Saved",
                      )
                      .map((r) => (
                        <button
                          key={r.id}
                          onClick={() => {
                            dept(r.department === "All" ? "" : r.department);
                            assign(r.details.employee || "");
                            link(r.details.project || "");
                            select("Custom");
                            setDates([
                              r.day,
                              r.due || r.day,
                              shift(r.day, -1),
                              shift(r.day, -1),
                            ]);
                            filter("");
                            choose(r.details.module || "");
                          }}
                        >
                          {r.name}
                        </button>
                      ))}
                  </>
                )}
                {tabs.map((t) => (
                  <button
                    key={t}
                    className={k === t ? "selected" : ""}
                    onClick={() => {
                      choose(t);
                      filter("");
                      view(page === 12 ? "Calendar" : "Table");
                    }}
                  >
                    {label(t)}
                  </button>
                ))}
              </div>
              {page === 11 && (
                <div className="tools">
                  <select
                    onChange={(e) => assign(e.target.value)}
                    value={owner}
                  >
                    <option value="">All owners</option>
                    {people.map((p: any) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={project}
                    onChange={(e) => link(e.target.value)}
                  >
                    <option value="">All projects</option>
                    {rows
                      .filter((r) => r.kind === "projects")
                      .map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div className="three">
                <Bars
                  data={split(data, "status")}
                  title={"Status · " + data.length + " records"}
                />
                <Bars
                  data={split(
                    data,
                    k === "campaigns" ? "channel" : "department",
                  )}
                  title={k === "campaigns" ? "Channels" : "Departments"}
                  c={1}
                />
                <section>
                  <h3>Period summary</h3>
                  {Object.entries(metrics)
                    .filter(([key], i) =>
                      (
                        ({
                          2: [5, 6, 7, 13, 15, 19],
                          3: [12, 17, 18],
                          4: [0, 1, 2, 3, 9, 14, 16],
                          5: [11],
                          6: [11],
                          7: [10],
                          8: [4, 8],
                          11: [0, 1, 2, 5, 11],
                        }) as any
                      )[page]?.includes(i),
                    )
                    .map(([name, v]) => (
                      <div key={name} className="flex justify-between py-1">
                        {name}
                        <b>
                          {v?.toLocaleString("en-IN", {
                            maximumFractionDigits: 2,
                          }) ?? "N/A"}
                        </b>
                      </div>
                    ))}
                  <p>Based on authorised records · by record date</p>
                </section>
              </div>
              <section>
                <div className="tools mb-4">
                  <select
                    value={status}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {[
                      ...new Set(
                        rows
                          .filter(
                            (r) => r.kind === k || [11, 12].includes(page),
                          )
                          .map((r) => r.status),
                      ),
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <select value={mode} onChange={(e) => view(e.target.value)}>
                    {["Table", "Board", "Calendar", "Timeline"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => run(() => sheet(data, undefined, true))}
                  >
                    CSV
                  </button>
                  <button onClick={() => run(() => sheet(data))}>Excel</button>
                  <button onClick={() => window.print()}>Print / PDF</button>
                  {k === "leads" && (
                    <label>
                      Import leads{" "}
                      <input
                        type="file"
                        accept=".xlsx,.csv"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            run(async () => {
                              const list = await sheet([], file);
                              if (
                                confirm("Import " + list.length + " leads?")
                              ) {
                                await api("create", { kind: k, rows: list });
                                await refresh();
                              }
                            });
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
                {!data.length ? (
                  <p>No records match this period and filter.</p>
                ) : mode === "Board" ? (
                  <div className="board">
                    {split(data, "status").map((s) => (
                      <div key={s.name}>
                        <h3>
                          {s.name} · {s.value}
                        </h3>
                        {data
                          .filter((r) => r.status === s.name)
                          .map((r) => (
                            <button key={r.id} onClick={() => open(r)}>
                              {r.name}
                              <p>{r.due}</p>
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                ) : mode === "Calendar" ? (
                  <div className="calendar">
                    {[...new Set(data.map((r) => r.due || r.day))]
                      .sort()
                      .map((d) => (
                        <div key={d}>
                          <b>{d}</b>
                          {data
                            .filter((r) => (r.due || r.day) === d)
                            .map((r) => (
                              <button key={r.id} onClick={() => open(r)}>
                                {r.name}
                              </button>
                            ))}
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="scroll records">
                    <table>
                      <thead>
                        <tr>
                          {[
                            "Name",
                            "Date",
                            "Department",
                            "Status",
                            "Due",
                            "Amount / target",
                            mode === "Timeline" ? "Timeline" : "Details",
                          ].map((s) => (
                            <th key={s}>{s}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.map((r) => (
                          <tr key={r.id} onClick={() => open(r)}>
                            <td>
                              <button>{r.name}</button>
                              <p>{label(r.kind)}</p>
                            </td>
                            <td data-label="Date">{r.day}</td>
                            <td data-label="Department">{r.department}</td>
                            <td>
                              <small
                                className={
                                  [
                                    "Paid",
                                    "Completed",
                                    "Won",
                                    "Converted",
                                    "Active",
                                  ].includes(r.status)
                                    ? "green"
                                    : "amber"
                                }
                              >
                                {r.status}
                              </small>
                            </td>
                            <td
                              data-label="Due"
                              className={
                                r.due && r.due < iso() && alerts([r]).length
                                  ? "red"
                                  : ""
                              }
                            >
                              {r.due}
                            </td>
                            <td data-label="Amount / target">
                              {r.amount == null
                                ? "—"
                                : r.kind === "goals"
                                  ? r.amount
                                  : money(+r.amount)}
                            </td>
                            <td
                              data-label={
                                mode === "Timeline" ? "Timeline" : "Details"
                              }
                            >
                              {mode === "Timeline" ? (
                                <div className="track w-48">
                                  <div
                                    style={{
                                      background: "#2364ed",
                                      marginLeft:
                                        (100 *
                                          (Date.parse(r.day) -
                                            Date.parse(start))) /
                                          (86400000 +
                                            Date.parse(end) -
                                            Date.parse(start)) +
                                        "%",
                                      width:
                                        (100 *
                                          (86400000 +
                                            Date.parse(r.due || r.day) -
                                            Date.parse(r.day))) /
                                          (86400000 +
                                            Date.parse(end) -
                                            Date.parse(start)) +
                                        "%",
                                    }}
                                  />
                                </div>
                              ) : r.kind === "goals" ? (
                                (
                                  pct(+r.details.actual, +r.amount!) ?? 0
                                ).toFixed(1) + "%"
                              ) : r.kind === "deals" ? (
                                money(
                                  (Number(r.amount) * r.details.probability) /
                                    100,
                                )
                              ) : (
                                people.find((p: any) => p.id === r.owner_id)
                                  ?.name
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </article>
      </main>
      {record && (
        <Editor
          {...{ rows, people, local, error, busy, save }}
          r={record}
          close={() => {
            edit(null);
            warn("");
          }}
        />
      )}
    </div>
  );
}

