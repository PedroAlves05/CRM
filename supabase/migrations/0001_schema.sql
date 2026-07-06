-- =====================================================================
-- CRM CSELF — 0001 Schema
-- Tabelas, tipos e relacionamentos do CRM.
-- Seguro de reexecutar parcialmente: usa IF NOT EXISTS onde possível.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ----- Tipos -----------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'commercial');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.priority_level as enum ('low', 'medium', 'high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.meeting_status as enum
    ('scheduled', 'completed', 'cancelled', 'no_show', 'rescheduled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.meeting_type as enum
    ('discovery', 'sales', 'follow_up', 'proposal_review', 'service', 'internal');
exception when duplicate_object then null; end $$;

-- ----- Perfis (1-1 com auth.users) ------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        public.app_role not null default 'commercial',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ----- Estágios de pipeline (editáveis pelo Admin) --------------------
-- pipeline: 'contact' ou 'deal'. A "key" é estável; label/cor/posição são editáveis.
create table if not exists public.pipeline_stages (
  id          uuid primary key default gen_random_uuid(),
  pipeline    text not null check (pipeline in ('contact', 'deal')),
  key         text not null,
  label       text not null,
  position    integer not null default 0,
  color       text not null default '#1A5C5E',
  is_won      boolean not null default false,
  is_lost     boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (pipeline, key)
);

-- ----- Contatos --------------------------------------------------------
create table if not exists public.contacts (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  company_name    text,
  email           text,
  phone           text,
  country         text,
  city            text,
  sector          text,
  stage           text not null default 'oportunidade',
  notes           text,
  owner_id        uuid references public.profiles(id) on delete set null,
  source          text,
  priority        public.priority_level not null default 'medium',
  last_contact_at date,
  next_followup_at date,
  discard_reason  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles(id) on delete set null,
  updated_by      uuid references public.profiles(id) on delete set null
);
create index if not exists idx_contacts_owner on public.contacts(owner_id);
create index if not exists idx_contacts_stage on public.contacts(stage);
create index if not exists idx_contacts_email on public.contacts(lower(email));

-- ----- Negócios (Deals) -----------------------------------------------
create table if not exists public.deals (
  id                       uuid primary key default gen_random_uuid(),
  contact_id               uuid not null references public.contacts(id) on delete cascade,
  title                    text not null,
  value                    numeric(14,2),
  estimated_value          numeric(14,2),
  final_value              numeric(14,2),
  stage                    text not null default 'oportunidade',
  owner_id                 uuid references public.profiles(id) on delete set null,
  meeting_at               timestamptz,
  meeting_notes            text,
  proposal_notes           text,
  closed_at                timestamptz,
  lost_reason              text,
  disqualification_reason  text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid references public.profiles(id) on delete set null,
  updated_by               uuid references public.profiles(id) on delete set null
);
create index if not exists idx_deals_owner on public.deals(owner_id);
create index if not exists idx_deals_contact on public.deals(contact_id);
create index if not exists idx_deals_stage on public.deals(stage);

-- ----- Reuniões --------------------------------------------------------
create table if not exists public.meetings (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  contact_id   uuid references public.contacts(id) on delete cascade,
  deal_id      uuid references public.deals(id) on delete set null,
  owner_id     uuid references public.profiles(id) on delete set null,
  meeting_date date not null,
  start_time   time not null,
  end_time     time,
  status       public.meeting_status not null default 'scheduled',
  notes        text,
  type         public.meeting_type not null default 'discovery',
  -- Preparação para futura integração de calendário (não usado por enquanto)
  external_calendar_provider text,
  external_calendar_event_id text,
  calendar_sync_status       text,
  last_calendar_sync_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.profiles(id) on delete set null,
  constraint meetings_link_check check (contact_id is not null or deal_id is not null)
);
create index if not exists idx_meetings_owner on public.meetings(owner_id);
create index if not exists idx_meetings_date on public.meetings(meeting_date);
create index if not exists idx_meetings_contact on public.meetings(contact_id);
create index if not exists idx_meetings_deal on public.meetings(deal_id);

-- ----- Histórico de importações ---------------------------------------
create table if not exists public.import_batches (
  id                uuid primary key default gen_random_uuid(),
  file_name         text not null,
  imported_by       uuid references public.profiles(id) on delete set null,
  rows_processed    integer not null default 0,
  contacts_created  integer not null default 0,
  duplicates_skipped integer not null default 0,
  errors_count      integer not null default 0,
  error_details     jsonb,
  created_at        timestamptz not null default now()
);

-- ----- Logs de auditoria ----------------------------------------------
create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   uuid,
  old_value   jsonb,
  new_value   jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_audit_created on public.audit_logs(created_at desc);
create index if not exists idx_audit_entity on public.audit_logs(entity, entity_id);

-- ----- Configurações do CRM -------------------------------------------
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
