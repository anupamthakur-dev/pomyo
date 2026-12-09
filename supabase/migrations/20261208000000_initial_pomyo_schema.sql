-- Pomyo Phase 3: authenticated cloud data model.
-- Source of truth: Supabase Postgres. Guest data remains browser-tab scoped.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.todos (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  title text not null,
  estimate integer not null,
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),

  completed_at timestamptz,
  completion_method text,
  completion_session_id uuid,
  target_reached_by uuid,
  show_target_notice boolean not null default false,

  constraint todos_pkey primary key (user_id, id),
  constraint todos_title_length check (char_length(btrim(title)) between 1 and 160),
  constraint todos_estimate_range check (estimate between 1 and 99),
  constraint todos_completion_method check (
    completion_method is null or completion_method in ('manual', 'timer')
  ),
  constraint todos_completion_shape check (
    (completed_at is null and completion_method is null and completion_session_id is null)
    or
    (completed_at is not null and completion_method = 'manual' and completion_session_id is null)
    or
    (completed_at is not null and completion_method = 'timer' and completion_session_id is not null)
  )
);

create table public.sessions (
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  mode text not null,
  phase text not null,
  status text not null,
  duration_ms bigint not null,
  elapsed_ms bigint not null,
  started_at timestamptz,
  ended_at timestamptz not null,
  todo_id uuid,
  interruption_reason text,
  recovered boolean not null default false,

  constraint sessions_pkey primary key (user_id, session_id),
  constraint sessions_mode check (mode in ('focus', 'break')),
  constraint sessions_phase check (phase in ('focus', 'shortBreak', 'longBreak')),
  constraint sessions_mode_phase check (
    (mode = 'focus' and phase = 'focus')
    or (mode = 'break' and phase in ('shortBreak', 'longBreak'))
  ),
  constraint sessions_status check (status in ('completed', 'interrupted')),
  constraint sessions_duration_positive check (duration_ms > 0),
  constraint sessions_elapsed_range check (elapsed_ms between 0 and duration_ms),
  constraint sessions_interruption_reason check (
    interruption_reason is null
    or interruption_reason in ('manual-reset', 'recovery-reset')
  ),
  constraint sessions_interruption_shape check (
    (status = 'completed' and interruption_reason is null)
    or (status = 'interrupted' and interruption_reason is not null)
  ),
  constraint sessions_todo_owner_fk
    foreign key (user_id, todo_id)
    references public.todos (user_id, id)
    on delete set null (todo_id)
);

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  focus_duration_seconds integer not null default 1500,
  short_break_duration_seconds integer not null default 300,
  long_break_duration_seconds integer not null default 900,
  flow_enabled boolean not null default false,
  sound_muted boolean not null default false,
  sound_volume numeric(3, 2) not null default 0.50,
  sound_cue text not null default 'soft',
  updated_at timestamptz not null default now(),

  constraint user_preferences_focus_duration check (focus_duration_seconds between 1 and 86400),
  constraint user_preferences_short_break_duration check (short_break_duration_seconds between 1 and 86400),
  constraint user_preferences_long_break_duration check (long_break_duration_seconds between 1 and 86400),
  constraint user_preferences_sound_volume check (sound_volume between 0 and 1),
  constraint user_preferences_sound_cue check (sound_cue in ('bell', 'soft'))
);

create index todos_user_created_at_idx
  on public.todos (user_id, created_at desc);

create index sessions_user_ended_at_idx
  on public.sessions (user_id, ended_at desc);

create index sessions_user_todo_idx
  on public.sessions (user_id, todo_id)
  where todo_id is not null;

create index sessions_user_mode_status_idx
  on public.sessions (user_id, mode, status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger todos_set_updated_at
before update on public.todos
for each row execute function public.set_updated_at();

create trigger user_preferences_set_updated_at
before update on public.user_preferences
for each row execute function public.set_updated_at();

-- Create a profile row when Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', '')
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Backfill profiles for Auth users that existed before this migration.
insert into public.profiles (id, display_name)
select
  users.id,
  coalesce(
    nullif(users.raw_user_meta_data ->> 'display_name', ''),
    nullif(users.raw_user_meta_data ->> 'full_name', ''),
    nullif(users.raw_user_meta_data ->> 'name', '')
  )
from auth.users as users
on conflict (id) do nothing;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- RLS is enabled on every table that contains user-owned data.
alter table public.profiles enable row level security;
alter table public.todos enable row level security;
alter table public.sessions enable row level security;
alter table public.user_preferences enable row level security;

create policy profiles_select_own
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy profiles_update_own
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy todos_manage_own
on public.todos for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy sessions_select_own
on public.sessions for select to authenticated
using ((select auth.uid()) = user_id);

create policy sessions_insert_own
on public.sessions for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy user_preferences_select_own
on public.user_preferences for select to authenticated
using ((select auth.uid()) = user_id);

create policy user_preferences_insert_own
on public.user_preferences for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy user_preferences_update_own
on public.user_preferences for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- Keep API privileges narrower than table ownership. RLS remains the row boundary.
revoke all on public.profiles, public.todos, public.sessions, public.user_preferences
from anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.todos to authenticated;
grant select, insert on public.sessions to authenticated;
grant select, insert, update on public.user_preferences to authenticated;
