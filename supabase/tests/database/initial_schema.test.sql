-- Run with: supabase test db
begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(20);

select extensions.has_table('public', 'profiles', 'profiles table exists');
select extensions.has_table('public', 'todos', 'todos table exists');
select extensions.has_table('public', 'sessions', 'sessions table exists');
select extensions.has_table('public', 'user_preferences', 'user_preferences table exists');

select extensions.ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS is enabled on profiles'
);
select extensions.ok(
  (select relrowsecurity from pg_class where oid = 'public.todos'::regclass),
  'RLS is enabled on todos'
);
select extensions.ok(
  (select relrowsecurity from pg_class where oid = 'public.sessions'::regclass),
  'RLS is enabled on sessions'
);
select extensions.ok(
  (select relrowsecurity from pg_class where oid = 'public.user_preferences'::regclass),
  'RLS is enabled on user_preferences'
);

select extensions.ok(
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_select_own'),
  'profiles has an owner-scoped select policy'
);
select extensions.ok(
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'todos' and policyname = 'todos_manage_own'),
  'todos has an owner-scoped management policy'
);
select extensions.ok(
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'sessions' and policyname = 'sessions_select_own'),
  'sessions has an owner-scoped select policy'
);
select extensions.ok(
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_preferences' and policyname = 'user_preferences_select_own'),
  'user_preferences has an owner-scoped select policy'
);

select extensions.ok(
  exists (select 1 from pg_constraint where conrelid = 'public.todos'::regclass and conname = 'todos_estimate_range'),
  'Todo estimate is constrained to the app range'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid = 'public.todos'::regclass and conname = 'todos_completion_shape'),
  'Todo completion fields must form a valid completion variant'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid = 'public.sessions'::regclass and conname = 'sessions_mode_phase'),
  'session mode and phase must be compatible'
);
select extensions.ok(
  exists (select 1 from pg_constraint where conrelid = 'public.sessions'::regclass and conname = 'sessions_elapsed_range'),
  'session elapsed time cannot exceed duration'
);

select extensions.ok(
  to_regclass('public.todos_user_created_at_idx') is not null,
  'Todos have a user/date index'
);
select extensions.ok(
  to_regclass('public.sessions_user_ended_at_idx') is not null,
  'Sessions have a user/end-time index'
);
select extensions.ok(
  exists (select 1 from pg_trigger where tgname = 'on_auth_user_created' and not tgisinternal),
  'new Auth users receive a profile row'
);
select extensions.ok(
  exists (select 1 from pg_trigger where tgname = 'todos_set_updated_at' and not tgisinternal),
  'Todo updates maintain updated_at'
);

select * from extensions.finish();
rollback;
