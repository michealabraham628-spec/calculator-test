-- Run this SQL in your Supabase SQL Editor when connecting Numera to Supabase.

create table if not exists public.numera_subscriptions (
  email text primary key,
  plan_id text not null check (plan_id in ('pro', 'business')),
  status text not null check (status in ('active', 'non-renewing', 'attention', 'cancelled')),
  subscription_code text,
  customer_code text,
  last_reference text,
  next_payment_date timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_numera_subscriptions_code
  on public.numera_subscriptions (subscription_code)
  where subscription_code is not null;

create table if not exists public.numera_calculations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  expression text not null,
  result text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_numera_calculations_email_created
  on public.numera_calculations (email, created_at desc);

alter table public.numera_subscriptions enable row level security;
alter table public.numera_calculations enable row level security;
