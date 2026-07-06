-- =====================================================================
-- CRM CSELF — 0003 Triggers
-- - Criação automática de profile no signup (1º usuário = admin)
-- - updated_at / created_by / updated_by
-- - Auditoria de contatos, deals, reuniões
-- =====================================================================

-- ----- Novo usuário -> profile ----------------------------------------
-- O primeiro usuário cadastrado vira admin (bootstrap). Os demais
-- entram como 'commercial'. No futuro, o cadastro será restrito a admins.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
  v_role public.app_role;
begin
  select count(*) into v_count from public.profiles;
  if v_count = 0 then
    v_role := 'admin';
  else
    v_role := 'commercial';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    v_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----- updated_at + autoria -------------------------------------------
create or replace function public.tg_set_timestamps()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  new.updated_at := now();
  if to_jsonb(new) ? 'updated_by' then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists tg_contacts_ts on public.contacts;
create trigger tg_contacts_ts before insert or update on public.contacts
  for each row execute function public.tg_set_timestamps();

drop trigger if exists tg_deals_ts on public.deals;
create trigger tg_deals_ts before insert or update on public.deals
  for each row execute function public.tg_set_timestamps();

drop trigger if exists tg_meetings_ts on public.meetings;
create trigger tg_meetings_ts before insert or update on public.meetings
  for each row execute function public.tg_set_timestamps();

-- ----- Auditoria -------------------------------------------------------
create or replace function public.log_audit(
  p_action text, p_entity text, p_entity_id uuid,
  p_old jsonb, p_new jsonb
) returns void
language sql security definer set search_path = public
as $$
  insert into public.audit_logs (user_id, action, entity, entity_id, old_value, new_value)
  values (auth.uid(), p_action, p_entity, p_entity_id, p_old, p_new);
$$;

-- Contatos
create or replace function public.tg_audit_contacts()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_action text;
begin
  if tg_op = 'INSERT' then
    perform public.log_audit('contact_created', 'contacts', new.id, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.stage is distinct from old.stage then
      v_action := 'contact_stage_changed';
    elsif new.owner_id is distinct from old.owner_id then
      v_action := 'contact_assigned';
    elsif new.discard_reason is distinct from old.discard_reason and new.discard_reason is not null then
      v_action := 'contact_discarded';
    else
      v_action := 'contact_edited';
    end if;
    perform public.log_audit(v_action, 'contacts', new.id, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'DELETE' then
    perform public.log_audit('contact_deleted', 'contacts', old.id, to_jsonb(old), null);
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists tg_contacts_audit on public.contacts;
create trigger tg_contacts_audit after insert or update or delete on public.contacts
  for each row execute function public.tg_audit_contacts();

-- Deals
create or replace function public.tg_audit_deals()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_action text; v_won boolean; v_lost boolean;
begin
  if tg_op = 'INSERT' then
    perform public.log_audit('deal_created', 'deals', new.id, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.stage is distinct from old.stage then
      select is_won, is_lost into v_won, v_lost
        from public.pipeline_stages where pipeline = 'deal' and key = new.stage;
      if v_won then v_action := 'deal_won';
      elsif v_lost then v_action := 'deal_lost';
      else v_action := 'deal_stage_changed';
      end if;
    elsif new.owner_id is distinct from old.owner_id then
      v_action := 'deal_assigned';
    else
      v_action := 'deal_edited';
    end if;
    perform public.log_audit(v_action, 'deals', new.id, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'DELETE' then
    perform public.log_audit('deal_deleted', 'deals', old.id, to_jsonb(old), null);
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists tg_deals_audit on public.deals;
create trigger tg_deals_audit after insert or update or delete on public.deals
  for each row execute function public.tg_audit_deals();

-- Reuniões
create or replace function public.tg_audit_meetings()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_action text;
begin
  if tg_op = 'INSERT' then
    perform public.log_audit('meeting_created', 'meetings', new.id, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      v_action := case new.status
        when 'completed' then 'meeting_completed'
        when 'cancelled' then 'meeting_cancelled'
        when 'rescheduled' then 'meeting_rescheduled'
        when 'no_show' then 'meeting_no_show'
        else 'meeting_edited' end;
    elsif new.meeting_date is distinct from old.meeting_date or new.start_time is distinct from old.start_time then
      v_action := 'meeting_rescheduled';
    else
      v_action := 'meeting_edited';
    end if;
    perform public.log_audit(v_action, 'meetings', new.id, to_jsonb(old), to_jsonb(new));
    return new;
  elsif tg_op = 'DELETE' then
    perform public.log_audit('meeting_deleted', 'meetings', old.id, to_jsonb(old), null);
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists tg_meetings_audit on public.meetings;
create trigger tg_meetings_audit after insert or update or delete on public.meetings
  for each row execute function public.tg_audit_meetings();

-- Importação de planilha
create or replace function public.tg_audit_imports()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.log_audit('spreadsheet_imported', 'import_batches', new.id, null, to_jsonb(new));
  return new;
end;
$$;

drop trigger if exists tg_imports_audit on public.import_batches;
create trigger tg_imports_audit after insert on public.import_batches
  for each row execute function public.tg_audit_imports();

-- Mudança de papel de usuário
create or replace function public.tg_audit_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_audit('user_created', 'users', new.id, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' and new.role is distinct from old.role then
    perform public.log_audit('user_role_changed', 'users', new.id, to_jsonb(old), to_jsonb(new));
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists tg_profiles_audit on public.profiles;
create trigger tg_profiles_audit after insert or update on public.profiles
  for each row execute function public.tg_audit_profiles();
