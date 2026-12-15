-- 주간 친구 랭킹: 각자 올린 기록(saves.data)의 날짜별 경험치(xpLog)를 이번 주만 더해서 순위표를 만든다.
-- - 보여 주는 것: 아이디와 이번 주 경험치뿐 (기록 전체는 보여 주지 않는다)
-- - 랭킹을 끈 사람(settings.leagueOff = true)은 빠진다
-- - 로그인한 사람만 부를 수 있다
create or replace function public.league_week(week_start date)
returns table (login_id text, xp integer, me boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    split_part(u.email, '@', 1) as login_id,
    coalesce((
      select sum(least(case when e.value ~ '^[0-9]{1,6}$' then e.value::integer else 0 end, 5000))
      from jsonb_each_text(case when jsonb_typeof(s.data -> 'xpLog') = 'object' then s.data -> 'xpLog' else '{}'::jsonb end) as e
      where e.key >= to_char(week_start, 'YYYY-MM-DD')
        and e.key < to_char(week_start + 7, 'YYYY-MM-DD')
    ), 0)::integer as xp,
    s.user_id = auth.uid() as me
  from public.saves s
  join auth.users u on u.id = s.user_id
  where coalesce(s.data -> 'settings' ->> 'leagueOff', 'false') <> 'true'
  order by xp desc, login_id
  limit 50;
$$;

revoke all on function public.league_week(date) from public;
revoke all on function public.league_week(date) from anon;
grant execute on function public.league_week(date) to authenticated;
