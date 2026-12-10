-- Web Push support: device subscriptions, server-side reminder
-- settings, and a send log for deduplication.
-- Run this in the Supabase SQL editor (or via supabase db push).

-- 1. Push subscriptions (one row per device/browser endpoint)
create table if not exists public.push_subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

create policy "Users can insert own push subscriptions"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own push subscriptions"
  on public.push_subscriptions for update
  using (auth.uid() = user_id);

create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);

-- 2. Server-side reminder settings (the push sender cannot read
--    the browser's localStorage, so the app mirrors them here)
create table if not exists public.user_reminder_settings (
  user_id uuid references auth.users on delete cascade primary key,
  enabled boolean not null default true,
  notification_time text not null default '09:00',
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.user_reminder_settings enable row level security;

create policy "Users can view own reminder settings"
  on public.user_reminder_settings for select
  using (auth.uid() = user_id);

create policy "Users can insert own reminder settings"
  on public.user_reminder_settings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own reminder settings"
  on public.user_reminder_settings for update
  using (auth.uid() = user_id);

-- 3. Send log (dedupe: one push per subscription reminder per
--    payment date). Written only by the Edge Function using the
--    service role key, which bypasses RLS.
create table if not exists public.push_send_log (
  id uuid default gen_random_uuid() primary key,
  subscription_id uuid not null,
  payment_date date not null,
  days_before int not null,
  sent_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (subscription_id, payment_date, days_before)
);

alter table public.push_send_log enable row level security;
-- No policies: only the service role (Edge Function) touches this table.

-- 4. (Optional) Schedule the sender every 15 minutes.
--    Requires the pg_cron and pg_net extensions
--    (Database > Extensions in the dashboard).
--    Replace <PROJECT_REF> and <CRON_SECRET> before running.
--
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'send-reminders-every-15min',
--   '*/15 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders',
--     headers := '{"Content-Type": "application/json", "x-cron-secret": "<CRON_SECRET>"}'::jsonb,
--     body := '{}'::jsonb
--   );
--   $$
-- );
