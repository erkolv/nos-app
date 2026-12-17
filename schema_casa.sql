-- Casa & Jarvis: rode uma vez no Supabase (SQL Editor > New query > Run).

-- Refeições do pet (um registro por vez que alguém dá comida)
create table if not exists pet_meals (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references couples(id) on delete cascade,
  pet_id     uuid references pets(id) on delete cascade,
  by_name    text default '',
  created_at timestamptz default now()
);

-- Ajustes da casa (uma linha por casal): código de segurança, horários de comida, cor de destaque
create table if not exists house_settings (
  couple_id  uuid primary key references couples(id) on delete cascade,
  pin_hash   text default '',
  pet_slots  jsonb default '["08:00","19:00"]'::jsonb,
  accent     text default '#CEFF00',
  updated_at timestamptz default now()
);

-- Aqui o acesso é só de quem está logado e pertence ao casal (diferente de algumas tabelas antigas).
alter table pet_meals      enable row level security;
alter table house_settings enable row level security;

drop policy if exists pet_meals_couple on pet_meals;
create policy pet_meals_couple on pet_meals for all
  using (couple_id = my_couple_id()) with check (couple_id = my_couple_id());

drop policy if exists house_settings_couple on house_settings;
create policy house_settings_couple on house_settings for all
  using (couple_id = my_couple_id()) with check (couple_id = my_couple_id());

alter publication supabase_realtime add table pet_meals;
