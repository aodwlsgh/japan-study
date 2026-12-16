-- 공부 알림 시계: 매시 정각에 창고 프로그램 send-reminders 를 부른다.
-- 시계 비밀번호(CRON_SECRET)는 여기 적지 않고, 창고 금고(vault)의 'japan_cron_secret' 에서 꺼내 쓴다.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'japan-reminders';
select cron.schedule(
  'japan-reminders',
  '0 * * * *',
  $job$
  select net.http_post(
    url := 'https://tycoagvrwfityneuispl.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'japan_cron_secret' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $job$
);
