-- 게시판 보호: 본인 글만 수정·삭제, 관리자는 모든 글 삭제, 인터넷 주소 스팸 차단
-- 글 주인은 공개되는 동기화 코드(user_id)가 아니라 로그인 세션(auth.uid())으로 확인한다.
-- 관리자 계정은 board_admins에 직접 넣는다 (저장소에는 적지 않는다).
begin;

create table if not exists public.board_admins (uid uuid primary key references auth.users(id) on delete cascade);
alter table public.board_admins enable row level security;
revoke all on public.board_admins from anon, authenticated;

create or replace function public.is_board_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.board_admins where uid = (select auth.uid())) $$;
revoke all on function public.is_board_admin() from public, anon;
grant execute on function public.is_board_admin() to authenticated;

create or replace function public.has_link(t text) returns boolean
language sql immutable set search_path = '' as
$$ select coalesce(t, '') ~* '(https?\s*:\s*//|www\.|(^|[^a-z0-9])(t\.me|bit\.ly|han\.gl|me2\.do)/|[a-z0-9-]+\.(com|net|org|kr|shop|xyz|top|site|online|info|io|link|store|club|cc|app|biz|vip)(?![a-z0-9]))' $$;

create or replace function public.board_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  body text;
  board text;
begin
  -- 대시보드에서 직접 실행한 SQL은 그대로 둔다. 사이트 요청은 모두 authenticator로 들어온다.
  if session_user <> 'authenticator' then return new; end if;

  if tg_op = 'INSERT' then
    new.auth_uid := auth.uid();
    new.created_at := now();
  else
    new.id := old.id;
    new.auth_uid := old.auth_uid;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;

  if tg_table_name in ('posts', 'community_posts') then
    body := concat_ws(' ', new.title, new.content, new.author);
    board := new.category;
  else
    if tg_op = 'UPDATE' then new.post_id := old.post_id; end if;
    body := concat_ws(' ', new.content, new.author);
    if tg_table_name = 'community_replies' then
      select p.category into board from public.community_posts p where p.id = new.post_id;
    end if;
  end if;

  if public.has_link(body)
     and not (tg_table_name like 'community%' and coalesce(board, '') = '정보 공유방')
     and not public.is_board_admin() then
    raise exception 'LINK_NOT_ALLOWED';
  end if;
  return new;
end $$;
revoke all on function public.board_guard() from public, anon, authenticated;

do $$
declare t text; p record;
begin
  foreach t in array array['community_posts', 'community_replies', 'posts', 'replies'] loop
    execute format('alter table public.%I add column if not exists auth_uid uuid', t);
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t and cmd in ('UPDATE', 'DELETE', 'ALL') loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('create policy "own update" on public.%I for update to authenticated using (auth_uid = (select auth.uid())) with check (auth_uid = (select auth.uid()))', t);
    execute format('create policy "own or admin delete" on public.%I for delete to authenticated using (auth_uid = (select auth.uid()) or (select public.is_board_admin()))', t);
    execute format('drop trigger if exists board_guard on public.%I', t);
    execute format('create trigger board_guard before insert or update on public.%I for each row execute function public.board_guard()', t);
  end loop;
end $$;

commit;
