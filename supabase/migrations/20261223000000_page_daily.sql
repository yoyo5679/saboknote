-- 사복노트: 페이지별 방문 기록 (프롬프트·계산기·가이드·게임 링크)
-- 어느 쓰레드 글(링크)이 사람을 데려왔는지 본다. 여러 번 실행해도 안전.

create table if not exists public.page_daily (
  day date not null,
  path text not null check (char_length(path) <= 100),
  src text not null default '',
  n integer not null default 1 check (n >= 0),
  primary key (day, path, src)
);
-- 정책을 만들지 않는다 → 클라이언트는 읽기·쓰기 모두 불가, 아래 함수로만 기록
alter table public.page_daily enable row level security;
revoke all on public.page_daily from anon, authenticated;

create or replace function public.track_page(p text, source text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  sources text[] := array[
    'instagram','threads','kakao','naver','google','daum','facebook','youtube','band',
    'workbook','direct','other'
  ];
  s text := case when source = any(sources) then source else 'other' end;
  d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if p is null or char_length(p) > 100 or p !~ '^/[a-z0-9_/-]*(\.html)?$' then
    return;
  end if;
  -- 없는 주소를 마구 보내 표를 부풀리는 것 방지: 하루에 새 줄은 1000개까지
  if not exists (select 1 from public.page_daily where day = d and path = p and src = s)
     and (select count(*) from public.page_daily where day = d) >= 1000 then
    return;
  end if;
  insert into public.page_daily as t (day, path, src, n)
  values (d, p, s, 1)
  on conflict (day, path, src) do update set n = least(t.n + 1, 100000);
end;
$$;
revoke all on function public.track_page(text, text) from public;
grant execute on function public.track_page(text, text) to anon, authenticated;
