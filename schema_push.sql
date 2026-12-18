-- Notificações push: um registro por aparelho inscrito
create table if not exists push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references couples(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz default now()
);
alter table push_subscriptions enable row level security;
drop policy if exists "push_couple_select" on push_subscriptions;
drop policy if exists "push_own_write" on push_subscriptions;
-- o casal enxerga os aparelhos um do outro (o servidor precisa para avisar o par)
create policy "push_couple_select" on push_subscriptions for select using (couple_id = my_couple_id());
-- cada um mexe só nos próprios aparelhos
create policy "push_own_write" on push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = my_couple_id());
