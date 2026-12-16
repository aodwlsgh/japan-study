-- 달콩이 일본어 코치 창고(Supabase) 설계도. 몇 번 다시 돌려도 같은 결과가 되게 썼다.
-- 표 3개:
--  - saves: 한 사람당 한 줄. 앱의 일기장(SaveData) 전체를 data 에 넣는다. rev = 바뀐 횟수 (rev가 같을 때만 바꾸기)
--  - push_subs: 폰의 알림 주소 (공부 알림)
--  - recovery_codes: 비밀번호 복구 코드. 해시만 저장. 창고 프로그램(account)만 읽고 쓴다
-- 자물쇠(RLS): 로그인한 사람은 자기 줄만. 로그인 안 한 사람(anon)은 아무 표도 못 본다.

-- ── 기록 ──
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  rev integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint saves_size check (pg_column_size(data) < 2000000) -- 2MB 넘는 기록은 거절
);
alter table public.saves enable row level security;
drop policy if exists saves_select on public.saves;
drop policy if exists saves_insert on public.saves;
drop policy if exists saves_update on public.saves;
create policy saves_select on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy saves_insert on public.saves for insert to authenticated with check (user_id = (select auth.uid()));
create policy saves_update on public.saves for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.saves from anon, authenticated;
grant select, insert, update on public.saves to authenticated; -- 지우기 권한은 없음 (계정 지우기는 account 프로그램이)

-- ── 알림 주소 ──
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  notify_hour smallint not null default 21 check (notify_hour between 0 and 23),
  last_sent_day text,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_hour on public.push_subs (notify_hour);
alter table public.push_subs enable row level security;
drop policy if exists push_select on public.push_subs;
drop policy if exists push_insert on public.push_subs;
drop policy if exists push_update on public.push_subs;
drop policy if exists push_delete on public.push_subs;
create policy push_select on public.push_subs for select to authenticated using (user_id = (select auth.uid()));
create policy push_insert on public.push_subs for insert to authenticated with check (user_id = (select auth.uid()));
create policy push_update on public.push_subs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_delete on public.push_subs for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;

-- ── 복구 코드 (창고 프로그램만) ──
create table if not exists public.recovery_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  login_id text not null unique,
  code_hash text not null,
  created_at timestamptz not null default now(),
  fails integer not null default 0,
  locked_until timestamptz
);
alter table public.recovery_codes enable row level security; -- 규칙이 없으니 앱(anon, authenticated)은 못 본다
revoke all on public.recovery_codes from anon, authenticated;
