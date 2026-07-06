-- =====================================================================
-- CRM CSELF — 0006 Importação para comerciais + dedup global
-- - Função SECURITY DEFINER que checa duplicados de forma GLOBAL sem
--   vazar dados: recebe listas de e-mails/telefones e devolve apenas
--   quais já existem (o valor que o próprio chamador enviou), nunca o
--   contato, o dono ou qualquer outro campo.
-- - Ajusta a RLS de import_batches para o comercial ver/criar as próprias.
-- Seguro de reexecutar.
-- =====================================================================

-- ----- Dedup global (sem exposição de dados) --------------------------
create or replace function public.existing_contact_keys(
  p_emails text[],
  p_phones text[]
)
returns table (kind text, value text)
language sql
security definer
set search_path = public
stable
as $$
  select 'email'::text, lower(c.email)
    from public.contacts c
   where c.email is not null
     and lower(c.email) = any(p_emails)
  union
  select 'phone'::text, regexp_replace(c.phone, '\D', '', 'g')
    from public.contacts c
   where c.phone is not null
     and regexp_replace(c.phone, '\D', '', 'g') = any(p_phones);
$$;

grant execute on function public.existing_contact_keys(text[], text[]) to authenticated;

-- ----- import_batches: comercial cria/vê as próprias importações -------
drop policy if exists import_admin  on public.import_batches;
drop policy if exists import_select on public.import_batches;
drop policy if exists import_insert on public.import_batches;

create policy import_select on public.import_batches
  for select using (public.is_admin() or imported_by = auth.uid());

create policy import_insert on public.import_batches
  for insert with check (public.is_admin() or imported_by = auth.uid());

-- Garante imported_by preenchido (mesmo que o cliente não envie)
create or replace function public.tg_imports_set_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.imported_by is null then
    new.imported_by := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists tg_imports_set_user on public.import_batches;
create trigger tg_imports_set_user before insert on public.import_batches
  for each row execute function public.tg_imports_set_user();
