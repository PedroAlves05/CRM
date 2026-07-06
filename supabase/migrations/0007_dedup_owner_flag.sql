-- =====================================================================
-- CRM CSELF — 0007 Dedup: sinaliza se o duplicado é do próprio usuário
-- Aprimora existing_contact_keys para retornar, além da chave existente,
-- um booleano "owned_by_me" indicando se ALGUM contato com aquela chave
-- pertence ao usuário atual. Continua NÃO expondo o contato nem quem é o
-- outro dono — apenas se é seu ou não.
-- Seguro de reexecutar.
-- =====================================================================

-- Precisa dropar antes: a assinatura de retorno mudou (nova coluna).
drop function if exists public.existing_contact_keys(text[], text[]);

create function public.existing_contact_keys(
  p_emails text[],
  p_phones text[]
)
returns table (kind text, value text, owned_by_me boolean)
language sql
security definer
set search_path = public
stable
as $$
  select 'email'::text, lower(c.email), bool_or(c.owner_id = auth.uid())
    from public.contacts c
   where c.email is not null
     and lower(c.email) = any(p_emails)
   group by lower(c.email)
  union all
  select 'phone'::text,
         regexp_replace(c.phone, '\D', '', 'g'),
         bool_or(c.owner_id = auth.uid())
    from public.contacts c
   where c.phone is not null
     and regexp_replace(c.phone, '\D', '', 'g') = any(p_phones)
   group by regexp_replace(c.phone, '\D', '', 'g');
$$;

grant execute on function public.existing_contact_keys(text[], text[]) to authenticated;
