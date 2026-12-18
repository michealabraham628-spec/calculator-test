-- Run this SQL in your existing Supabase SQL Editor to update Numera's tables, triggers, backfills, and Row Level Security policies.
-- Safe to run multiple times (idempotent) and preserves all existing auth users, subscriptions, payments, and calculations.

-- Shared updated_at trigger helper
create or replace function public.numera_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. User Profiles
create table if not exists public.numera_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  preferred_currency text not null default 'USD' check (preferred_currency in ('NGN', 'USD')),
  detected_country text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_numera_profiles_email
  on public.numera_profiles (lower(email));

drop trigger if exists trg_numera_profiles_updated_at on public.numera_profiles;
create trigger trg_numera_profiles_updated_at
  before update on public.numera_profiles
  for each row execute function public.numera_set_updated_at();

-- 2. Subscriptions (reuses existing public.numera_subscriptions table & rows)
create table if not exists public.numera_subscriptions (
  email text primary key,
  user_id uuid references auth.users(id) on delete set null,
  plan_id text not null default 'free' check (plan_id in ('free', 'pro', 'business')),
  status text not null default 'active' check (status in ('active', 'non-renewing', 'attention', 'cancelled', 'expired')),
  currency text not null default 'USD' check (currency in ('NGN', 'USD')),
  billing_interval text not null default 'monthly' check (billing_interval = 'monthly'),
  payment_provider text check (payment_provider is null or payment_provider in ('paystack')),
  subscription_code text,
  customer_code text,
  plan_code text,
  last_reference text,
  last_payment_date timestamptz,
  current_period_start timestamptz default now(),
  current_period_end timestamptz,
  next_payment_date timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.numera_subscriptions
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists currency text not null default 'USD',
  add column if not exists billing_interval text not null default 'monthly',
  add column if not exists payment_provider text,
  add column if not exists plan_code text,
  add column if not exists last_payment_date timestamptz,
  add column if not exists current_period_start timestamptz,
  add column if not exists current_period_end timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

alter table public.numera_subscriptions
  alter column plan_id set default 'free',
  alter column status set default 'active',
  alter column billing_interval set default 'monthly';

alter table public.numera_subscriptions
  drop constraint if exists numera_subscriptions_plan_id_check;
alter table public.numera_subscriptions
  add constraint numera_subscriptions_plan_id_check
  check (plan_id in ('free', 'pro', 'business'));

alter table public.numera_subscriptions
  drop constraint if exists numera_subscriptions_status_check;
alter table public.numera_subscriptions
  add constraint numera_subscriptions_status_check
  check (status in ('active', 'non-renewing', 'attention', 'cancelled', 'expired'));

alter table public.numera_subscriptions
  drop constraint if exists numera_subscriptions_currency_check;
alter table public.numera_subscriptions
  add constraint numera_subscriptions_currency_check
  check (currency in ('NGN', 'USD'));

alter table public.numera_subscriptions
  drop constraint if exists numera_subscriptions_billing_interval_check;
alter table public.numera_subscriptions
  add constraint numera_subscriptions_billing_interval_check
  check (billing_interval = 'monthly');

alter table public.numera_subscriptions
  drop constraint if exists numera_subscriptions_payment_provider_check;
alter table public.numera_subscriptions
  add constraint numera_subscriptions_payment_provider_check
  check (payment_provider is null or payment_provider in ('paystack'));

-- Link existing subscription rows to auth.users(id) by email where user_id is still null
update public.numera_subscriptions as s
set user_id = u.id
from auth.users as u
where s.user_id is null
  and u.email is not null
  and lower(s.email) = lower(u.email)
  and not exists (
    select 1
    from public.numera_subscriptions as existing_sub
    where existing_sub.user_id = u.id
      and existing_sub.email <> s.email
  );

-- Normalize existing paid rows to reflect monthly Paystack provider & timestamps
update public.numera_subscriptions
set
  billing_interval = 'monthly',
  payment_provider = coalesce(payment_provider, case when plan_id in ('pro', 'business') then 'paystack' else null end),
  last_payment_date = coalesce(last_payment_date, case when plan_id in ('pro', 'business') then current_period_start else null end),
  current_period_start = coalesce(current_period_start, created_at, updated_at, now()),
  created_at = coalesce(created_at, updated_at, now())
where billing_interval is distinct from 'monthly'
   or (plan_id in ('pro', 'business') and (payment_provider is null or last_payment_date is null))
   or current_period_start is null;

drop index if exists public.idx_numera_subscriptions_user_id;
create unique index if not exists idx_numera_subscriptions_user_id_unique
  on public.numera_subscriptions (user_id)
  where user_id is not null;

create index if not exists idx_numera_subscriptions_code
  on public.numera_subscriptions (subscription_code)
  where subscription_code is not null;

create index if not exists idx_numera_subscriptions_status_expiry
  on public.numera_subscriptions (status, current_period_end)
  where plan_id in ('pro', 'business');

drop trigger if exists trg_numera_subscriptions_updated_at on public.numera_subscriptions;
create trigger trg_numera_subscriptions_updated_at
  before update on public.numera_subscriptions
  for each row execute function public.numera_set_updated_at();

-- Backfill default Free subscriptions for any existing auth.users lacking a subscription row
insert into public.numera_subscriptions (
  email,
  user_id,
  plan_id,
  status,
  currency,
  billing_interval,
  payment_provider,
  current_period_start,
  current_period_end,
  next_payment_date,
  created_at,
  updated_at
)
select
  lower(u.email),
  u.id,
  'free',
  'active',
  coalesce(p.preferred_currency, 'USD'),
  'monthly',
  null,
  coalesce(u.created_at, now()),
  null,
  null,
  coalesce(u.created_at, now()),
  now()
from auth.users as u
left join public.numera_profiles as p on p.id = u.id
where u.email is not null
  and not exists (
    select 1
    from public.numera_subscriptions as s
    where s.user_id = u.id or lower(s.email) = lower(u.email)
  )
on conflict (email) do update
  set user_id = coalesce(public.numera_subscriptions.user_id, excluded.user_id);

-- Automatically provision default profile & Free subscription when a new auth user is created
create or replace function public.handle_new_numera_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_email text;
begin
  if new.email is null or length(trim(new.email)) = 0 then
    return new;
  end if;

  normalized_email := lower(trim(new.email));

  insert into public.numera_profiles (
    id,
    email,
    full_name,
    preferred_currency,
    created_at,
    updated_at
  )
  values (
    new.id,
    normalized_email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    'USD',
    coalesce(new.created_at, now()),
    now()
  )
  on conflict (id) do update
    set email = excluded.email;

  insert into public.numera_subscriptions (
    email,
    user_id,
    plan_id,
    status,
    currency,
    billing_interval,
    payment_provider,
    current_period_start,
    current_period_end,
    next_payment_date,
    created_at,
    updated_at
  )
  values (
    normalized_email,
    new.id,
    'free',
    'active',
    'USD',
    'monthly',
    null,
    coalesce(new.created_at, now()),
    null,
    null,
    coalesce(new.created_at, now()),
    now()
  )
  on conflict (email) do update
    set user_id = coalesce(public.numera_subscriptions.user_id, excluded.user_id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_numera on auth.users;
create trigger on_auth_user_created_numera
  after insert on auth.users
  for each row execute function public.handle_new_numera_user();

-- 3. Payment Transactions (idempotency + full payment history)
create table if not exists public.numera_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  plan_id text not null check (plan_id in ('pro', 'business')),
  currency text not null check (currency in ('NGN', 'USD')),
  expected_amount_minor integer not null check (expected_amount_minor > 0),
  paid_amount_minor integer,
  status text not null check (status in ('pending', 'success', 'failed', 'abandoned', 'mismatch')),
  paystack_transaction_id text,
  paystack_plan_code text,
  channel text,
  failure_reason text,
  paid_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_numera_transactions_email_created
  on public.numera_transactions (lower(email), created_at desc);

create index if not exists idx_numera_transactions_user_created
  on public.numera_transactions (user_id, created_at desc)
  where user_id is not null;

-- 4. Webhook Event Deduplication & Audit
create table if not exists public.numera_webhook_events (
  event_key text primary key,
  event_type text not null,
  reference text,
  email text,
  payload_hash text not null,
  status text not null check (status in ('processed', 'ignored', 'failed')),
  processed_at timestamptz not null default now()
);

create index if not exists idx_numera_webhook_events_processed
  on public.numera_webhook_events (processed_at desc);

-- 5. Monthly Calculation Usage (server-enforced quotas)
create table if not exists public.numera_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_key text not null,
  calculations_used integer not null default 0 check (calculations_used >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, period_key)
);

create index if not exists idx_numera_usage_user_period
  on public.numera_usage (user_id, period_key);

-- 6. Cloud Calculation History (retained across downgrades/expiry; server enforces Free 10-item cap)
create table if not exists public.numera_calculations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  expression text not null,
  result text not null,
  created_at timestamptz not null default now()
);

alter table public.numera_calculations
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

update public.numera_calculations as c
set user_id = u.id
from auth.users as u
where c.user_id is null
  and u.email is not null
  and lower(c.email) = lower(u.email);

create index if not exists idx_numera_calculations_email_created
  on public.numera_calculations (email, created_at desc);

create index if not exists idx_numera_calculations_user_created
  on public.numera_calculations (user_id, created_at desc)
  where user_id is not null;

-- Enforce the 10-record saved calculation limit at the database level for Free/expired users
-- without deleting any pre-existing records above 10.
create or replace function public.enforce_free_calculation_history_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  has_active_paid boolean := false;
  existing_count integer := 0;
begin
  select exists (
    select 1
    from public.numera_subscriptions as s
    where (
      (new.user_id is not null and s.user_id = new.user_id)
      or lower(s.email) = lower(new.email)
    )
    and s.plan_id in ('pro', 'business')
    and (
      (
        s.status = 'active'
        and (
          s.current_period_end is null
          or now() <= s.current_period_end + interval '24 hours'
        )
      )
      or (
        s.status = 'non-renewing'
        and coalesce(s.current_period_end, s.next_payment_date) is not null
        and now() <= coalesce(s.current_period_end, s.next_payment_date)
      )
    )
  )
  into has_active_paid;

  if not has_active_paid then
    select count(*)
    into existing_count
    from public.numera_calculations as c
    where (
      (new.user_id is not null and c.user_id = new.user_id)
      or lower(c.email) = lower(new.email)
    );

    if existing_count >= 10 then
      raise exception 'FREE_HISTORY_LIMIT_REACHED: Free users can save up to 10 calculation history records.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_numera_calculations_free_limit on public.numera_calculations;
create trigger trg_numera_calculations_free_limit
  before insert on public.numera_calculations
  for each row execute function public.enforce_free_calculation_history_limit();

-- 7. Business Smart Workspace Persistence
create table if not exists public.numera_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  business_name text not null default 'My Business Workspace',
  workspace_json jsonb not null,
  updated_at timestamptz not null default now()
);

-- 8. Row Level Security & Privilege Hardening
-- Trusted backend routes use SUPABASE_SERVICE_ROLE_KEY (service_role) to verify Paystack payments,
-- handle webhooks, and update subscription records. Browser/client roles can only read their own rows.
alter table public.numera_profiles enable row level security;
alter table public.numera_subscriptions enable row level security;
alter table public.numera_transactions enable row level security;
alter table public.numera_webhook_events enable row level security;
alter table public.numera_usage enable row level security;
alter table public.numera_calculations enable row level security;
alter table public.numera_workspaces enable row level security;

revoke insert, update, delete on public.numera_subscriptions from anon, authenticated;
revoke insert, update, delete on public.numera_transactions from anon, authenticated;
revoke insert, update, delete on public.numera_usage from anon, authenticated;
revoke insert, update, delete on public.numera_calculations from anon, authenticated;
revoke insert, update, delete on public.numera_workspaces from anon, authenticated;
revoke all on public.numera_webhook_events from anon, authenticated;

drop policy if exists "Users can view own profile" on public.numera_profiles;
create policy "Users can view own profile"
  on public.numera_profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.numera_profiles;
create policy "Users can update own profile"
  on public.numera_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can view own subscription" on public.numera_subscriptions;
create policy "Users can view own subscription"
  on public.numera_subscriptions for select
  using (
    auth.uid() = user_id
    or (
      user_id is null
      and lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
    )
  );

drop policy if exists "Users can view own transactions" on public.numera_transactions;
create policy "Users can view own transactions"
  on public.numera_transactions for select
  using (
    auth.uid() = user_id
    or (
      user_id is null
      and lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
    )
  );

drop policy if exists "Users can view own usage" on public.numera_usage;
create policy "Users can view own usage"
  on public.numera_usage for select
  using (auth.uid() = user_id);

drop policy if exists "Users can view own calculations" on public.numera_calculations;
create policy "Users can view own calculations"
  on public.numera_calculations for select
  using (
    auth.uid() = user_id
    or (
      user_id is null
      and lower(coalesce(auth.jwt() ->> 'email', '')) = lower(email)
    )
  );

drop policy if exists "Users can view own workspace" on public.numera_workspaces;
create policy "Users can view own workspace"
  on public.numera_workspaces for select
  using (auth.uid() = user_id);
