-- Cross-device sync for state that used to live only in
-- localStorage (procedure completion checks, urgent/star marks,
-- priority/hidden events, memo card color/archive overlay).
--
-- One row per user holding a JSON blob; the client merges and
-- upserts it (see src/services/UserStateService.ts). Run this in
-- the Supabase SQL editor. Until it is run, the app's sync
-- silently no-ops and everything keeps working per-device via
-- localStorage, exactly as before.

create table if not exists public.user_state (
  user_id uuid primary key references auth.users on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.user_state enable row level security;

drop policy if exists "Users can view own user state" on public.user_state;
create policy "Users can view own user state"
  on public.user_state for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own user state" on public.user_state;
create policy "Users can insert own user state"
  on public.user_state for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own user state" on public.user_state;
create policy "Users can update own user state"
  on public.user_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
