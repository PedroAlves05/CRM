-- =====================================================================
-- CRM CSELF — 0004 Seed
-- Estágios iniciais dos pipelines (editáveis depois pelo Admin) e
-- configurações padrão.
-- =====================================================================

-- ----- Pipeline de CONTATOS -------------------------------------------
insert into public.pipeline_stages (pipeline, key, label, position, color, is_won, is_lost) values
  ('contact', 'oportunidade',  'Oportunidade (nunca feito contato)', 1, '#7A7A7A', false, false),
  ('contact', 'em_abordagem',  'Em abordagem (cadência / follow up)', 2, '#D4A843', false, false),
  ('contact', 'interesse',     'Interesse sinalizado (qualificado)', 3, '#27AE7A', false, false),
  ('contact', 'descartado',    'Descartado (Sem fit / Out)', 4, '#C0392B', false, true)
on conflict (pipeline, key) do nothing;

-- ----- Pipeline de NEGÓCIOS (Deals) -----------------------------------
insert into public.pipeline_stages (pipeline, key, label, position, color, is_won, is_lost) values
  ('deal', 'oportunidade',     'Oportunidade', 1, '#7A7A7A', false, false),
  ('deal', 'reuniao_agendada', 'Reunião Agendada', 2, '#1A5C5E', false, false),
  ('deal', 'no_show',          'No-show (Reagendamento)', 3, '#D4A843', false, false),
  ('deal', 'reuniao_realizada','Reunião Realizada (Qualificado)', 4, '#27AE7A', false, false),
  ('deal', 'negociacao',       'Em Negociação / Proposta', 5, '#27AE7A', false, false),
  ('deal', 'follow_up_futuro', 'Follow-up Futuro', 6, '#D4A843', false, false),
  ('deal', 'fechado',          'Negócio Fechado (Won)', 7, '#2DD48B', true, false),
  ('deal', 'desqualificado',   'Desqualificado (Lost)', 8, '#C0392B', false, true),
  ('deal', 'perdido',          'Negócio Perdido (Lost)', 9, '#C0392B', false, true)
on conflict (pipeline, key) do nothing;

-- ----- Configurações padrão -------------------------------------------
insert into public.settings (key, value) values
  ('company_name', '"CSELF"'::jsonb),
  ('allow_public_signup', 'true'::jsonb),  -- MVP: aberto. Futuro: false (só admin convida)
  ('default_currency', '"BRL"'::jsonb)
on conflict (key) do nothing;
