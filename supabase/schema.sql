-- KainTrack Supabase PostgreSQL Schema & Row-Level Security (RLS) Policies
-- Run this entire script in the Supabase SQL Editor (Database -> SQL Editor).

-- 1. Enable UUID extension if not already enabled
create extension if not exists "pgcrypto";

-- 2. Profiles table (nutrition targets + latest weight)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_calorie_goal integer not null default 2000 check (daily_calorie_goal >= 800 and daily_calorie_goal <= 8000),
  protein_goal_g integer not null default 140 check (protein_goal_g >= 20 and protein_goal_g <= 500),
  carbs_goal_g integer not null default 220 check (carbs_goal_g >= 20 and carbs_goal_g <= 900),
  fat_goal_g integer not null default 65 check (fat_goal_g >= 15 and fat_goal_g <= 400),
  water_goal_ml integer not null default 2500 check (water_goal_ml >= 500 and water_goal_ml <= 10000),
  current_weight_kg numeric(5, 1) check (current_weight_kg is null or (current_weight_kg >= 20 and current_weight_kg <= 350)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Food logs table
create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snacks')),
  food_name text not null check (char_length(trim(food_name)) > 0),
  portion_description text not null default '1 serving',
  calories integer not null check (calories >= 0),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0),
  fat_g numeric(6, 1) not null default 0 check (fat_g >= 0),
  source_type text not null default 'manual' check (source_type in ('manual', 'ai_scan', 'ai_text')),
  created_at timestamptz not null default now()
);

create index if not exists idx_food_logs_user_date
  on public.food_logs (user_id, logged_date);

-- 4. Water logs table (one row per user per date)
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null,
  amount_ml integer not null default 0 check (amount_ml >= 0),
  updated_at timestamptz not null default now(),
  constraint water_logs_user_date_unique unique (user_id, logged_date)
);

create index if not exists idx_water_logs_user_date
  on public.water_logs (user_id, logged_date);

-- 5. Automatic updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_water_logs_updated_at on public.water_logs;
create trigger trg_water_logs_updated_at
  before update on public.water_logs
  for each row execute function public.set_updated_at();

-- 6. Automatically provision a profile row on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. Enable Row-Level Security (RLS) on all tables
alter table public.profiles enable row level security;
alter table public.food_logs enable row level security;
alter table public.water_logs enable row level security;

-- 8. RLS Policies: profiles
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 9. RLS Policies: food_logs
drop policy if exists "Users can view own food logs" on public.food_logs;
create policy "Users can view own food logs"
  on public.food_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own food logs" on public.food_logs;
create policy "Users can insert own food logs"
  on public.food_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own food logs" on public.food_logs;
create policy "Users can update own food logs"
  on public.food_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own food logs" on public.food_logs;
create policy "Users can delete own food logs"
  on public.food_logs for delete
  using (auth.uid() = user_id);

-- 10. RLS Policies: water_logs
drop policy if exists "Users can view own water logs" on public.water_logs;
create policy "Users can view own water logs"
  on public.water_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own water logs" on public.water_logs;
create policy "Users can insert own water logs"
  on public.water_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own water logs" on public.water_logs;
create policy "Users can update own water logs"
  on public.water_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own water logs" on public.water_logs;
create policy "Users can delete own water logs"
  on public.water_logs for delete
  using (auth.uid() = user_id);
