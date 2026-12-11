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

-- Ensure columns exist if profiles was created from an earlier v1 schema
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists sex text check (sex is null or sex in ('male', 'female'));
alter table public.profiles add column if not exists age integer check (age is null or (age >= 13 and age <= 120));
alter table public.profiles add column if not exists height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 80 and height_cm <= 260));
alter table public.profiles add column if not exists current_weight_kg numeric(5, 1) check (current_weight_kg is null or (current_weight_kg >= 20 and current_weight_kg <= 350));
alter table public.profiles add column if not exists activity_level text check (activity_level is null or activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active'));
alter table public.profiles add column if not exists goal text check (goal is null or goal in ('lose_weight', 'maintain', 'build_muscle'));
alter table public.profiles add column if not exists water_goal_ml integer not null default 2500 check (water_goal_ml >= 500 and water_goal_ml <= 10000);
alter table public.profiles add column if not exists onboarding_completed boolean not null default false;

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

-- 4. Custom recipes table
create table if not exists public.custom_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  description text not null default '',
  image_url text,
  servings integer not null default 1 check (servings >= 1 and servings <= 50),
  prep_minutes integer not null default 20 check (prep_minutes >= 1 and prep_minutes <= 600),
  meal_type text not null default 'lunch' check (meal_type in ('breakfast', 'lunch', 'dinner', 'snacks')),
  ingredients jsonb not null default '[]'::jsonb,
  instructions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_custom_recipes_user_created
  on public.custom_recipes (user_id, created_at desc);

-- 5. Daily activity logs table (Move, Exercise, Steps)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null,
  move_kcal integer not null default 0 check (move_kcal >= 0),
  move_goal_kcal integer not null default 500 check (move_goal_kcal >= 100),
  exercise_min integer not null default 0 check (exercise_min >= 0),
  exercise_goal_min integer not null default 30 check (exercise_goal_min >= 5),
  steps integer not null default 0 check (steps >= 0),
  steps_goal integer not null default 8000 check (steps_goal >= 1000),
  updated_at timestamptz not null default now(),
  constraint activity_logs_user_date_unique unique (user_id, logged_date)
);

create index if not exists idx_activity_logs_user_date
  on public.activity_logs (user_id, logged_date);

-- 6. Daily weight logs table
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null,
  weight_kg numeric(5, 1) not null check (weight_kg >= 20 and weight_kg <= 350),
  updated_at timestamptz not null default now(),
  constraint weight_logs_user_date_unique unique (user_id, logged_date)
);

create index if not exists idx_weight_logs_user_date
  on public.weight_logs (user_id, logged_date desc);

-- 7. Saved / favorite catalog foods table
create table if not exists public.favorite_foods (
  user_id uuid not null references auth.users(id) on delete cascade,
  food_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, food_key)
);

-- 8. Kain Kitchen shared Filipino recipes catalog
create table if not exists public.kain_recipes (
  slug text primary key,
  name text not null,
  description text not null default '',
  image_url text,
  servings integer not null default 1 check (servings >= 1),
  prep_minutes integer not null default 20 check (prep_minutes >= 1),
  meal_type text not null default 'lunch' check (meal_type in ('breakfast', 'lunch', 'dinner', 'snacks')),
  ingredients jsonb not null default '[]'::jsonb,
  instructions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. Automatic updated_at trigger helper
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

drop trigger if exists trg_custom_recipes_updated_at on public.custom_recipes;
create trigger trg_custom_recipes_updated_at
  before update on public.custom_recipes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_activity_logs_updated_at on public.activity_logs;
create trigger trg_activity_logs_updated_at
  before update on public.activity_logs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_weight_logs_updated_at on public.weight_logs;
create trigger trg_weight_logs_updated_at
  before update on public.weight_logs
  for each row execute function public.set_updated_at();

-- 9. Auto-create a profiles row whenever a new user is inserted into auth.users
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

-- 10. Grant schema & table access to authenticated role (required before RLS checks)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.food_logs to authenticated;
grant select, insert, update, delete on table public.water_logs to authenticated;
grant select, insert, update, delete on table public.custom_recipes to authenticated;
grant select, insert, update, delete on table public.activity_logs to authenticated;
grant select, insert, update, delete on table public.weight_logs to authenticated;
grant select, insert, update, delete on table public.favorite_foods to authenticated;
grant select on table public.kain_recipes to authenticated;

-- 11. Enable Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.food_logs enable row level security;
alter table public.water_logs enable row level security;
alter table public.custom_recipes enable row level security;
alter table public.activity_logs enable row level security;
alter table public.weight_logs enable row level security;
alter table public.favorite_foods enable row level security;
alter table public.kain_recipes enable row level security;

-- 12. RLS Policies for profiles
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 13. RLS Policies for food_logs
drop policy if exists "Users can view own food logs" on public.food_logs;
create policy "Users can view own food logs"
  on public.food_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own food logs" on public.food_logs;
create policy "Users can insert own food logs"
  on public.food_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own food logs" on public.food_logs;
create policy "Users can update own food logs"
  on public.food_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own food logs" on public.food_logs;
create policy "Users can delete own food logs"
  on public.food_logs for delete
  to authenticated
  using (auth.uid() = user_id);

-- 14. RLS Policies for water_logs
drop policy if exists "Users can view own water logs" on public.water_logs;
create policy "Users can view own water logs"
  on public.water_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own water logs" on public.water_logs;
create policy "Users can insert own water logs"
  on public.water_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own water logs" on public.water_logs;
create policy "Users can update own water logs"
  on public.water_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own water logs" on public.water_logs;
create policy "Users can delete own water logs"
  on public.water_logs for delete
  to authenticated
  using (auth.uid() = user_id);

-- 15. RLS Policies for custom_recipes
drop policy if exists "Users can view own custom recipes" on public.custom_recipes;
create policy "Users can view own custom recipes"
  on public.custom_recipes for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own custom recipes" on public.custom_recipes;
create policy "Users can insert own custom recipes"
  on public.custom_recipes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own custom recipes" on public.custom_recipes;
create policy "Users can update own custom recipes"
  on public.custom_recipes for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own custom recipes" on public.custom_recipes;
create policy "Users can delete own custom recipes"
  on public.custom_recipes for delete
  to authenticated
  using (auth.uid() = user_id);

-- 16. RLS Policies for activity_logs
drop policy if exists "Users can view own activity logs" on public.activity_logs;
create policy "Users can view own activity logs"
  on public.activity_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own activity logs" on public.activity_logs;
create policy "Users can insert own activity logs"
  on public.activity_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own activity logs" on public.activity_logs;
create policy "Users can update own activity logs"
  on public.activity_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own activity logs" on public.activity_logs;
create policy "Users can delete own activity logs"
  on public.activity_logs for delete
  to authenticated
  using (auth.uid() = user_id);

-- 17. RLS Policies for weight_logs
drop policy if exists "Users can view own weight logs" on public.weight_logs;
create policy "Users can view own weight logs"
  on public.weight_logs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own weight logs" on public.weight_logs;
create policy "Users can insert own weight logs"
  on public.weight_logs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own weight logs" on public.weight_logs;
create policy "Users can update own weight logs"
  on public.weight_logs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own weight logs" on public.weight_logs;
create policy "Users can delete own weight logs"
  on public.weight_logs for delete
  to authenticated
  using (auth.uid() = user_id);

-- 18. RLS Policies for favorite_foods
drop policy if exists "Users can view own favorite foods" on public.favorite_foods;
create policy "Users can view own favorite foods"
  on public.favorite_foods for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own favorite foods" on public.favorite_foods;
create policy "Users can insert own favorite foods"
  on public.favorite_foods for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own favorite foods" on public.favorite_foods;
create policy "Users can delete own favorite foods"
  on public.favorite_foods for delete
  to authenticated
  using (auth.uid() = user_id);

-- 19. RLS Policy & Seed Data for kain_recipes
drop policy if exists "Authenticated users can view kain recipes" on public.kain_recipes;
create policy "Authenticated users can view kain recipes"
  on public.kain_recipes for select
  to authenticated
  using (true);

insert into public.kain_recipes (slug, name, description, servings, prep_minutes, meal_type, ingredients, instructions)
values
  (
    'kain-chicken-adobo',
    'High-Protein Chicken Adobo Bowl',
    'Skinless chicken breast and thighs braised in classic soy-vinegar garlic reduction, paired with soft-boiled egg and measured steamed rice for balanced daily macros.',
    1, 30, 'lunch',
    '[{"id":"adobo-1","name":"Chicken Breast (Skinless)","grams":160,"calories":264,"protein_g":49.6,"fat_g":5.8,"carbs_g":0,"fiber_g":0},{"id":"adobo-2","name":"Steamed White Rice","grams":140,"calories":182,"protein_g":3.8,"fat_g":0.4,"carbs_g":39.5,"fiber_g":0.6},{"id":"adobo-3","name":"Soft-Boiled Egg","grams":55,"calories":79,"protein_g":6.9,"fat_g":5.2,"carbs_g":0.4,"fiber_g":0},{"id":"adobo-4","name":"Soy Sauce & Vinegar Reduction","grams":35,"calories":14,"protein_g":1.6,"fat_g":0.1,"carbs_g":1.1,"fiber_g":0.2},{"id":"adobo-5","name":"Garlic & Bay Leaf","grams":18,"calories":25,"protein_g":1.1,"fat_g":0.1,"carbs_g":5.8,"fiber_g":0.4},{"id":"adobo-6","name":"Cooking Oil","grams":5,"calories":44,"protein_g":0,"fat_g":5.0,"carbs_g":0,"fiber_g":0}]'::jsonb,
    '["Marinate sliced chicken breast in soy sauce, crushed garlic, peppercorns, and bay leaf for 15 minutes.","Sear chicken lightly in measured cooking oil over medium-high heat until golden on the edges.","Pour in cane vinegar and marinade liquid, bring to a gentle boil without stirring for 2 minutes, then simmer for 12 minutes until sauce turns glossy.","Serve hot over steamed white rice and top with halved soft-boiled egg."]'::jsonb
  ),
  (
    'kain-pork-sinigang',
    'Lean Pork Sinigang',
    'Bright, comforting tamarind broth packed with tender pork shoulder, kangkong, sitaw, radish, and ripe tomatoes for high volume and rich fiber.',
    1, 40, 'lunch',
    '[{"id":"sinigang-1","name":"Lean Pork Shoulder (Kasim)","grams":145,"calories":268,"protein_g":31.9,"fat_g":15.2,"carbs_g":0,"fiber_g":0},{"id":"sinigang-2","name":"Kangkong (Water Spinach)","grams":90,"calories":17,"protein_g":2.3,"fat_g":0.2,"carbs_g":2.8,"fiber_g":1.9},{"id":"sinigang-3","name":"Sitaw (Yardlong Beans)","grams":75,"calories":35,"protein_g":2.1,"fat_g":0.3,"carbs_g":6.3,"fiber_g":2.4},{"id":"sinigang-4","name":"Daikon Radish (Labanos)","grams":70,"calories":13,"protein_g":0.4,"fat_g":0.1,"carbs_g":2.9,"fiber_g":1.1},{"id":"sinigang-5","name":"Tomato & Red Onion","grams":80,"calories":22,"protein_g":0.8,"fat_g":0.1,"carbs_g":4.8,"fiber_g":1.1},{"id":"sinigang-6","name":"Tamarind Broth Base","grams":260,"calories":28,"protein_g":0.5,"fat_g":0.2,"carbs_g":6.2,"fiber_g":0.6}]'::jsonb,
    '["Simmer lean pork chunks with wedged tomatoes and onions in water for 25 minutes until tender, skimming off any foam.","Stir in tamarind soup base and sliced labanos; cook for 5 minutes until radish turns translucent.","Add sitaw and simmer 3 minutes, then fold in fresh kangkong leaves just before turning off the heat so they stay vibrant green."]'::jsonb
  ),
  (
    'kain-bangus-silog',
    'Crispy Bangsilog Plate',
    'Golden pan-seared boneless milkfish fillet served with light garlic sinangag, sunny-side-up egg, and crisp tomato-cucumber slices.',
    1, 20, 'breakfast',
    '[{"id":"bangus-1","name":"Boneless Bangus (Milkfish)","grams":145,"calories":264,"protein_g":31.2,"fat_g":14.8,"carbs_g":0,"fiber_g":0},{"id":"bangus-2","name":"Garlic Fried Rice (Sinangag)","grams":140,"calories":213,"protein_g":4.1,"fat_g":4.3,"carbs_g":38.6,"fiber_g":0.8},{"id":"bangus-3","name":"Sunny-Side-Up Egg","grams":55,"calories":79,"protein_g":6.9,"fat_g":5.2,"carbs_g":0.4,"fiber_g":0},{"id":"bangus-4","name":"Fresh Tomato & Cucumber","grams":95,"calories":16,"protein_g":0.7,"fat_g":0.2,"carbs_g":3.5,"fiber_g":0.9},{"id":"bangus-5","name":"Cooking Oil (Pan-Sear)","grams":5,"calories":44,"protein_g":0,"fat_g":5.0,"carbs_g":0,"fiber_g":0}]'::jsonb,
    '["Pat boneless bangus dry and season lightly with calamansi juice, crushed garlic, and salt.","Pan-sear skin-side down in a non-stick skillet with measured oil for 4 minutes per side until crisp and golden.","Toast minced garlic in the same pan, toss in day-old rice for 2 minutes, and plate alongside a sunny-side-up egg and fresh sliced vegetables."]'::jsonb
  ),
  (
    'kain-chicken-inasal',
    'Grilled Chicken Inasal',
    'Bacolod-style lemongrass and calamansi marinated chicken quarter glazed lightly with annatto oil, paired with garlic rice and toyomansi dip.',
    1, 25, 'dinner',
    '[{"id":"inasal-1","name":"Chicken Quarter (Skinless)","grams":175,"calories":295,"protein_g":46.5,"fat_g":10.5,"carbs_g":0,"fiber_g":0},{"id":"inasal-2","name":"Garlic Fried Rice (Sinangag)","grams":135,"calories":205,"protein_g":3.9,"fat_g":4.2,"carbs_g":37.3,"fiber_g":0.8},{"id":"inasal-3","name":"Calamansi & Lemongrass Marinade","grams":35,"calories":16,"protein_g":0.4,"fat_g":0.1,"carbs_g":3.8,"fiber_g":0.3},{"id":"inasal-4","name":"Annatto Basting Oil","grams":6,"calories":53,"protein_g":0,"fat_g":6.0,"carbs_g":0,"fiber_g":0}]'::jsonb,
    '["Marinate chicken in calamansi juice, minced garlic, grated ginger, lemongrass, and vinegar for at least 20 minutes.","Grill over medium-high heat for 10–12 minutes per side, brushing lightly with annatto oil during the final 3 minutes.","Serve with garlic rice, fresh calamansi halves, and soy-vinegar chili dipping sauce."]'::jsonb
  ),
  (
    'kain-ginisang-monggo',
    'Malunggay Ginisang Monggo',
    'Fiber-rich simmered mung bean stew packed with malunggay leaves, sautéed tomatoes, and crispy flaked bangus for clean plant + fish protein.',
    1, 35, 'dinner',
    '[{"id":"monggo-1","name":"Cooked Mung Beans (Monggo)","grams":220,"calories":231,"protein_g":15.4,"fat_g":0.9,"carbs_g":42.2,"fiber_g":16.7},{"id":"monggo-2","name":"Flaked Pan-Seared Bangus","grams":75,"calories":137,"protein_g":16.1,"fat_g":7.7,"carbs_g":0,"fiber_g":0},{"id":"monggo-3","name":"Malunggay Leaves","grams":45,"calories":29,"protein_g":4.2,"fat_g":0.6,"carbs_g":3.7,"fiber_g":0.9},{"id":"monggo-4","name":"Tomato, Onion & Garlic","grams":75,"calories":32,"protein_g":1.3,"fat_g":0.2,"carbs_g":7.1,"fiber_g":1.1},{"id":"monggo-5","name":"Cooking Oil","grams":5,"calories":44,"protein_g":0,"fat_g":5.0,"carbs_g":0,"fiber_g":0}]'::jsonb,
    '["Boil soaked mung beans until soft and split, reserving the starchy broth.","Sauté garlic, red onion, and chopped tomatoes in cooking oil until jammy, then pour in the mung beans and simmer 6 minutes.","Fold in fresh malunggay leaves for 1 minute until wilted, then top with crisp flaked fish."]'::jsonb
  ),
  (
    'kain-beef-tapa',
    'Lean Beef Tapsilog',
    'Savory-sweet cured sirloin strips seared quickly over high heat, paired with garlic fried rice, runny egg, and crisp green papaya atchara.',
    1, 20, 'breakfast',
    '[{"id":"tapa-1","name":"Beef Sirloin (Lean Strips)","grams":135,"calories":247,"protein_g":35.1,"fat_g":10.8,"carbs_g":0,"fiber_g":0},{"id":"tapa-2","name":"Garlic Fried Rice (Sinangag)","grams":135,"calories":205,"protein_g":3.9,"fat_g":4.2,"carbs_g":37.3,"fiber_g":0.8},{"id":"tapa-3","name":"Sunny-Side-Up Egg","grams":55,"calories":79,"protein_g":6.9,"fat_g":5.2,"carbs_g":0.4,"fiber_g":0},{"id":"tapa-4","name":"Green Papaya Atchara","grams":55,"calories":32,"protein_g":0.4,"fat_g":0.1,"carbs_g":7.5,"fiber_g":1.3},{"id":"tapa-5","name":"Soy-Calamansi & Brown Sugar Glaze","grams":22,"calories":26,"protein_g":1.0,"fat_g":0.1,"carbs_g":5.4,"fiber_g":0.1}]'::jsonb,
    '["Toss thin beef sirloin strips with soy sauce, calamansi juice, crushed garlic, cracked pepper, and a touch of brown sugar.","Pan-sear in a hot skillet for 2–3 minutes per side until caramelized on the edges.","Plate with garlic fried rice, a sunny-side-up egg, and pickled papaya atchara."]'::jsonb
  )
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  servings = excluded.servings,
  prep_minutes = excluded.prep_minutes,
  meal_type = excluded.meal_type,
  ingredients = excluded.ingredients,
  instructions = excluded.instructions;

-- 20. Supabase Storage bucket & RLS policies for custom recipe photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recipe-images',
  'recipe-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view recipe images" on storage.objects;
create policy "Public can view recipe images"
  on storage.objects for select
  to public
  using (bucket_id = 'recipe-images');

drop policy if exists "Users can upload own recipe images" on storage.objects;
create policy "Users can upload own recipe images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own recipe images" on storage.objects;
create policy "Users can update own recipe images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own recipe images" on storage.objects;
create policy "Users can delete own recipe images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'recipe-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 21. Refresh PostgREST schema cache so new tables, columns & grants take effect immediately
notify pgrst, 'reload schema';
