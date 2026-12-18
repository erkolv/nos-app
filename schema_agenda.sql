-- Compromissos: marcar como concluído
alter table appointments add column if not exists done boolean default false;
