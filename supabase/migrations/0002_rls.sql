-- =====================================================================
-- CRM CSELF — 0002 RLS (Row Level Security) + helpers
-- A segurança é aplicada no banco: usuários "commercial" só enxergam
-- os próprios registros mesmo via API direta. Admin enxerga tudo.
-- =====================================================================

-- ----- Helpers (SECURITY DEFINER: ignoram RLS, evitam recursão) --------
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select role = 'admin' from public.profiles where id = auth.uid()),
    false
  );
$$;

-- ----- Habilitar RLS ---------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.contacts        enable row level security;
alter table public.deals           enable row level security;
alter table public.meetings        enable row level security;
alter table public.import_batches  enable row level security;
alter table public.audit_logs      enable row level security;
alter table public.settings        enable row level security;

-- =====================================================================
-- PROFILES
-- =====================================================================
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_app_role()); -- não pode mudar o próprio papel

drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- PIPELINE STAGES — todos leem, só admin edita
-- =====================================================================
drop policy if exists stages_select on public.pipeline_stages;
create policy stages_select on public.pipeline_stages
  for select using (auth.uid() is not null);

drop policy if exists stages_admin_write on public.pipeline_stages;
create policy stages_admin_write on public.pipeline_stages
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- CONTACTS — admin tudo; commercial só os próprios (owner_id)
-- =====================================================================
drop policy if exists contacts_select on public.contacts;
create policy contacts_select on public.contacts
  for select using (public.is_admin() or owner_id = auth.uid());

drop policy if exists contacts_insert on public.contacts;
create policy contacts_insert on public.contacts
  for insert with check (public.is_admin() or owner_id = auth.uid());

drop policy if exists contacts_update on public.contacts;
create policy contacts_update on public.contacts
  for update using (public.is_admin() or owner_id = auth.uid())
  with check (public.is_admin() or owner_id = auth.uid());

drop policy if exists contacts_delete on public.contacts;
create policy contacts_delete on public.contacts
  for delete using (public.is_admin());

-- =====================================================================
-- DEALS — admin tudo; commercial só os próprios (owner_id)
-- =====================================================================
drop policy if exists deals_select on public.deals;
create policy deals_select on public.deals
  for select using (public.is_admin() or owner_id = auth.uid());

drop policy if exists deals_insert on public.deals;
create policy deals_insert on public.deals
  for insert with check (public.is_admin() or owner_id = auth.uid());

drop policy if exists deals_update on public.deals;
create policy deals_update on public.deals
  for update using (public.is_admin() or owner_id = auth.uid())
  with check (public.is_admin() or owner_id = auth.uid());

drop policy if exists deals_delete on public.deals;
create policy deals_delete on public.deals
  for delete using (public.is_admin());

-- =====================================================================
-- MEETINGS — admin tudo; commercial: reuniões próprias OU ligadas a
-- contatos/negócios atribuídos a ele.
-- =====================================================================
drop policy if exists meetings_select on public.meetings;
create policy meetings_select on public.meetings
  for select using (
    public.is_admin()
    or owner_id = auth.uid()
    or exists (select 1 from public.contacts c where c.id = meetings.contact_id and c.owner_id = auth.uid())
    or exists (select 1 from public.deals d where d.id = meetings.deal_id and d.owner_id = auth.uid())
  );

drop policy if exists meetings_insert on public.meetings;
create policy meetings_insert on public.meetings
  for insert with check (
    public.is_admin()
    or owner_id = auth.uid()
    or exists (select 1 from public.contacts c where c.id = meetings.contact_id and c.owner_id = auth.uid())
    or exists (select 1 from public.deals d where d.id = meetings.deal_id and d.owner_id = auth.uid())
  );

drop policy if exists meetings_update on public.meetings;
create policy meetings_update on public.meetings
  for update using (
    public.is_admin()
    or owner_id = auth.uid()
    or exists (select 1 from public.contacts c where c.id = meetings.contact_id and c.owner_id = auth.uid())
    or exists (select 1 from public.deals d where d.id = meetings.deal_id and d.owner_id = auth.uid())
  );

drop policy if exists meetings_delete on public.meetings;
create policy meetings_delete on public.meetings
  for delete using (
    public.is_admin()
    or owner_id = auth.uid()
  );

-- =====================================================================
-- IMPORT BATCHES — somente admin (importação é recurso de admin)
-- =====================================================================
drop policy if exists import_admin on public.import_batches;
create policy import_admin on public.import_batches
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- AUDIT LOGS — somente admin lê. Inserção é feita por triggers
-- (SECURITY DEFINER), portanto não precisa de policy de insert.
-- =====================================================================
drop policy if exists audit_admin_select on public.audit_logs;
create policy audit_admin_select on public.audit_logs
  for select using (public.is_admin());

-- =====================================================================
-- SETTINGS — todos leem, só admin escreve
-- =====================================================================
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings
  for select using (auth.uid() is not null);

drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings
  for all using (public.is_admin()) with check (public.is_admin());
