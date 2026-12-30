-- Removes the one demo job left by the zero-training build (TT-2026-0037, "ZZTEST Demo — safe to delete").
-- From the repo root:
--   docker exec -i supabase-db-y04kk0wwoswogw0oowcs04gw psql -U supabase_admin -d postgres < survey-system/scripts/mobile/remove-demo-job.sql
-- It refuses to run once any newer survey exists: project numbers are made by counting
-- surveys, so removing an older row would hand the next job a number already in use.
-- Photos and plans taken on the demo are files, not rows: remove the folders
-- survey-photos/ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce and company-assets/survey-plans/ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce in Supabase Studio.
\set ON_ERROR_STOP on
begin;
do $$
begin
  if not exists (select 1 from surveys where id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce' and client_name like 'ZZTEST%') then
    raise exception 'Demo job not found';
  end if;
  if exists (select 1 from surveys n, surveys d where d.id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce' and n.created_at > d.created_at) then
    raise exception 'A newer survey exists. Keep the demo job, or fix project numbering first';
  end if;
  if exists (select 1 from surveys where customer_id = '9bfa3c25-35d7-4410-a601-fe26fd1da1a4' and id <> 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce') then
    raise exception 'The demo customer has another survey';
  end if;
end $$;
delete from notifications where survey_id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce' or enquiry_id = 'bfb1ca0e-bb7e-4c0f-b276-03fa91500ef0';
delete from communication_log where survey_id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce' or enquiry_id = 'bfb1ca0e-bb7e-4c0f-b276-03fa91500ef0' or customer_id = '9bfa3c25-35d7-4410-a601-fe26fd1da1a4';
delete from payments where booking_id in (select id from survey_bookings where survey_id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce')
  or quotation_id in (select id from quotations where survey_id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce');
delete from quotation_acceptances where quotation_id in (select id from quotations where survey_id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce');
delete from survey_bookings where survey_id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce';
delete from surveys where id = 'ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce';
delete from enquiries where id = 'bfb1ca0e-bb7e-4c0f-b276-03fa91500ef0';
delete from customers where id = '9bfa3c25-35d7-4410-a601-fe26fd1da1a4';
commit;
