-- 吃什么 · 校园美食地图 —— 共享评价（CloudBase PostgreSQL / PG 模式）
-- 在 CloudBase 控制台 → 数据库 → SQL 编辑器（或 DMC 数据库管理）里执行本文件。
-- 执行前请确认当前环境是 PG 模式（2026-10-30 之后新建的环境默认就是 PG 模式）。

-- 1) 评价表：一个设备对一道菜只保留一条（可更新），公开读取仅 visible
create table if not exists public.reviews (
  id          bigint generated always as identity primary key,
  dish_key    text        not null,
  area        text        not null,
  rating      smallint    not null check (rating between 1 and 4),
  body        text        not null default '',
  nickname    text        not null default '',
  device_id   text        not null,
  status      text        not null default 'visible'
              check (status in ('visible', 'pending', 'hidden')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint reviews_dish_device_key unique (dish_key, device_id),
  constraint reviews_dish_key_len check (char_length(dish_key) between 1 and 120),
  constraint reviews_area_len check (char_length(area) between 1 and 20),
  constraint reviews_body_len check (char_length(body) <= 120),
  constraint reviews_nickname_len check (char_length(nickname) <= 20),
  constraint reviews_device_len check (char_length(device_id) between 8 and 64)
);

create index if not exists reviews_dish_idx on public.reviews (dish_key, status, created_at desc);
create index if not exists reviews_area_idx on public.reviews (area, status);

-- 2) 行级权限：anon 只能读 visible；写入只通过下面的函数，不直接给表写权限
alter table public.reviews enable row level security;

revoke all on public.reviews from public, anon, authenticated;
grant select on public.reviews to anon;

drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read
  on public.reviews
  for select
  to anon
  using (status = 'visible');

-- 3) 提交/修改评价的函数：客户端用 app.rdb().rpc('submit_review', {...}) 调用
--    security definer + 固定 search_path，避免直接暴露表写权限；函数内做长度与取值校验。
create or replace function public.submit_review(
  p_dish_key  text,
  p_area      text,
  p_rating    integer,
  p_body      text default '',
  p_nickname  text default '',
  p_device_id text default ''
) returns public.reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  r        public.reviews;
  v_dish   text := btrim(coalesce(p_dish_key, ''));
  v_area   text := btrim(coalesce(p_area, ''));
  v_body   text := btrim(coalesce(p_body, ''));
  v_nick   text := btrim(coalesce(p_nickname, ''));
begin
  if char_length(v_dish) < 1 or char_length(v_dish) > 120 then
    raise exception 'invalid_dish';
  end if;
  if v_area !~ '^[a-z0-9_-]{1,20}$' then
    raise exception 'invalid_area';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 4 then
    raise exception 'invalid_rating';
  end if;
  if char_length(v_body) > 120 then
    raise exception 'body_too_long';
  end if;
  if char_length(v_nick) > 20 then
    raise exception 'nickname_too_long';
  end if;
  if char_length(coalesce(p_device_id, '')) < 8 or char_length(p_device_id) > 64 then
    raise exception 'invalid_device';
  end if;

  -- 同一设备 2 秒内最多提交一次，先做最简限频；以后可在云函数里加更严的策略
  if exists (
    select 1 from public.reviews
    where device_id = p_device_id
      and updated_at > now() - interval '2 seconds'
  ) then
    raise exception 'too_fast';
  end if;

  insert into public.reviews (dish_key, area, rating, body, nickname, device_id)
  values (v_dish, v_area, p_rating, v_body, v_nick, p_device_id)
  on conflict (dish_key, device_id) do update
    set rating     = excluded.rating,
        body       = excluded.body,
        nickname   = excluded.nickname,
        area       = excluded.area,
        status     = 'visible',
        updated_at = now()
  returning * into r;

  return r;
end;
$$;

revoke all on function public.submit_review(text, text, integer, text, text, text) from public;
grant execute on function public.submit_review(text, text, integer, text, text, text) to anon;

-- 4) 菜品汇总视图：客户端排行榜 / 榜单直接读它（bayes 等公式在前端算）
create or replace view public.review_summary as
select
  dish_key,
  area,
  count(*)::int              as n,
  sum(rating)::int           as sum_rating,
  round(avg(rating)::numeric, 2) as avg_rating
from public.reviews
where status = 'visible'
group by dish_key, area;

revoke all on public.review_summary from public, authenticated;
grant select on public.review_summary to anon;

-- 验证（可选）：确认 anon 只能看到 visible、函数存在
-- select * from pg_policies where tablename = 'reviews';
-- select * from pg_proc where proname = 'submit_review';
