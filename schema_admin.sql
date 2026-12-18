-- Painel admin: configuração do portão guardada no banco (em vez de só variáveis da Vercel).
-- Rode uma vez no SQL Editor do Supabase, depois de schema_casa.sql.
alter table house_settings add column if not exists gate_id text default '';
alter table house_settings add column if not exists gate_code text default '';
alter table house_settings add column if not exists gate_value boolean;
alter table house_settings add column if not exists gate_status_code text default '';
alter table house_settings add column if not exists gate_status_open boolean;
