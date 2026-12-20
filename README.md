# Work2Hire Business Command Centre

This is a working development release. Use synthetic data until the live acceptance checks in [Deployment](DEPLOYMENT.md) are complete.

## Run locally on Windows

Use Node 22 and npm. In PowerShell from this directory run

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run demo -- -p 3147
```

Open http://127.0.0.1:3147. On macOS or Linux use LOCAL_DEMO=1 npx next dev -H 127.0.0.1 -p 3147. Use only one process per demo directory. The demo automatically opens as a founder and has no password. Never expose it on a public interface. In development the separate .demo-db directory persists embedded PostgreSQL records. Settings can clear the sandbox or reset it to the sample data in lib/seed.ts. Reset also clears demo audit history. Schema changes require a fresh demo database directory. Stop the server and rename the old directory first. Production and Vercel disable this mode.

## First walkthrough

1. Open Founder Overview. Expand the metrics, change the period and open an alert to inspect its source. All dates use the India business day. Automatic overview comparisons use elapsed days up to today against the previous calendar period, capped to its length. Custom comparisons use the preceding equal number of days.
2. Open Sales & CRM and add a lead. Use board view and click a card to edit its stage. Create a deal linked to that lead. Probability is a number from 0 to 100. Deal forecasts exclude Won and Lost. Lead imports accept CSV or XLSX with a header row, at most 500 rows and 2 MB. Use text dates in YYYY-MM-DD format and case-sensitive stages. Duplicate emails reject a batch. Files should come from trusted sources.
3. In Finance & Accounts, record a transaction with a unique reference and settlement status. Mark a pending record Paid by editing that same entry. Enter positive INR amounts. Do not create an additional receipt for an existing Income entry. Refunds count as outflows. For invoices enter one item per line as Training|20|500 and specify GST as a percentage. Save and reopen to print or save to PDF.
4. Use Projects & Tasks to link a task to a project and assign its owner. Date filters use the start or record date. The calendar uses the due date when present. Board status changes use the edit form. Global search spans permitted records outside the period.
5. In Settings under KPI definitions, use the exact component names Finance, Sales, Operations, Marketing, Manpower and Growth. Enter a positive threshold and a relative weight. Use zero weight to exclude a component. Create only one definition per component. Analytics displays the input metrics, scores and forecast assumptions.
6. Reports supports owner, project, department and range filters. Founders can save filters. Print from the table for a PDF or export authorised rows. Exports may contain sensitive personal or financial information.

## Calculation boundaries

The transaction ledger is the only source of overview income and expenditure. Sales records, campaign revenue, payroll, invoices, payments and projects do not post automatically. Use unique references and reconcile manually. Net profit here means entered income less expenses and refunds, including pending items. Net cash flow uses settled entries on their record dates. No opening balance, settlement history or statutory statements are inferred. Amounts are summed in paise. Ratios with zero denominators are unavailable.

Counts reflect records dated within a period and their current statuses. They do not reconstruct historical states. Completion uses all tasks in the record-date cohort. Partner and employee counts in these cards are period cohorts. Campaign spend uses amount. Enter attributed revenue and unique conversions once only. Cross-channel attribution is manual. ROI uses (attributed revenue − spend) / spend. Goals use manually entered actuals. Health uses component KPI divided by threshold, capped at 100 and floored at zero. Forecasts are descriptive estimates. AI sends aggregate metrics and the question to the configured model only on explicit founder requests. Do not put personal or confidential information in the question.

## Tests

- npm.cmd test regenerates migration.sql from schema.ts and runs test.ts on a fresh in-memory PostgreSQL instance with simulated Supabase auth. It exercises the application schema, constraints, RLS, audit history and selected formulas. It does not exercise hosted Supabase or storage.
- npm.cmd run build checks production compilation and types.
- With the demo running on port 3147 and Chrome installed, run node smoke.mjs and node files-test.mjs. These use Playwright against local demo records. The tests create and remove temporary leads. The smoke test also saves .demo-preview.png.

## Implementation map

The Next.js App Router UI lives in app. The server endpoint is app/api/route.ts. Shared entity definitions and calculations are in lib/model.ts, lib/intelligence.ts and lib/validate.ts. schema.ts generates the initial Supabase migration. Domain tables have shared typed columns, tenant-scoped foreign keys and JSONB extension fields. Some relationships are represented by text or JSON and require further normalization. The UI uses Tailwind and custom React controls with Lucide and Recharts. It does not yet use shadcn/ui.

See [deployment instructions and remaining scope](DEPLOYMENT.md) before using real records.

## Direct dashboard access

Visitors without a session open the sample dashboard directly. Changes stay in that browser's local storage and can be cleared from Settings. Avoid entering sensitive information. The local demo command still uses embedded PostgreSQL. Private Supabase data requires a valid session. The app no longer displays a sign-in form.
