-- Run with: supabase test db
begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(17);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'authenticated',
  'authenticated',
  'phase4d2-idempotency@example.test',
  '',
  now(),
  '{}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
)
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

-- Todo initial insert and lost-response replay.
select extensions.ok(
  (public.pomyo_sync_todo(
    'upsert',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    null,
    '{
      "id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "title":"First version",
      "estimate":3,
      "created_at":"2026-12-10T10:00:00Z",
      "completed_at":null,
      "completion_method":null,
      "completion_session_id":null,
      "target_reached_by":null,
      "show_target_notice":false
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Todo create is applied'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'upsert',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    null,
    '{
      "id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "title":"First version",
      "estimate":3,
      "created_at":"2026-12-10T10:00:00Z",
      "completed_at":null,
      "completion_method":null,
      "completion_session_id":null,
      "target_reached_by":null,
      "show_target_notice":false
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Replaying the same Todo create returns applied'
);

select extensions.is(
  (select sync_version from public.todos where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')::integer,
  1,
  'Replayed Todo create does not increment the version'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'upsert',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    null,
    '{
      "id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "title":"Different stale value",
      "estimate":3,
      "created_at":"2026-12-10T10:00:00Z",
      "completed_at":null,
      "completion_method":null,
      "completion_session_id":null,
      "target_reached_by":null,
      "show_target_notice":false
    }'::jsonb
  ) ->> 'status') = 'conflict',
  'A different stale Todo create remains a conflict'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'upsert',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    1,
    '{
      "id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "title":"Second version",
      "estimate":4,
      "created_at":"2026-12-10T10:00:00Z",
      "completed_at":null,
      "completion_method":null,
      "completion_session_id":null,
      "target_reached_by":null,
      "show_target_notice":false
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Todo compare-and-swap update is applied'
);

select extensions.is(
  (select sync_version from public.todos where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')::integer,
  2,
  'Todo update increments the version once'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'upsert',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    1,
    '{
      "id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "title":"Second version",
      "estimate":4,
      "created_at":"2026-12-10T10:00:00Z",
      "completed_at":null,
      "completion_method":null,
      "completion_session_id":null,
      "target_reached_by":null,
      "show_target_notice":false
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Replaying the same Todo update returns applied'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'upsert',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    1,
    '{
      "id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      "title":"Third stale value",
      "estimate":4,
      "created_at":"2026-12-10T10:00:00Z",
      "completed_at":null,
      "completion_method":null,
      "completion_session_id":null,
      "target_reached_by":null,
      "show_target_notice":false
    }'::jsonb
  ) ->> 'status') = 'conflict',
  'A different stale Todo update remains a conflict'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'delete',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    2,
    null
  ) ->> 'status') = 'applied',
  'Todo delete is applied'
);

select extensions.ok(
  (public.pomyo_sync_todo(
    'delete',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    2,
    null
  ) ->> 'status') = 'applied',
  'Replaying a committed Todo delete returns applied'
);

-- Preferences initial insert and lost-response replay.
select extensions.ok(
  (public.pomyo_sync_preferences(
    null,
    '{
      "focus_duration_seconds":1500,
      "short_break_duration_seconds":300,
      "long_break_duration_seconds":900,
      "flow_enabled":false,
      "sound_muted":false,
      "sound_volume":0.5,
      "sound_cue":"soft"
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Preferences create is applied'
);

select extensions.ok(
  (public.pomyo_sync_preferences(
    null,
    '{
      "focus_duration_seconds":1500,
      "short_break_duration_seconds":300,
      "long_break_duration_seconds":900,
      "flow_enabled":false,
      "sound_muted":false,
      "sound_volume":0.5,
      "sound_cue":"soft"
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Replaying the same preferences create returns applied'
);

select extensions.is(
  (select sync_version from public.user_preferences where user_id = auth.uid())::integer,
  1,
  'Replayed preferences create does not increment the version'
);

select extensions.ok(
  (public.pomyo_sync_preferences(
    1,
    '{
      "focus_duration_seconds":1800,
      "short_break_duration_seconds":300,
      "long_break_duration_seconds":900,
      "flow_enabled":true,
      "sound_muted":true,
      "sound_volume":0.7,
      "sound_cue":"bell"
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Preferences compare-and-swap update is applied'
);

select extensions.is(
  (select sync_version from public.user_preferences where user_id = auth.uid())::integer,
  2,
  'Preferences update increments the version once'
);

select extensions.ok(
  (public.pomyo_sync_preferences(
    1,
    '{
      "focus_duration_seconds":1800,
      "short_break_duration_seconds":300,
      "long_break_duration_seconds":900,
      "flow_enabled":true,
      "sound_muted":true,
      "sound_volume":0.7,
      "sound_cue":"bell"
    }'::jsonb
  ) ->> 'status') = 'applied',
  'Replaying the same preferences update returns applied'
);

select extensions.ok(
  (public.pomyo_sync_preferences(
    1,
    '{
      "focus_duration_seconds":2400,
      "short_break_duration_seconds":300,
      "long_break_duration_seconds":900,
      "flow_enabled":true,
      "sound_muted":true,
      "sound_volume":0.7,
      "sound_cue":"bell"
    }'::jsonb
  ) ->> 'status') = 'conflict',
  'A different stale preferences update remains a conflict'
);

select * from extensions.finish();
rollback;
