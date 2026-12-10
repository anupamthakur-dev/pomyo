-- Pomyo Phase 4D.2: make compare-and-swap RPC retries idempotent.
-- A client can lose the HTTP response after Postgres commits. Retrying the same
-- payload must not turn that successful write into a false stale-version conflict.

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
  v_inserted boolean;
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
    -- A retry after a committed delete is already successful.
    if not v_exists then
      return jsonb_build_object('status', 'applied', 'record', null, 'sync_version', null);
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

    return jsonb_build_object('status', 'applied', 'record', null, 'sync_version', null);
  end if;

  if p_record is null or p_record ->> 'id' is distinct from p_todo_id::text then
    raise exception 'Todo payload ID does not match the requested ID' using errcode = '22023';
  end if;

  if v_exists then
    if p_base_version is null or p_base_version <> v_current.sync_version then
      -- If the previous request committed but its response was lost, the row
      -- already equals this mutation. Return success without incrementing again.
      if v_current.title is not distinct from (p_record ->> 'title')
        and v_current.estimate is not distinct from (p_record ->> 'estimate')::integer
        and v_current.created_at is not distinct from (p_record ->> 'created_at')::timestamptz
        and v_current.completed_at is not distinct from nullif(p_record ->> 'completed_at', '')::timestamptz
        and v_current.completion_method is not distinct from nullif(p_record ->> 'completion_method', '')
        and v_current.completion_session_id is not distinct from nullif(p_record ->> 'completion_session_id', '')::uuid
        and v_current.target_reached_by is not distinct from nullif(p_record ->> 'target_reached_by', '')::uuid
        and v_current.show_target_notice is not distinct from coalesce((p_record ->> 'show_target_notice')::boolean, false)
      then
        return jsonb_build_object(
          'status', 'applied',
          'record', to_jsonb(v_current),
          'sync_version', v_current.sync_version
        );
      end if;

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
    )
    on conflict (user_id, id) do nothing
    returning * into v_current;

    v_inserted := found;
    if not v_inserted then
      select t.* into v_current
      from public.todos as t
      where t.user_id = v_user_id and t.id = p_todo_id
      for update;

      if v_current.title is not distinct from (p_record ->> 'title')
        and v_current.estimate is not distinct from (p_record ->> 'estimate')::integer
        and v_current.created_at is not distinct from (p_record ->> 'created_at')::timestamptz
        and v_current.completed_at is not distinct from nullif(p_record ->> 'completed_at', '')::timestamptz
        and v_current.completion_method is not distinct from nullif(p_record ->> 'completion_method', '')
        and v_current.completion_session_id is not distinct from nullif(p_record ->> 'completion_session_id', '')::uuid
        and v_current.target_reached_by is not distinct from nullif(p_record ->> 'target_reached_by', '')::uuid
        and v_current.show_target_notice is not distinct from coalesce((p_record ->> 'show_target_notice')::boolean, false)
      then
        return jsonb_build_object(
          'status', 'applied',
          'record', to_jsonb(v_current),
          'sync_version', v_current.sync_version
        );
      end if;

      return jsonb_build_object(
        'status', 'conflict',
        'record', to_jsonb(v_current),
        'sync_version', v_current.sync_version
      );
    end if;
  end if;

  return jsonb_build_object(
    'status', 'applied',
    'record', to_jsonb(v_current),
    'sync_version', v_current.sync_version
  );
end;
$$;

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
  v_inserted boolean;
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
      if v_current.focus_duration_seconds is not distinct from (p_record ->> 'focus_duration_seconds')::integer
        and v_current.short_break_duration_seconds is not distinct from (p_record ->> 'short_break_duration_seconds')::integer
        and v_current.long_break_duration_seconds is not distinct from (p_record ->> 'long_break_duration_seconds')::integer
        and v_current.flow_enabled is not distinct from (p_record ->> 'flow_enabled')::boolean
        and v_current.sound_muted is not distinct from (p_record ->> 'sound_muted')::boolean
        and v_current.sound_volume is not distinct from (p_record ->> 'sound_volume')::numeric
        and v_current.sound_cue is not distinct from (p_record ->> 'sound_cue')
      then
        return jsonb_build_object(
          'status', 'applied',
          'record', to_jsonb(v_current),
          'sync_version', v_current.sync_version
        );
      end if;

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
    )
    on conflict (user_id) do nothing
    returning * into v_current;

    v_inserted := found;
    if not v_inserted then
      select p.* into v_current
      from public.user_preferences as p
      where p.user_id = v_user_id
      for update;

      if v_current.focus_duration_seconds is not distinct from (p_record ->> 'focus_duration_seconds')::integer
        and v_current.short_break_duration_seconds is not distinct from (p_record ->> 'short_break_duration_seconds')::integer
        and v_current.long_break_duration_seconds is not distinct from (p_record ->> 'long_break_duration_seconds')::integer
        and v_current.flow_enabled is not distinct from (p_record ->> 'flow_enabled')::boolean
        and v_current.sound_muted is not distinct from (p_record ->> 'sound_muted')::boolean
        and v_current.sound_volume is not distinct from (p_record ->> 'sound_volume')::numeric
        and v_current.sound_cue is not distinct from (p_record ->> 'sound_cue')
      then
        return jsonb_build_object(
          'status', 'applied',
          'record', to_jsonb(v_current),
          'sync_version', v_current.sync_version
        );
      end if;

      return jsonb_build_object(
        'status', 'conflict',
        'record', to_jsonb(v_current),
        'sync_version', v_current.sync_version
      );
    end if;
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
