-- Optional Supabase migration after enabling pg_cron.
create unique index one_daily_notice on notifications(organisation_id,owner_id,day,(details->>'source'));
create or replace function public.send_reminders() returns void language sql security definer set search_path=public as $$
with scheduled as (
 select organisation_id,owner_id,id,name,due,'Task' as category from tasks where status<>'Completed'
 union all select organisation_id,owner_id,id,name,due,'Follow-up' from leads where status not in ('Converted','Lost')
 union all select organisation_id,owner_id,id,name,due,'Renewal' from partnerships where status='Active'
 union all select organisation_id,owner_id,id,name,due,'Invoice' from invoices where status='Outstanding'
 union all select organisation_id,owner_id,id,name,due,'Project' from projects where status not in ('Completed','Cancelled')
), local_date as (select (now() at time zone 'Asia/Kolkata')::date as today)
insert into notifications(organisation_id,owner_id,name,day,due,department,status,details,created_by)
select s.organisation_id,p.id,left(s.category||' · '||s.name,200),today,s.due,p.department,'Unread',jsonb_build_object('source',s.id),p.id
from scheduled s join profiles p on p.organisation_id=s.organisation_id and (p.role='Founder' or (p.id=s.owner_id and s.category in ('Task','Project'))) cross join local_date
where s.due<=today+3 on conflict do nothing
$$;
revoke execute on function public.send_reminders() from public,anon,authenticated;
select cron.schedule('work2hire-reminders','30 2 * * *','select public.send_reminders()');
