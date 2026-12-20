import { kinds, links } from "./lib/model";
import { writeFileSync } from "node:fs";
export const schema = `
create table organisations(id uuid primary key default gen_random_uuid(), name text not null);
create table roles(name text primary key);
insert into roles values ('Founder'),('Department Head'),('Manager'),('Employee'),('Finance'),('HR');
create table profiles(id uuid primary key references auth.users,organisation_id uuid not null references organisations,name text not null,role text references roles not null,department text not null,unique(organisation_id,id));
create table permissions(role text references roles,kind text,primary key(role,kind));
insert into permissions values ('Finance','transactions'),('Finance','invoices'),('Finance','payments'),('Finance','budgets'),('Finance','vendors'),('Finance','customers'),('Finance','expense_categories'),('HR','employees'),('HR','employee_attendance'),('HR','employee_leaves'),('HR','payroll_records');
alter table profiles enable row level security;
alter table organisations enable row level security;
alter table permissions enable row level security;
alter table roles enable row level security;
create function me() returns profiles language sql stable security definer set search_path=public as $$select p from profiles p where id=auth.uid()$$;
create policy self on profiles for select to authenticated using(id=auth.uid() or (organisation_id=(me()).organisation_id and (me()).role='Founder'));
create table audit_logs(id uuid primary key default gen_random_uuid(), organisation_id uuid references organisations,actor uuid,entity text,record_id uuid,operation text,created_at timestamptz default now(),before_row jsonb,after_row jsonb);
alter table audit_logs enable row level security;
create policy founder on audit_logs for select to authenticated using(organisation_id=(me()).organisation_id and (me()).role='Founder');
create function log_change() returns trigger language plpgsql security definer set search_path=public as $$begin
insert into audit_logs(organisation_id,actor,entity,record_id,operation,before_row,after_row) values(coalesce(new.organisation_id,old.organisation_id),auth.uid(),tg_table_name,coalesce(new.id,old.id),tg_op,to_jsonb(old),to_jsonb(new));return null;end$$;
create function permitted(org uuid,k text,dep text,person uuid,action text) returns boolean language sql stable security definer set search_path=public as $$
select exists(select from profiles p where p.id=auth.uid() and p.organisation_id=org and (
p.role='Founder' or exists(select from permissions where role=p.role and kind=k)
or (k in ('projects','tasks','calendar_events','approvals','leads','deals','campaigns','institutions','partnerships','goals') and p.role='Department Head' and p.department=dep)
or (k in ('projects','tasks','calendar_events') and p.role='Manager' and person=p.id)
or (person=p.id and ((action='read' and k in ('projects','tasks','employee_attendance','employees','notifications','calendar_events')) or (action='update' and k='tasks') or (action='insert' and k='employee_attendance')))))$$;
create function guard_row() returns trigger language plpgsql set search_path=public as $$begin
if tg_op='UPDATE' then
if new.id<>old.id or new.organisation_id<>old.organisation_id or new.created_by<>old.created_by then raise exception 'Immutable key';end if;
if (me()).role='Employee' and (to_jsonb(new)-'status'-'details'<>to_jsonb(old)-'status'-'details' or new.details-'progress'-'comments'-'completed_on'<>old.details-'progress'-'comments'-'completed_on') then raise exception 'Only task progress and comments can change';end if;
else new.created_by=coalesce(auth.uid(),new.created_by);new.created_at=now();end if;
new.updated_at=clock_timestamp();return new;end$$;
${kinds
  .filter((k) => k !== "audit_logs")
  .map(
    (k) => `
create table ${k}(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)
${k === "transactions" ? ",check(amount is not null and status in ('Income','Expense','Refund','Customer payment','Vendor payment','Salary','Commission') and details ? 'reference' and length(trim(details->>'reference'))>0 and details->>'settlement' in ('Paid','Pending'))" : ""}
${k === "deals" ? ",check((details->>'probability')::numeric between 0 and 100)" : ""});
create index on ${k}(organisation_id,day,department);
create index on ${k}(owner_id);
alter table ${k} enable row level security;
grant select,insert,update,delete on ${k} to authenticated;
${["select", "insert", "update", "delete"].map((a, i) => `create policy p${i} on ${k} for ${a} to authenticated ${i === 1 ? "with check" : "using"}(permitted(organisation_id,'${k}',department,owner_id,'${i === 0 ? "read" : a}'));`).join("\n")}
create trigger guard before insert or update on ${k} for each row execute function guard_row();
create trigger audit after insert or update or delete on ${k} for each row execute function log_change();`,
  )
  .join("\n")}
${Object.entries(links)
  .map(
    ([k, v]) =>
      `alter table ${k} add foreign key(organisation_id,parent_id) references ${v}(organisation_id,id);`,
  )
  .join("\n")}
grant select on profiles,audit_logs to authenticated;
grant insert on profiles to authenticated;
grant update(name,role,department) on profiles to authenticated;
create policy onboard on profiles for insert to authenticated with check((me()).role='Founder' and organisation_id=(me()).organisation_id and id<>auth.uid());
create policy change_access on profiles for update to authenticated using((me()).role='Founder' and organisation_id=(me()).organisation_id and id<>auth.uid()) with check((me()).role='Founder' and organisation_id=(me()).organisation_id and id<>auth.uid());
alter table tasks add check(status in ('Not Started','In Progress','Pending','Completed','Blocked'));
alter table invoices add check(amount is not null and coalesce(length(trim(details->>'number')),0)>0);
alter table transactions add check(coalesce(length(trim(details->>'reference')),0)>0 and coalesce(details->>'settlement','') in ('Paid','Pending') and coalesce(details->>'currency','INR')='INR');
create unique index lead_email on leads(organisation_id,lower(details->>'email')) where coalesce(details->>'email','')<>'';
create unique index txn_ref on transactions(organisation_id,lower(trim(details->>'reference')));
create unique index inv_no on invoices(organisation_id,lower(details->>'number'));
create trigger profile_audit after insert or update or delete on profiles for each row execute function log_change();
`;
writeFileSync(
  "migration.sql",
  schema +
    `
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('business','business',false,5242880,array['application/pdf','image/png','image/jpeg']);
create policy private_files on storage.objects for all to authenticated using(bucket_id='business' and (storage.foldername(name))[1]=(me()).organisation_id::text and (me()).role='Founder') with check(bucket_id='business' and (storage.foldername(name))[1]=(me()).organisation_id::text and (me()).role='Founder');
`,
);
