-- Booki — run reminders + auto-release every 10 minutes from inside Supabase (free, no Vercel Pro needed).
-- 1) Replace YOUR-DOMAIN and YOUR_CRON_SECRET (the same value as CRON_SECRET in Vercel).
-- 2) Supabase → SQL Editor → paste → Run.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('booki-reminders') where exists (select 1 from cron.job where jobname = 'booki-reminders');

select cron.schedule(
  'booki-reminders',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://YOUR-DOMAIN/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET'),
    timeout_milliseconds := 30000
  );
  $$
);

-- check it:  select * from cron.job_run_details order by start_time desc limit 5;
-- see the answers:  select status_code, content from net._http_response order by created desc limit 5;
