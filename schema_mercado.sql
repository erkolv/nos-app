-- Mercado: preços por mercado (índices 0,1,2 -> valor)
alter table market_items add column if not exists prices jsonb default '{}'::jsonb;
