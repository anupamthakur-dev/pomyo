-- Run with: supabase test db
begin;

create extension if not exists pgtap with schema extensions;

select extensions.plan(8);

select extensions.ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'todos'
      and column_name = 'sync_version' and is_nullable = 'NO'
  ),
  'Todos carry a non-null server sync version'
);

select extensions.ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'user_preferences'
      and column_name = 'sync_version' and is_nullable = 'NO'
  ),
  'Preferences carry a non-null server sync version'
);

select extensions.ok(
  to_regprocedure('public.pomyo_sync_todo(text,uuid,bigint,jsonb)') is not null,
  'Todo compare-and-swap RPC exists'
);

select extensions.ok(
  to_regprocedure('public.pomyo_sync_preferences(bigint,jsonb)') is not null,
  'Preferences compare-and-swap RPC exists'
);

select extensions.ok(
  exists (select 1 from pg_trigger where tgname = 'todos_bump_sync_version' and not tgisinternal),
  'Todo updates increment the server sync version'
);

select extensions.ok(
  exists (select 1 from pg_trigger where tgname = 'user_preferences_bump_sync_version' and not tgisinternal),
  'Preference updates increment the server sync version'
);

select extensions.ok(
  has_function_privilege('authenticated', 'public.pomyo_sync_todo(text,uuid,bigint,jsonb)', 'EXECUTE'),
  'Authenticated users can call the Todo sync RPC'
);

select extensions.ok(
  not has_function_privilege('anon', 'public.pomyo_sync_todo(text,uuid,bigint,jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.pomyo_sync_preferences(bigint,jsonb)', 'EXECUTE'),
  'Anonymous users cannot call sync RPCs'
);

select * from extensions.finish();
rollback;
