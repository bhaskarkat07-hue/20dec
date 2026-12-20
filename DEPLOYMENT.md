# Staging deployment and launch gates

## Supabase

1. Create an isolated staging project. Configure authentication and create the first founder account in Supabase Auth. Keep public signup disabled for this internal app.
2. Run migration.sql once against the empty staging database using the SQL editor. This includes the private business bucket. Never apply a demo database dump to a hosted project.
3. Replace the placeholder UUID with the founder's Auth user ID and run this bootstrap statement as the database administrator.

```sql
with org as (
  insert into public.organisations(name) values ('Work2Hire') returning id
)
insert into public.profiles(id,organisation_id,name,role,department)
select 'REPLACE_WITH_AUTH_UUID'::uuid,id,'Founder','Founder','Leadership' from org;
```

4. Create other Auth accounts separately. Use Settings while signed in as founder to grant roles using those UUIDs. Each account belongs to one organisation. Deactivate access in Auth and revoke active sessions when offboarding.
5. Optionally enable pg_cron and apply automation.sql in staging. Verify the scheduled run, notification rows and logs. The daily job creates founder reminders and assigned task/project reminders. The interactive action centre derives alerts from the current permitted records. It does not require the cron job.

## Application configuration

Copy .env.example to .env.local for development. Supply SUPABASE_URL and SUPABASE_ANON_KEY. Do not use a service-role key. Leave LOCAL_DEMO disabled. OPENAI_API_KEY and OPENAI_MODEL are optional server-only variables. Confirm approval to transmit aggregate business metrics before enabling AI. Sessions require sign-in again after the access token expires.

Use npm ci, npm test, npm run build and npm start for a local production build behind HTTPS. For Vercel import the project as Next.js, use Node 22, configure server environment variables per environment and deploy a protected preview. Exclude all .demo* files, .env.local and logs from uploads. Do not connect previews to production data. Validate the staging migration separately before promoting code or schema. Use forward migrations for subsequent changes.

## Required before live business use

- Test Supabase login, expiration, role changes, profile assignment, cross-tenant isolation, private file paths and signed download expiry with separate accounts for every role. Test the actual REST API directly as well as the UI. Verify bucket policies against other policies in the same project. Review audit retention and field visibility, especially HR and financial data.
- Validate hosted SQL, storage, cron, AI output, file signatures, upload scanning and error recovery. Add distributed rate limits, monitoring, alerting and recovery procedures. Configure managed backups and perform a restore rehearsal. The current AI limiter is process-local. File uploads currently check declared type and size. Metadata deletion does not purge storage objects.
- Replace full workspace downloads with server-side aggregation, search and pagination before scaling. Confirm response and upload sizes against hosting limits. Add Realtime updates, automatic token refresh, custom role permissions, broader team assignment and notification preferences. Today refresh is explicit and all authorised data is loaded into the browser.
- Complete accounting reconciliation, cash balances, recurring postings, invoice line normalization and compliance checks. Add robust attribution, payroll workflows, employee ranking and allocation rules, goal cascading, configurable approval routing, document versioning and linked attachments. Some modules currently provide a shared record editor and charts only.
- Complete named report templates and scheduled distribution, advanced forecasting, AI drill-downs and evidence verification, external integrations, calendar interactions and remaining dashboard visualizations. Review employee and financial metrics against business-approved definitions. Verify accessibility and end-to-end acceptance for every role. A successful build or local smoke test alone does not establish production readiness.
