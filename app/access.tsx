import { api } from "./editor";
import { useState } from "react";
export function Access({ people, profile, run, refresh }: any) {
  const [id, select] = useState("");
  const p = people.find((p: any) => p.id === id);
  return (
    <section>
      <h3>Manage access</h3>
      <p>
        Create the authenticated user in Supabase first. Use their Auth UUID to
        grant workspace access.
      </p>
      <form
        className="tools"
        key={id}
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          if (confirm("Grant the selected access to " + values.name + "?"))
            run(async () => {
              await api("membership", { values, update: !!id });
              await refresh();
              select("");
            });
        }}
      >
        <select value={id} onChange={(e) => select(e.target.value)}>
          <option value="">Add user</option>
          {people
            .filter((u: any) => u.id !== profile.id)
            .map((u: any) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
        </select>
        <input
          name="id"
          placeholder="Auth UUID"
          required
          readOnly={!!id}
          defaultValue={id}
        />
        <input
          name="name"
          required
          placeholder="Full name"
          defaultValue={p?.name}
        />
        <input
          name="department"
          required
          placeholder="Department"
          defaultValue={p?.department}
        />
        <select name="role" defaultValue={p?.role || "Employee"}>
          {[
            "Founder",
            "Department Head",
            "Manager",
            "Employee",
            "Finance",
            "HR",
          ].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button className="primary">Save access</button>
      </form>
    </section>
  );
}
