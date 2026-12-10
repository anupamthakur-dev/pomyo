-- Pomyo Phase 4D.1: server-side versions and compare-and-swap mutation APIs.
-- Clients must not blindly overwrite a row changed by another device while offline.

alter table public.todos
  add column sync_version bigint not null default 1,
  add constraint todos_sync_version_positive check (sync_version >= 1);

alter table public.user_preferences
  add column sync_version bigint not null default 1,
  add constraint user_preferences_sync_version_positive check (sync_version >= 1);

create or replace function public.bump_sync_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.sync_version := old.sync_version + 1;
  return new;
end;
$$;

create trigger todos_bump_sync_version
before update on public.todos
for each row execute function public.bump_sync_version();

create trigger user_preferences_bump_sync_version
before update on public.user_preferences
for each row execute function public.bump_sync_version();

revoke all on function public.bump_sync_version() from public, anon, authenticated;

-- Todo writes use compare-and-swap. p_base_version is the server version that
-- the device last observed. NULL means the device believes this is a new row.
-- A conflict returns the current server row without changing it.
create or replace function public.pomyo_sync_todo(
  p_operation text,
  p_todo_id uuid,
  p_base_version bigint,
  p_record jsonb default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_current public.todos%rowtype;
  v_exists boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_todo_id is null then
    raise exception 'Todo ID is required' using errcode = '22023';
  end if;

  if p_operation is null or p_operation not in ('upsert', 'delete') then
    raise exception 'Unsupported Todo operation' using errcode = '22023';
  end if;

  select t.* into v_current
  from public.todos as t
  where t.user_id = v_user_id and t.id = p_todo_id
  for update;
  v_exists := found;

  if p_operation = 'delete' then
    -- Deleting a row that is already absent is idempotent.
    if not v_exists then
      return jsonb_build_object('status', 'applied', 'record', null);
    end if;

    if p_base_version is null or p_base_version <> v_current.sync_version then
      return jsonb_build_object(
        'status', 'conflict',
        'record', to_jsonb(v_current),
        'sync_version', v_current.sync_version
      );
    end if;

    delete from public.todos
    where user_id = v_user_id and id = p_todo_id;

    return jsonb_build_object('status', 'applied', 'record', null);
  end if;

  if p_record is null or p_record ->> 'id' is distinct from p_todo_id::text then
    raise exception 'Todo payload ID does not match the requested ID' using errcode = '22023';
  end if;

  if v_exists then
    if p_base_version is null or p_base_version <> v_current.sync_version then
      return jsonb_build_object(
        'status', 'conflict',
        'record', to_jsonb(v_current),
        'sync_version', v_current.sync_version
      );
    end if;

    update public.todos
    set
      title = p_record ->> 'title',
      estimate = (p_record ->> 'estimate')::integer,
      created_at = (p_record ->> 'created_at')::timestamptz,
      completed_at = nullif(p_record ->> 'completed_at', '')::timestamptz,
      completion_method = nullif(p_record ->> 'completion_method', ''),
      completion_session_id = nullif(p_record ->> 'completion_session_id', '')::uuid,
      target_reached_by = nullif(p_record ->> 'target_reached_by', '')::uuid,
      show_target_notice = coalesce((p_record ->> 'show_target_notice')::boolean, false)
    where user_id = v_user_id and id = p_todo_id
    returning * into v_current;
  else
    if p_base_version is not null then
      return jsonb_build_object('status', 'conflict', 'record', null, 'sync_version', null);
    end if;

    insert into public.todos (
      user_id, id, title, estimate, created_at, completed_at,
      completion_method, completion_session_id, target_reached_by,
      show_target_notice
    ) values (
      v_user_id,
      p_todo_id,
      p_record ->> 'title',
      (p_record ->> 'estimate')::integer,
      (p_record ->> 'created_at')::timestamptz,
      nullif(p_record ->> 'completed_at', '')::timestamptz,
      nullif(p_record ->> 'completion_method', ''),
      nullif(p_record ->> 'completion_session_id', '')::uuid,
      nullif(p_record ->> 'target_reached_by', '')::uuid,
      coalesce((p_record ->> 'show_target_notice')::boolean, false)
    ) returning * into v_current;
  end if;

  return jsonb_build_object(
    'status', 'applied',
    'record', to_jsonb(v_current),
    'sync_version', v_current.sync_version
  );
end;
$$;

-- Preferences are a single account-owned row and use the same compare-and-swap
-- rule as Todos. A missing row is created only when the client has no base version.
create or replace function public.pomyo_sync_preferences(
  p_base_version bigint,
  p_record jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_current public.user_preferences%rowtype;
  v_exists boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_record is null then
    raise exception 'Preferences payload is required' using errcode = '22023';
  end if;

  select p.* into v_current
  from public.user_preferences as p
  where p.user_id = v_user_id
  for update;
  v_exists := found;

  if v_exists then
    if p_base_version is null or p_base_version <> v_current.sync_version then
      return jsonb_build_object(
        'status', 'conflict',
        'record', to_jsonb(v_current),
        'sync_version', v_current.sync_version
      );
    end if;

    update public.user_preferences
    set
      focus_duration_seconds = (p_record ->> 'focus_duration_seconds')::integer,
      short_break_duration_seconds = (p_record ->> 'short_break_duration_seconds')::integer,
      long_break_duration_seconds = (p_record ->> 'long_break_duration_seconds')::integer,
      flow_enabled = (p_record ->> 'flow_enabled')::boolean,
      sound_muted = (p_record ->> 'sound_muted')::boolean,
      sound_volume = (p_record ->> 'sound_volume')::numeric,
      sound_cue = p_record ->> 'sound_cue'
    where user_id = v_user_id
    returning * into v_current;
  else
    if p_base_version is not null then
      return jsonb_build_object('status', 'conflict', 'record', null, 'sync_version', null);
    end if;

    insert into public.user_preferences (
      user_id, focus_duration_seconds, short_break_duration_seconds,
      long_break_duration_seconds, flow_enabled, sound_muted,
      sound_volume, sound_cue
    ) values (
      v_user_id,
      (p_record ->> 'focus_duration_seconds')::integer,
      (p_record ->> 'short_break_duration_seconds')::integer,
      (p_record ->> 'long_break_duration_seconds')::integer,
      (p_record ->> 'flow_enabled')::boolean,
      (p_record ->> 'sound_muted')::boolean,
      (p_record ->> 'sound_volume')::numeric,
      p_record ->> 'sound_cue'
    ) returning * into v_current;
  end if;

  return jsonb_build_object(
    'status', 'applied',
    'record', to_jsonb(v_current),
    'sync_version', v_current.sync_version
  );
end;
$$;

revoke all on function public.pomyo_sync_todo(text, uuid, bigint, jsonb) from public, anon;
revoke all on function public.pomyo_sync_preferences(bigint, jsonb) from public, anon;
grant execute on function public.pomyo_sync_todo(text, uuid, bigint, jsonb) to authenticated;
grant execute on function public.pomyo_sync_preferences(bigint, jsonb) to authenticated;
