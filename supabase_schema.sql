-- KainTrack Complete Supabase PostgreSQL Schema & Row-Level Security (RLS)
-- Paste and run this script in the Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Profiles table (stores user info, onboarding metrics, macro goals, and weight)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  sex text check (sex is null or sex in ('male', 'female')),
  age integer check (age is null or (age >= 13 and age <= 120)),
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 80 and height_cm <= 260)),
  current_weight_kg numeric(5, 1) check (current_weight_kg is null or (current_weight_kg >= 20 and current_weight_kg <= 350)),
  activity_level text check (activity_level is null or activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal text check (goal is null or goal in ('lose_weight', 'maintain', 'build_muscle')),
  daily_calorie_goal integer not null default 2000 check (daily_calorie_goal >= 800 and daily_calorie_goal <= 8000),
  protein_goal_g integer not null default 140 check (protein_goal_g >= 20 and protein_goal_g <= 500),
  carbs_goal_g integer not null default 220 check (carbs_goal_g >= 20 and carbs_goal_g <= 900),
  fat_goal_g integer not null default 65 check (fat_goal_g >= 15 and fat_goal_g <= 400),
  water_goal_ml integer not null default 2500 check (water_goal_ml >= 500 and water_goal_ml <= 10000),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Food logs table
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

-- 3. Water logs table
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

-- 4. Automatic updated_at trigger helper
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

-- 5. Auto-create a profiles row whenever a new user is inserted into auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta_full_name text;
  meta_avatar text;
begin
  meta_full_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, ''), '@', 1),
    ''
  );
  meta_avatar := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );

  insert into public.profiles (user_id, full_name, avatar_url, onboarding_completed)
  values (new.id, meta_full_name, meta_avatar, false)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Enable Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.food_logs enable row level security;
alter table public.water_logs enable row level security;

-- 7. RLS Policies for profiles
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

-- 8. RLS Policies for food_logs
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

-- 9. RLS Policies for water_logs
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
