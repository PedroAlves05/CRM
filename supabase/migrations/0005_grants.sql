-- =====================================================================
-- CRM CSELF — 0005 Grants
-- RLS é um FILTRO sobre as permissões de tabela. Sem GRANT, os papéis
-- do Supabase (anon/authenticated) recebem 403 (permission denied)
-- antes mesmo das políticas RLS serem avaliadas.
-- Aqui concedemos acesso às tabelas; as políticas RLS (0002) continuam
-- limitando QUAIS linhas cada usuário enxerga/edita.
-- Seguro de reexecutar.
-- =====================================================================

grant usage on schema public to anon, authenticated;

-- Usuários autenticados podem operar nas tabelas (linhas são filtradas por RLS)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Funções auxiliares usadas nas políticas
grant execute on all functions in schema public to anon, authenticated;

-- Novas tabelas/sequências/funções criadas no futuro herdam os grants
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
alter default privileges in schema public
  grant execute on functions to anon, authenticated;
