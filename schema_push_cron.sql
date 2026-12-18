-- OPCIONAL: lembrete "30 min antes" do compromisso, checado a cada 5 minutos pelo próprio Supabase.
-- 1) Em Database > Extensions, ative pg_cron e pg_net.
-- 2) Troque SEU_CRON_SECRET pelo mesmo valor da variável CRON_SECRET da Vercel e rode.
select cron.schedule(
  'nos-lembretes', '*/5 * * * *',
  $$ select net.http_get(
       url := 'https://nos-app-delta.vercel.app/api/push?action=cron&mode=remind',
       headers := '{"Authorization": "Bearer SEU_CRON_SECRET"}'::jsonb
     ) $$
);
