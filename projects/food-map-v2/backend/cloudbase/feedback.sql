-- 吃什么 · 校园美食地图 —— 轻量匿名反馈（CloudBase PostgreSQL / PG 模式）
-- 在 CloudBase 控制台 → PostgreSQL → SQL 编辑器里执行本文件（可重复执行）。
-- 定位：只收「试用反馈」，只写不读；没有运营后台，开发者用 SQL 编辑器查看 / 标记。
--
-- 读取（控制台 SQL 编辑器，anon 读不到）：
--   select id, kind, device_id, content, status, created_at
--   from public.feedback order by created_at desc limit 100;
--   update public.feedback set status = 'read' where id = ...;
--   delete from public.feedback where id = ...;
--
-- 两类 kind：
--   app  —— App「我的 → 试用反馈」的匿名提交：{ "text": "...", "stats": { meals, fromRec, ... } }
--   page —— 独立反馈页 feedback.html：{ name, meals, accuracy, smooth, good, wish, cont, contact }
-- 只上传文字和聚合数字；照片 / 逐餐明细不上传。device_id 是随机生成的设备编号，只用于防刷。

-- 1) 反馈表：只追加，不保存 IP / UA 等额外标识
create table if not exists public.feedback (
  id          bigint generated always as identity primary key,
  kind        text        not null check (kind in ('app', 'page')),
  device_id   text        not null,
  content     jsonb       not null default '{}'::jsonb,
  status      text        not null default 'new' check (status in ('new', 'read', 'archived')),
  created_at  timestamptz not null default now(),
  constraint feedback_device_len check (char_length(device_id) between 8 and 64),
  constraint feedback_content_obj check (jsonb_typeof(content) = 'object'),
  constraint feedback_content_size check (octet_length(content::text) <= 8192)
);

create index if not exists feedback_created_idx on public.feedback (created_at desc);
create index if not exists feedback_status_idx on public.feedback (status, created_at desc);
create index if not exists feedback_device_idx on public.feedback (device_id, created_at desc);

-- 2) 行级权限：客户端（anon / authenticated）对表没有任何权限；
--    只通过下面的 security definer 函数写入，也没有公开的读取策略（控制台是管理员连接，不受影响）。
alter table public.feedback enable row level security;

revoke all on public.feedback from public, anon, authenticated;

-- 3) 提交函数：客户端用 app.rdb().rpc('submit_feedback', {...}) 调用
--    做字段长度 / 体积校验 + 30 秒 1 条、每天 20 条的限频（小规模试用够用；公开页面没有登录态）。
create or replace function public.submit_feedback(
  p_kind      text,
  p_device_id text,
  p_content   jsonb
) returns public.feedback
language plpgsql
security definer
set search_path = public
as $$
declare
  r          public.feedback;
  v_kind     text := btrim(coalesce(p_kind, ''));
  v_device   text := btrim(coalesce(p_device_id, ''));
  v_content  jsonb := coalesce(p_content, '{}'::jsonb);
  v_recent   integer;
  v_daily    integer;
begin
  if v_kind not in ('app', 'page') then
    raise exception 'invalid_kind';
  end if;
  if char_length(v_device) < 8 or char_length(v_device) > 64 then
    raise exception 'invalid_device';
  end if;
  if v_device !~ '^d-[0-9a-f]{24}$' then
    raise exception 'invalid_device';
  end if;
  if jsonb_typeof(v_content) <> 'object' then
    raise exception 'invalid_content';
  end if;
  if octet_length(v_content::text) > 8192 then
    raise exception 'content_too_long';
  end if;

  if v_kind = 'app' then
    if char_length(coalesce(v_content->>'text', '')) > 500 then
      raise exception 'text_too_long';
    end if;
    if jsonb_typeof(v_content->'stats') is distinct from 'object' then
      raise exception 'invalid_stats';
    end if;
    -- stats 只允许有限个顶层字段，避免塞入任意结构
    if (select count(*) from jsonb_object_keys(v_content->'stats')) > 20 then
      raise exception 'invalid_stats';
    end if;
  else
    if char_length(coalesce(v_content->>'name', '')) > 30
       or char_length(coalesce(v_content->>'good', '')) > 500
       or char_length(coalesce(v_content->>'wish', '')) > 300
       or char_length(coalesce(v_content->>'contact', '')) > 50 then
      raise exception 'field_too_long';
    end if;
  end if;

  if exists (
    select 1 from public.feedback f
    where f.device_id = v_device
      and f.created_at > now() - interval '30 seconds'
  ) then
    raise exception 'too_fast';
  end if;

  select count(*) into v_daily from public.feedback f
  where f.device_id = v_device
    and f.created_at > now() - interval '1 day';
  if v_daily >= 20 then
    raise exception 'daily_limit';
  end if;

  insert into public.feedback (kind, device_id, content)
  values (v_kind, v_device, v_content)
  returning * into r;

  return r;
end;
$$;

revoke all on function public.submit_feedback(text, text, jsonb) from public;
grant execute on function public.submit_feedback(text, text, jsonb) to anon;

-- 验证（可选）：
--   select * from pg_proc where proname = 'submit_feedback';
--   select relname, relrowsecurity from pg_class where relname = 'feedback';
--   确认 anon 不能 select：select * from public.feedback; 应报 permission denied
