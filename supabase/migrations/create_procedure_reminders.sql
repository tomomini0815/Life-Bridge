-- Procedure （手続き） reminder push support.
--
-- Procedure tasks live in the app's static catalog with relative
-- deadline text （出生から14日以内…), and completion state is
-- localStorage-only, so the background sender cannot compute
-- anything by itself. Instead the app mirrors the already-computed
-- targets (incomplete tasks + concrete deadline dates) into
-- procedure_reminder_targets whenever anchors/settings/completion
-- change. Run this in the Supabase SQL editor, then redeploy the
-- send-reminders Edge Function. Until both are done, the app's
-- sync silently no-ops and procedure reminders work while the
-- app is open only.

-- 1. Computed procedure reminder targets (mirrored by the client)
create table if not exists public.procedure_reminder_targets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  event_id text not null,
  event_title text not null default '',
  task_id text not null,
  title text not null,
  deadline_date date not null,
  reminder_days int[] not null default '{1,3,7}',
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, event_id, task_id)
);

create index if not exists procedure_reminder_targets_user_id_idx
  on public.procedure_reminder_targets(user_id);

alter table public.procedure_reminder_targets enable row level security;

create policy "Users can view own procedure reminder targets"
  on public.procedure_reminder_targets for select
  using (auth.uid() = user_id);

create policy "Users can insert own procedure reminder targets"
  on public.procedure_reminder_targets for insert
  with check (auth.uid() = user_id);

create policy "Users can update own procedure reminder targets"
  on public.procedure_reminder_targets for update
  using (auth.uid() = user_id);

create policy "Users can delete own procedure reminder targets"
  on public.procedure_reminder_targets for delete
  using (auth.uid() = user_id);

-- 2. Send log (dedupe: one push per procedure reminder per
--    deadline date). Written only by the Edge Function using the
--    service role key, which bypasses RLS. Separate from
--    push_send_log because task ids are catalog strings, not uuids.
create table if not exists public.procedure_push_send_log (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null,
  event_id text not null,
  task_id text not null,
  deadline_date date not null,
  days_before int not null,
  sent_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, event_id, task_id, deadline_date, days_before)
);
alter table public.procedure_push_send_log enable row level security;
-- No policies: only the service role (Edge Function) touches this table.
