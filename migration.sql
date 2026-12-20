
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

create table leads(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on leads(organisation_id,day,department);
create index on leads(owner_id);
alter table leads enable row level security;
grant select,insert,update,delete on leads to authenticated;
create policy p0 on leads for select to authenticated using(permitted(organisation_id,'leads',department,owner_id,'read'));
create policy p1 on leads for insert to authenticated with check(permitted(organisation_id,'leads',department,owner_id,'insert'));
create policy p2 on leads for update to authenticated using(permitted(organisation_id,'leads',department,owner_id,'update'));
create policy p3 on leads for delete to authenticated using(permitted(organisation_id,'leads',department,owner_id,'delete'));
create trigger guard before insert or update on leads for each row execute function guard_row();
create trigger audit after insert or update or delete on leads for each row execute function log_change();

create table deals(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

,check((details->>'probability')::numeric between 0 and 100));
create index on deals(organisation_id,day,department);
create index on deals(owner_id);
alter table deals enable row level security;
grant select,insert,update,delete on deals to authenticated;
create policy p0 on deals for select to authenticated using(permitted(organisation_id,'deals',department,owner_id,'read'));
create policy p1 on deals for insert to authenticated with check(permitted(organisation_id,'deals',department,owner_id,'insert'));
create policy p2 on deals for update to authenticated using(permitted(organisation_id,'deals',department,owner_id,'update'));
create policy p3 on deals for delete to authenticated using(permitted(organisation_id,'deals',department,owner_id,'delete'));
create trigger guard before insert or update on deals for each row execute function guard_row();
create trigger audit after insert or update or delete on deals for each row execute function log_change();

create table contacts(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on contacts(organisation_id,day,department);
create index on contacts(owner_id);
alter table contacts enable row level security;
grant select,insert,update,delete on contacts to authenticated;
create policy p0 on contacts for select to authenticated using(permitted(organisation_id,'contacts',department,owner_id,'read'));
create policy p1 on contacts for insert to authenticated with check(permitted(organisation_id,'contacts',department,owner_id,'insert'));
create policy p2 on contacts for update to authenticated using(permitted(organisation_id,'contacts',department,owner_id,'update'));
create policy p3 on contacts for delete to authenticated using(permitted(organisation_id,'contacts',department,owner_id,'delete'));
create trigger guard before insert or update on contacts for each row execute function guard_row();
create trigger audit after insert or update or delete on contacts for each row execute function log_change();

create table deal_activities(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on deal_activities(organisation_id,day,department);
create index on deal_activities(owner_id);
alter table deal_activities enable row level security;
grant select,insert,update,delete on deal_activities to authenticated;
create policy p0 on deal_activities for select to authenticated using(permitted(organisation_id,'deal_activities',department,owner_id,'read'));
create policy p1 on deal_activities for insert to authenticated with check(permitted(organisation_id,'deal_activities',department,owner_id,'insert'));
create policy p2 on deal_activities for update to authenticated using(permitted(organisation_id,'deal_activities',department,owner_id,'update'));
create policy p3 on deal_activities for delete to authenticated using(permitted(organisation_id,'deal_activities',department,owner_id,'delete'));
create trigger guard before insert or update on deal_activities for each row execute function guard_row();
create trigger audit after insert or update or delete on deal_activities for each row execute function log_change();

create table sales_targets(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on sales_targets(organisation_id,day,department);
create index on sales_targets(owner_id);
alter table sales_targets enable row level security;
grant select,insert,update,delete on sales_targets to authenticated;
create policy p0 on sales_targets for select to authenticated using(permitted(organisation_id,'sales_targets',department,owner_id,'read'));
create policy p1 on sales_targets for insert to authenticated with check(permitted(organisation_id,'sales_targets',department,owner_id,'insert'));
create policy p2 on sales_targets for update to authenticated using(permitted(organisation_id,'sales_targets',department,owner_id,'update'));
create policy p3 on sales_targets for delete to authenticated using(permitted(organisation_id,'sales_targets',department,owner_id,'delete'));
create trigger guard before insert or update on sales_targets for each row execute function guard_row();
create trigger audit after insert or update or delete on sales_targets for each row execute function log_change();

create table sales_records(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on sales_records(organisation_id,day,department);
create index on sales_records(owner_id);
alter table sales_records enable row level security;
grant select,insert,update,delete on sales_records to authenticated;
create policy p0 on sales_records for select to authenticated using(permitted(organisation_id,'sales_records',department,owner_id,'read'));
create policy p1 on sales_records for insert to authenticated with check(permitted(organisation_id,'sales_records',department,owner_id,'insert'));
create policy p2 on sales_records for update to authenticated using(permitted(organisation_id,'sales_records',department,owner_id,'update'));
create policy p3 on sales_records for delete to authenticated using(permitted(organisation_id,'sales_records',department,owner_id,'delete'));
create trigger guard before insert or update on sales_records for each row execute function guard_row();
create trigger audit after insert or update or delete on sales_records for each row execute function log_change();

create table campaigns(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on campaigns(organisation_id,day,department);
create index on campaigns(owner_id);
alter table campaigns enable row level security;
grant select,insert,update,delete on campaigns to authenticated;
create policy p0 on campaigns for select to authenticated using(permitted(organisation_id,'campaigns',department,owner_id,'read'));
create policy p1 on campaigns for insert to authenticated with check(permitted(organisation_id,'campaigns',department,owner_id,'insert'));
create policy p2 on campaigns for update to authenticated using(permitted(organisation_id,'campaigns',department,owner_id,'update'));
create policy p3 on campaigns for delete to authenticated using(permitted(organisation_id,'campaigns',department,owner_id,'delete'));
create trigger guard before insert or update on campaigns for each row execute function guard_row();
create trigger audit after insert or update or delete on campaigns for each row execute function log_change();

create table campaign_metrics(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on campaign_metrics(organisation_id,day,department);
create index on campaign_metrics(owner_id);
alter table campaign_metrics enable row level security;
grant select,insert,update,delete on campaign_metrics to authenticated;
create policy p0 on campaign_metrics for select to authenticated using(permitted(organisation_id,'campaign_metrics',department,owner_id,'read'));
create policy p1 on campaign_metrics for insert to authenticated with check(permitted(organisation_id,'campaign_metrics',department,owner_id,'insert'));
create policy p2 on campaign_metrics for update to authenticated using(permitted(organisation_id,'campaign_metrics',department,owner_id,'update'));
create policy p3 on campaign_metrics for delete to authenticated using(permitted(organisation_id,'campaign_metrics',department,owner_id,'delete'));
create trigger guard before insert or update on campaign_metrics for each row execute function guard_row();
create trigger audit after insert or update or delete on campaign_metrics for each row execute function log_change();

create table marketing_channels(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on marketing_channels(organisation_id,day,department);
create index on marketing_channels(owner_id);
alter table marketing_channels enable row level security;
grant select,insert,update,delete on marketing_channels to authenticated;
create policy p0 on marketing_channels for select to authenticated using(permitted(organisation_id,'marketing_channels',department,owner_id,'read'));
create policy p1 on marketing_channels for insert to authenticated with check(permitted(organisation_id,'marketing_channels',department,owner_id,'insert'));
create policy p2 on marketing_channels for update to authenticated using(permitted(organisation_id,'marketing_channels',department,owner_id,'update'));
create policy p3 on marketing_channels for delete to authenticated using(permitted(organisation_id,'marketing_channels',department,owner_id,'delete'));
create trigger guard before insert or update on marketing_channels for each row execute function guard_row();
create trigger audit after insert or update or delete on marketing_channels for each row execute function log_change();

create table transactions(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)
,check(amount is not null and status in ('Income','Expense','Refund','Customer payment','Vendor payment','Salary','Commission') and details ? 'reference' and length(trim(details->>'reference'))>0 and details->>'settlement' in ('Paid','Pending'))
);
create index on transactions(organisation_id,day,department);
create index on transactions(owner_id);
alter table transactions enable row level security;
grant select,insert,update,delete on transactions to authenticated;
create policy p0 on transactions for select to authenticated using(permitted(organisation_id,'transactions',department,owner_id,'read'));
create policy p1 on transactions for insert to authenticated with check(permitted(organisation_id,'transactions',department,owner_id,'insert'));
create policy p2 on transactions for update to authenticated using(permitted(organisation_id,'transactions',department,owner_id,'update'));
create policy p3 on transactions for delete to authenticated using(permitted(organisation_id,'transactions',department,owner_id,'delete'));
create trigger guard before insert or update on transactions for each row execute function guard_row();
create trigger audit after insert or update or delete on transactions for each row execute function log_change();

create table invoices(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on invoices(organisation_id,day,department);
create index on invoices(owner_id);
alter table invoices enable row level security;
grant select,insert,update,delete on invoices to authenticated;
create policy p0 on invoices for select to authenticated using(permitted(organisation_id,'invoices',department,owner_id,'read'));
create policy p1 on invoices for insert to authenticated with check(permitted(organisation_id,'invoices',department,owner_id,'insert'));
create policy p2 on invoices for update to authenticated using(permitted(organisation_id,'invoices',department,owner_id,'update'));
create policy p3 on invoices for delete to authenticated using(permitted(organisation_id,'invoices',department,owner_id,'delete'));
create trigger guard before insert or update on invoices for each row execute function guard_row();
create trigger audit after insert or update or delete on invoices for each row execute function log_change();

create table payments(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on payments(organisation_id,day,department);
create index on payments(owner_id);
alter table payments enable row level security;
grant select,insert,update,delete on payments to authenticated;
create policy p0 on payments for select to authenticated using(permitted(organisation_id,'payments',department,owner_id,'read'));
create policy p1 on payments for insert to authenticated with check(permitted(organisation_id,'payments',department,owner_id,'insert'));
create policy p2 on payments for update to authenticated using(permitted(organisation_id,'payments',department,owner_id,'update'));
create policy p3 on payments for delete to authenticated using(permitted(organisation_id,'payments',department,owner_id,'delete'));
create trigger guard before insert or update on payments for each row execute function guard_row();
create trigger audit after insert or update or delete on payments for each row execute function log_change();

create table budgets(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on budgets(organisation_id,day,department);
create index on budgets(owner_id);
alter table budgets enable row level security;
grant select,insert,update,delete on budgets to authenticated;
create policy p0 on budgets for select to authenticated using(permitted(organisation_id,'budgets',department,owner_id,'read'));
create policy p1 on budgets for insert to authenticated with check(permitted(organisation_id,'budgets',department,owner_id,'insert'));
create policy p2 on budgets for update to authenticated using(permitted(organisation_id,'budgets',department,owner_id,'update'));
create policy p3 on budgets for delete to authenticated using(permitted(organisation_id,'budgets',department,owner_id,'delete'));
create trigger guard before insert or update on budgets for each row execute function guard_row();
create trigger audit after insert or update or delete on budgets for each row execute function log_change();

create table vendors(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on vendors(organisation_id,day,department);
create index on vendors(owner_id);
alter table vendors enable row level security;
grant select,insert,update,delete on vendors to authenticated;
create policy p0 on vendors for select to authenticated using(permitted(organisation_id,'vendors',department,owner_id,'read'));
create policy p1 on vendors for insert to authenticated with check(permitted(organisation_id,'vendors',department,owner_id,'insert'));
create policy p2 on vendors for update to authenticated using(permitted(organisation_id,'vendors',department,owner_id,'update'));
create policy p3 on vendors for delete to authenticated using(permitted(organisation_id,'vendors',department,owner_id,'delete'));
create trigger guard before insert or update on vendors for each row execute function guard_row();
create trigger audit after insert or update or delete on vendors for each row execute function log_change();

create table customers(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on customers(organisation_id,day,department);
create index on customers(owner_id);
alter table customers enable row level security;
grant select,insert,update,delete on customers to authenticated;
create policy p0 on customers for select to authenticated using(permitted(organisation_id,'customers',department,owner_id,'read'));
create policy p1 on customers for insert to authenticated with check(permitted(organisation_id,'customers',department,owner_id,'insert'));
create policy p2 on customers for update to authenticated using(permitted(organisation_id,'customers',department,owner_id,'update'));
create policy p3 on customers for delete to authenticated using(permitted(organisation_id,'customers',department,owner_id,'delete'));
create trigger guard before insert or update on customers for each row execute function guard_row();
create trigger audit after insert or update or delete on customers for each row execute function log_change();

create table expense_categories(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on expense_categories(organisation_id,day,department);
create index on expense_categories(owner_id);
alter table expense_categories enable row level security;
grant select,insert,update,delete on expense_categories to authenticated;
create policy p0 on expense_categories for select to authenticated using(permitted(organisation_id,'expense_categories',department,owner_id,'read'));
create policy p1 on expense_categories for insert to authenticated with check(permitted(organisation_id,'expense_categories',department,owner_id,'insert'));
create policy p2 on expense_categories for update to authenticated using(permitted(organisation_id,'expense_categories',department,owner_id,'update'));
create policy p3 on expense_categories for delete to authenticated using(permitted(organisation_id,'expense_categories',department,owner_id,'delete'));
create trigger guard before insert or update on expense_categories for each row execute function guard_row();
create trigger audit after insert or update or delete on expense_categories for each row execute function log_change();

create table tasks(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on tasks(organisation_id,day,department);
create index on tasks(owner_id);
alter table tasks enable row level security;
grant select,insert,update,delete on tasks to authenticated;
create policy p0 on tasks for select to authenticated using(permitted(organisation_id,'tasks',department,owner_id,'read'));
create policy p1 on tasks for insert to authenticated with check(permitted(organisation_id,'tasks',department,owner_id,'insert'));
create policy p2 on tasks for update to authenticated using(permitted(organisation_id,'tasks',department,owner_id,'update'));
create policy p3 on tasks for delete to authenticated using(permitted(organisation_id,'tasks',department,owner_id,'delete'));
create trigger guard before insert or update on tasks for each row execute function guard_row();
create trigger audit after insert or update or delete on tasks for each row execute function log_change();

create table projects(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on projects(organisation_id,day,department);
create index on projects(owner_id);
alter table projects enable row level security;
grant select,insert,update,delete on projects to authenticated;
create policy p0 on projects for select to authenticated using(permitted(organisation_id,'projects',department,owner_id,'read'));
create policy p1 on projects for insert to authenticated with check(permitted(organisation_id,'projects',department,owner_id,'insert'));
create policy p2 on projects for update to authenticated using(permitted(organisation_id,'projects',department,owner_id,'update'));
create policy p3 on projects for delete to authenticated using(permitted(organisation_id,'projects',department,owner_id,'delete'));
create trigger guard before insert or update on projects for each row execute function guard_row();
create trigger audit after insert or update or delete on projects for each row execute function log_change();

create table subtasks(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on subtasks(organisation_id,day,department);
create index on subtasks(owner_id);
alter table subtasks enable row level security;
grant select,insert,update,delete on subtasks to authenticated;
create policy p0 on subtasks for select to authenticated using(permitted(organisation_id,'subtasks',department,owner_id,'read'));
create policy p1 on subtasks for insert to authenticated with check(permitted(organisation_id,'subtasks',department,owner_id,'insert'));
create policy p2 on subtasks for update to authenticated using(permitted(organisation_id,'subtasks',department,owner_id,'update'));
create policy p3 on subtasks for delete to authenticated using(permitted(organisation_id,'subtasks',department,owner_id,'delete'));
create trigger guard before insert or update on subtasks for each row execute function guard_row();
create trigger audit after insert or update or delete on subtasks for each row execute function log_change();

create table task_comments(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on task_comments(organisation_id,day,department);
create index on task_comments(owner_id);
alter table task_comments enable row level security;
grant select,insert,update,delete on task_comments to authenticated;
create policy p0 on task_comments for select to authenticated using(permitted(organisation_id,'task_comments',department,owner_id,'read'));
create policy p1 on task_comments for insert to authenticated with check(permitted(organisation_id,'task_comments',department,owner_id,'insert'));
create policy p2 on task_comments for update to authenticated using(permitted(organisation_id,'task_comments',department,owner_id,'update'));
create policy p3 on task_comments for delete to authenticated using(permitted(organisation_id,'task_comments',department,owner_id,'delete'));
create trigger guard before insert or update on task_comments for each row execute function guard_row();
create trigger audit after insert or update or delete on task_comments for each row execute function log_change();

create table employees(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on employees(organisation_id,day,department);
create index on employees(owner_id);
alter table employees enable row level security;
grant select,insert,update,delete on employees to authenticated;
create policy p0 on employees for select to authenticated using(permitted(organisation_id,'employees',department,owner_id,'read'));
create policy p1 on employees for insert to authenticated with check(permitted(organisation_id,'employees',department,owner_id,'insert'));
create policy p2 on employees for update to authenticated using(permitted(organisation_id,'employees',department,owner_id,'update'));
create policy p3 on employees for delete to authenticated using(permitted(organisation_id,'employees',department,owner_id,'delete'));
create trigger guard before insert or update on employees for each row execute function guard_row();
create trigger audit after insert or update or delete on employees for each row execute function log_change();

create table employee_attendance(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on employee_attendance(organisation_id,day,department);
create index on employee_attendance(owner_id);
alter table employee_attendance enable row level security;
grant select,insert,update,delete on employee_attendance to authenticated;
create policy p0 on employee_attendance for select to authenticated using(permitted(organisation_id,'employee_attendance',department,owner_id,'read'));
create policy p1 on employee_attendance for insert to authenticated with check(permitted(organisation_id,'employee_attendance',department,owner_id,'insert'));
create policy p2 on employee_attendance for update to authenticated using(permitted(organisation_id,'employee_attendance',department,owner_id,'update'));
create policy p3 on employee_attendance for delete to authenticated using(permitted(organisation_id,'employee_attendance',department,owner_id,'delete'));
create trigger guard before insert or update on employee_attendance for each row execute function guard_row();
create trigger audit after insert or update or delete on employee_attendance for each row execute function log_change();

create table employee_leaves(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on employee_leaves(organisation_id,day,department);
create index on employee_leaves(owner_id);
alter table employee_leaves enable row level security;
grant select,insert,update,delete on employee_leaves to authenticated;
create policy p0 on employee_leaves for select to authenticated using(permitted(organisation_id,'employee_leaves',department,owner_id,'read'));
create policy p1 on employee_leaves for insert to authenticated with check(permitted(organisation_id,'employee_leaves',department,owner_id,'insert'));
create policy p2 on employee_leaves for update to authenticated using(permitted(organisation_id,'employee_leaves',department,owner_id,'update'));
create policy p3 on employee_leaves for delete to authenticated using(permitted(organisation_id,'employee_leaves',department,owner_id,'delete'));
create trigger guard before insert or update on employee_leaves for each row execute function guard_row();
create trigger audit after insert or update or delete on employee_leaves for each row execute function log_change();

create table payroll_records(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on payroll_records(organisation_id,day,department);
create index on payroll_records(owner_id);
alter table payroll_records enable row level security;
grant select,insert,update,delete on payroll_records to authenticated;
create policy p0 on payroll_records for select to authenticated using(permitted(organisation_id,'payroll_records',department,owner_id,'read'));
create policy p1 on payroll_records for insert to authenticated with check(permitted(organisation_id,'payroll_records',department,owner_id,'insert'));
create policy p2 on payroll_records for update to authenticated using(permitted(organisation_id,'payroll_records',department,owner_id,'update'));
create policy p3 on payroll_records for delete to authenticated using(permitted(organisation_id,'payroll_records',department,owner_id,'delete'));
create trigger guard before insert or update on payroll_records for each row execute function guard_row();
create trigger audit after insert or update or delete on payroll_records for each row execute function log_change();

create table institutions(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on institutions(organisation_id,day,department);
create index on institutions(owner_id);
alter table institutions enable row level security;
grant select,insert,update,delete on institutions to authenticated;
create policy p0 on institutions for select to authenticated using(permitted(organisation_id,'institutions',department,owner_id,'read'));
create policy p1 on institutions for insert to authenticated with check(permitted(organisation_id,'institutions',department,owner_id,'insert'));
create policy p2 on institutions for update to authenticated using(permitted(organisation_id,'institutions',department,owner_id,'update'));
create policy p3 on institutions for delete to authenticated using(permitted(organisation_id,'institutions',department,owner_id,'delete'));
create trigger guard before insert or update on institutions for each row execute function guard_row();
create trigger audit after insert or update or delete on institutions for each row execute function log_change();

create table partnerships(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on partnerships(organisation_id,day,department);
create index on partnerships(owner_id);
alter table partnerships enable row level security;
grant select,insert,update,delete on partnerships to authenticated;
create policy p0 on partnerships for select to authenticated using(permitted(organisation_id,'partnerships',department,owner_id,'read'));
create policy p1 on partnerships for insert to authenticated with check(permitted(organisation_id,'partnerships',department,owner_id,'insert'));
create policy p2 on partnerships for update to authenticated using(permitted(organisation_id,'partnerships',department,owner_id,'update'));
create policy p3 on partnerships for delete to authenticated using(permitted(organisation_id,'partnerships',department,owner_id,'delete'));
create trigger guard before insert or update on partnerships for each row execute function guard_row();
create trigger audit after insert or update or delete on partnerships for each row execute function log_change();

create table goals(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on goals(organisation_id,day,department);
create index on goals(owner_id);
alter table goals enable row level security;
grant select,insert,update,delete on goals to authenticated;
create policy p0 on goals for select to authenticated using(permitted(organisation_id,'goals',department,owner_id,'read'));
create policy p1 on goals for insert to authenticated with check(permitted(organisation_id,'goals',department,owner_id,'insert'));
create policy p2 on goals for update to authenticated using(permitted(organisation_id,'goals',department,owner_id,'update'));
create policy p3 on goals for delete to authenticated using(permitted(organisation_id,'goals',department,owner_id,'delete'));
create trigger guard before insert or update on goals for each row execute function guard_row();
create trigger audit after insert or update or delete on goals for each row execute function log_change();

create table goal_progress(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on goal_progress(organisation_id,day,department);
create index on goal_progress(owner_id);
alter table goal_progress enable row level security;
grant select,insert,update,delete on goal_progress to authenticated;
create policy p0 on goal_progress for select to authenticated using(permitted(organisation_id,'goal_progress',department,owner_id,'read'));
create policy p1 on goal_progress for insert to authenticated with check(permitted(organisation_id,'goal_progress',department,owner_id,'insert'));
create policy p2 on goal_progress for update to authenticated using(permitted(organisation_id,'goal_progress',department,owner_id,'update'));
create policy p3 on goal_progress for delete to authenticated using(permitted(organisation_id,'goal_progress',department,owner_id,'delete'));
create trigger guard before insert or update on goal_progress for each row execute function guard_row();
create trigger audit after insert or update or delete on goal_progress for each row execute function log_change();

create table report_configurations(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on report_configurations(organisation_id,day,department);
create index on report_configurations(owner_id);
alter table report_configurations enable row level security;
grant select,insert,update,delete on report_configurations to authenticated;
create policy p0 on report_configurations for select to authenticated using(permitted(organisation_id,'report_configurations',department,owner_id,'read'));
create policy p1 on report_configurations for insert to authenticated with check(permitted(organisation_id,'report_configurations',department,owner_id,'insert'));
create policy p2 on report_configurations for update to authenticated using(permitted(organisation_id,'report_configurations',department,owner_id,'update'));
create policy p3 on report_configurations for delete to authenticated using(permitted(organisation_id,'report_configurations',department,owner_id,'delete'));
create trigger guard before insert or update on report_configurations for each row execute function guard_row();
create trigger audit after insert or update or delete on report_configurations for each row execute function log_change();

create table calendar_events(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on calendar_events(organisation_id,day,department);
create index on calendar_events(owner_id);
alter table calendar_events enable row level security;
grant select,insert,update,delete on calendar_events to authenticated;
create policy p0 on calendar_events for select to authenticated using(permitted(organisation_id,'calendar_events',department,owner_id,'read'));
create policy p1 on calendar_events for insert to authenticated with check(permitted(organisation_id,'calendar_events',department,owner_id,'insert'));
create policy p2 on calendar_events for update to authenticated using(permitted(organisation_id,'calendar_events',department,owner_id,'update'));
create policy p3 on calendar_events for delete to authenticated using(permitted(organisation_id,'calendar_events',department,owner_id,'delete'));
create trigger guard before insert or update on calendar_events for each row execute function guard_row();
create trigger audit after insert or update or delete on calendar_events for each row execute function log_change();

create table approvals(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on approvals(organisation_id,day,department);
create index on approvals(owner_id);
alter table approvals enable row level security;
grant select,insert,update,delete on approvals to authenticated;
create policy p0 on approvals for select to authenticated using(permitted(organisation_id,'approvals',department,owner_id,'read'));
create policy p1 on approvals for insert to authenticated with check(permitted(organisation_id,'approvals',department,owner_id,'insert'));
create policy p2 on approvals for update to authenticated using(permitted(organisation_id,'approvals',department,owner_id,'update'));
create policy p3 on approvals for delete to authenticated using(permitted(organisation_id,'approvals',department,owner_id,'delete'));
create trigger guard before insert or update on approvals for each row execute function guard_row();
create trigger audit after insert or update or delete on approvals for each row execute function log_change();

create table decisions(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on decisions(organisation_id,day,department);
create index on decisions(owner_id);
alter table decisions enable row level security;
grant select,insert,update,delete on decisions to authenticated;
create policy p0 on decisions for select to authenticated using(permitted(organisation_id,'decisions',department,owner_id,'read'));
create policy p1 on decisions for insert to authenticated with check(permitted(organisation_id,'decisions',department,owner_id,'insert'));
create policy p2 on decisions for update to authenticated using(permitted(organisation_id,'decisions',department,owner_id,'update'));
create policy p3 on decisions for delete to authenticated using(permitted(organisation_id,'decisions',department,owner_id,'delete'));
create trigger guard before insert or update on decisions for each row execute function guard_row();
create trigger audit after insert or update or delete on decisions for each row execute function log_change();

create table documents(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on documents(organisation_id,day,department);
create index on documents(owner_id);
alter table documents enable row level security;
grant select,insert,update,delete on documents to authenticated;
create policy p0 on documents for select to authenticated using(permitted(organisation_id,'documents',department,owner_id,'read'));
create policy p1 on documents for insert to authenticated with check(permitted(organisation_id,'documents',department,owner_id,'insert'));
create policy p2 on documents for update to authenticated using(permitted(organisation_id,'documents',department,owner_id,'update'));
create policy p3 on documents for delete to authenticated using(permitted(organisation_id,'documents',department,owner_id,'delete'));
create trigger guard before insert or update on documents for each row execute function guard_row();
create trigger audit after insert or update or delete on documents for each row execute function log_change();

create table departments(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on departments(organisation_id,day,department);
create index on departments(owner_id);
alter table departments enable row level security;
grant select,insert,update,delete on departments to authenticated;
create policy p0 on departments for select to authenticated using(permitted(organisation_id,'departments',department,owner_id,'read'));
create policy p1 on departments for insert to authenticated with check(permitted(organisation_id,'departments',department,owner_id,'insert'));
create policy p2 on departments for update to authenticated using(permitted(organisation_id,'departments',department,owner_id,'update'));
create policy p3 on departments for delete to authenticated using(permitted(organisation_id,'departments',department,owner_id,'delete'));
create trigger guard before insert or update on departments for each row execute function guard_row();
create trigger audit after insert or update or delete on departments for each row execute function log_change();

create table kpi_definitions(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on kpi_definitions(organisation_id,day,department);
create index on kpi_definitions(owner_id);
alter table kpi_definitions enable row level security;
grant select,insert,update,delete on kpi_definitions to authenticated;
create policy p0 on kpi_definitions for select to authenticated using(permitted(organisation_id,'kpi_definitions',department,owner_id,'read'));
create policy p1 on kpi_definitions for insert to authenticated with check(permitted(organisation_id,'kpi_definitions',department,owner_id,'insert'));
create policy p2 on kpi_definitions for update to authenticated using(permitted(organisation_id,'kpi_definitions',department,owner_id,'update'));
create policy p3 on kpi_definitions for delete to authenticated using(permitted(organisation_id,'kpi_definitions',department,owner_id,'delete'));
create trigger guard before insert or update on kpi_definitions for each row execute function guard_row();
create trigger audit after insert or update or delete on kpi_definitions for each row execute function log_change();

create table notifications(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on notifications(organisation_id,day,department);
create index on notifications(owner_id);
alter table notifications enable row level security;
grant select,insert,update,delete on notifications to authenticated;
create policy p0 on notifications for select to authenticated using(permitted(organisation_id,'notifications',department,owner_id,'read'));
create policy p1 on notifications for insert to authenticated with check(permitted(organisation_id,'notifications',department,owner_id,'insert'));
create policy p2 on notifications for update to authenticated using(permitted(organisation_id,'notifications',department,owner_id,'update'));
create policy p3 on notifications for delete to authenticated using(permitted(organisation_id,'notifications',department,owner_id,'delete'));
create trigger guard before insert or update on notifications for each row execute function guard_row();
create trigger audit after insert or update or delete on notifications for each row execute function log_change();

create table ai_insights(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on ai_insights(organisation_id,day,department);
create index on ai_insights(owner_id);
alter table ai_insights enable row level security;
grant select,insert,update,delete on ai_insights to authenticated;
create policy p0 on ai_insights for select to authenticated using(permitted(organisation_id,'ai_insights',department,owner_id,'read'));
create policy p1 on ai_insights for insert to authenticated with check(permitted(organisation_id,'ai_insights',department,owner_id,'insert'));
create policy p2 on ai_insights for update to authenticated using(permitted(organisation_id,'ai_insights',department,owner_id,'update'));
create policy p3 on ai_insights for delete to authenticated using(permitted(organisation_id,'ai_insights',department,owner_id,'delete'));
create trigger guard before insert or update on ai_insights for each row execute function guard_row();
create trigger audit after insert or update or delete on ai_insights for each row execute function log_change();

create table project_members(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on project_members(organisation_id,day,department);
create index on project_members(owner_id);
alter table project_members enable row level security;
grant select,insert,update,delete on project_members to authenticated;
create policy p0 on project_members for select to authenticated using(permitted(organisation_id,'project_members',department,owner_id,'read'));
create policy p1 on project_members for insert to authenticated with check(permitted(organisation_id,'project_members',department,owner_id,'insert'));
create policy p2 on project_members for update to authenticated using(permitted(organisation_id,'project_members',department,owner_id,'update'));
create policy p3 on project_members for delete to authenticated using(permitted(organisation_id,'project_members',department,owner_id,'delete'));
create trigger guard before insert or update on project_members for each row execute function guard_row();
create trigger audit after insert or update or delete on project_members for each row execute function log_change();

create table task_attachments(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on task_attachments(organisation_id,day,department);
create index on task_attachments(owner_id);
alter table task_attachments enable row level security;
grant select,insert,update,delete on task_attachments to authenticated;
create policy p0 on task_attachments for select to authenticated using(permitted(organisation_id,'task_attachments',department,owner_id,'read'));
create policy p1 on task_attachments for insert to authenticated with check(permitted(organisation_id,'task_attachments',department,owner_id,'insert'));
create policy p2 on task_attachments for update to authenticated using(permitted(organisation_id,'task_attachments',department,owner_id,'update'));
create policy p3 on task_attachments for delete to authenticated using(permitted(organisation_id,'task_attachments',department,owner_id,'delete'));
create trigger guard before insert or update on task_attachments for each row execute function guard_row();
create trigger audit after insert or update or delete on task_attachments for each row execute function log_change();

create table approval_history(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on approval_history(organisation_id,day,department);
create index on approval_history(owner_id);
alter table approval_history enable row level security;
grant select,insert,update,delete on approval_history to authenticated;
create policy p0 on approval_history for select to authenticated using(permitted(organisation_id,'approval_history',department,owner_id,'read'));
create policy p1 on approval_history for insert to authenticated with check(permitted(organisation_id,'approval_history',department,owner_id,'insert'));
create policy p2 on approval_history for update to authenticated using(permitted(organisation_id,'approval_history',department,owner_id,'update'));
create policy p3 on approval_history for delete to authenticated using(permitted(organisation_id,'approval_history',department,owner_id,'delete'));
create trigger guard before insert or update on approval_history for each row execute function guard_row();
create trigger audit after insert or update or delete on approval_history for each row execute function log_change();

create table invoice_items(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on invoice_items(organisation_id,day,department);
create index on invoice_items(owner_id);
alter table invoice_items enable row level security;
grant select,insert,update,delete on invoice_items to authenticated;
create policy p0 on invoice_items for select to authenticated using(permitted(organisation_id,'invoice_items',department,owner_id,'read'));
create policy p1 on invoice_items for insert to authenticated with check(permitted(organisation_id,'invoice_items',department,owner_id,'insert'));
create policy p2 on invoice_items for update to authenticated using(permitted(organisation_id,'invoice_items',department,owner_id,'update'));
create policy p3 on invoice_items for delete to authenticated using(permitted(organisation_id,'invoice_items',department,owner_id,'delete'));
create trigger guard before insert or update on invoice_items for each row execute function guard_row();
create trigger audit after insert or update or delete on invoice_items for each row execute function log_change();

create table kpi_snapshots(
id uuid primary key default gen_random_uuid(),organisation_id uuid not null references organisations,
name text not null check(length(trim(name)) between 1 and 200),status text not null,day date not null,due date,department text not null,
owner_id uuid,created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
amount numeric(15,2) check(amount>=0),details jsonb not null default '{}' check(jsonb_typeof(details)='object'),
parent_id uuid, unique(organisation_id,id), foreign key(organisation_id,owner_id) references profiles(organisation_id,id)

);
create index on kpi_snapshots(organisation_id,day,department);
create index on kpi_snapshots(owner_id);
alter table kpi_snapshots enable row level security;
grant select,insert,update,delete on kpi_snapshots to authenticated;
create policy p0 on kpi_snapshots for select to authenticated using(permitted(organisation_id,'kpi_snapshots',department,owner_id,'read'));
create policy p1 on kpi_snapshots for insert to authenticated with check(permitted(organisation_id,'kpi_snapshots',department,owner_id,'insert'));
create policy p2 on kpi_snapshots for update to authenticated using(permitted(organisation_id,'kpi_snapshots',department,owner_id,'update'));
create policy p3 on kpi_snapshots for delete to authenticated using(permitted(organisation_id,'kpi_snapshots',department,owner_id,'delete'));
create trigger guard before insert or update on kpi_snapshots for each row execute function guard_row();
create trigger audit after insert or update or delete on kpi_snapshots for each row execute function log_change();
alter table deals add foreign key(organisation_id,parent_id) references leads(organisation_id,id);
alter table deal_activities add foreign key(organisation_id,parent_id) references deals(organisation_id,id);
alter table sales_records add foreign key(organisation_id,parent_id) references deals(organisation_id,id);
alter table campaign_metrics add foreign key(organisation_id,parent_id) references campaigns(organisation_id,id);
alter table tasks add foreign key(organisation_id,parent_id) references projects(organisation_id,id);
alter table subtasks add foreign key(organisation_id,parent_id) references tasks(organisation_id,id);
alter table task_comments add foreign key(organisation_id,parent_id) references tasks(organisation_id,id);
alter table transactions add foreign key(organisation_id,parent_id) references projects(organisation_id,id);
alter table payments add foreign key(organisation_id,parent_id) references invoices(organisation_id,id);
alter table partnerships add foreign key(organisation_id,parent_id) references institutions(organisation_id,id);
alter table goal_progress add foreign key(organisation_id,parent_id) references goals(organisation_id,id);
alter table employee_attendance add foreign key(organisation_id,parent_id) references employees(organisation_id,id);
alter table employee_leaves add foreign key(organisation_id,parent_id) references employees(organisation_id,id);
alter table payroll_records add foreign key(organisation_id,parent_id) references employees(organisation_id,id);
alter table calendar_events add foreign key(organisation_id,parent_id) references projects(organisation_id,id);
alter table task_attachments add foreign key(organisation_id,parent_id) references tasks(organisation_id,id);
alter table approval_history add foreign key(organisation_id,parent_id) references approvals(organisation_id,id);
alter table invoice_items add foreign key(organisation_id,parent_id) references invoices(organisation_id,id);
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

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('business','business',false,5242880,array['application/pdf','image/png','image/jpeg']);
create policy private_files on storage.objects for all to authenticated using(bucket_id='business' and (storage.foldername(name))[1]=(me()).organisation_id::text and (me()).role='Founder') with check(bucket_id='business' and (storage.foldername(name))[1]=(me()).organisation_id::text and (me()).role='Founder');
