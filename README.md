# CRM CSELF

CRM web sob medida — pipelines de **Contatos** e **Negócios**, calendário interno de reuniões, importação de planilhas, dashboard, área administrativa e logs de auditoria.

## Stack

- **React + TypeScript + Vite**
- **Tailwind CSS** + componentes estilo **shadcn/ui**
- **Supabase** (PostgreSQL, Auth e **Row Level Security**)
- **TanStack Query** (dados), **React Router**, **Recharts**, **xlsx**
- Autenticação **apenas e-mail/senha** (sem Google / OAuth / Google Calendar)

## Funcionalidades

- **Contatos**: Kanban + tabela, filtros, detalhe, notas, descarte com motivo, criar Negócio a partir do contato.
- **Negócios**: Kanban + tabela, filtros, detalhe com dados do contato relacionado, fechar como Won / Lost / Desqualificado com motivo.
- **Calendário**: visão semanal, reuniões ligadas a contato/negócio, criar/editar/reagendar/concluir/cancelar.
- **Importar**: CSV/XLSX com mapeamento de colunas, detecção de duplicados (e-mail/telefone), prévia, resumo e histórico.
- **Dashboard**: KPIs e gráficos — admin vê toda a empresa; comercial vê apenas os próprios dados (filtrado no banco por RLS).
- **Admin**: gestão de usuários e papéis, edição dos estágios de pipeline e configurações.
- **Auditoria**: registro de ações importantes (criação, edição, mudança de estágio, atribuição, won/lost, reuniões, importações, usuários).

## Segurança (não é só no front-end)

As permissões são aplicadas no **banco** via Row Level Security:

- **Admin**: enxerga e gerencia tudo.
- **Comercial**: só acessa Contatos/Negócios onde `owner_id = auth.uid()` e reuniões ligadas aos próprios registros — mesmo por chamadas diretas à API.

## Configuração

### 1. Criar projeto no Supabase
Crie um projeto em [supabase.com](https://supabase.com) e copie a **Project URL** e a **anon key** (Settings → API).

### 2. Variáveis de ambiente
```bash
cp .env.example .env
```
Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

### 3. Banco de dados
No painel do Supabase, abra **SQL Editor** e execute, **nesta ordem**, o conteúdo de:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_rls.sql`
3. `supabase/migrations/0003_triggers.sql`
4. `supabase/migrations/0004_seed.sql`
5. `supabase/migrations/0005_grants.sql`  ← concede acesso às tabelas para os papéis do Supabase (sem isso, retorna 403)
6. `supabase/migrations/0006_commercial_import.sql`  ← importação para comerciais + dedup global sem vazar dados
7. `supabase/migrations/0007_dedup_owner_flag.sql`  ← dedup indica se o duplicado é seu ou de outro usuário

> As migrations são idempotentes onde possível (`if not exists`, `on conflict do nothing`), preservando dados existentes ao reexecutar.

### 4. Auth
Em **Authentication → Providers**, mantenha apenas **Email** habilitado.
Para testar rápido, desative a confirmação de e-mail em **Authentication → Sign In / Providers → Email → Confirm email**.

### 5. Rodar
```bash
npm install
npm run dev
```
Acesse `http://localhost:5173`.

## Primeiro acesso

1. Cadastre-se na tela de login. **O primeiro usuário cadastrado vira Admin automaticamente.**
2. Os próximos cadastros entram como **Comercial** — o Admin ajusta papéis em **Admin → Usuários**.

## Roadmap (preparado, não implementado)

- **Cadastro restrito a admins**: já existe a flag `allow_public_signup` em *Configurações*. Para produção, desative o cadastro público e implemente convites via Supabase Admin API (Edge Function com service role).
- **Google Calendar**: a tabela `meetings` já possui os campos `external_calendar_provider`, `external_calendar_event_id`, `calendar_sync_status`, `last_calendar_sync_at` reservados para integração futura (atualmente sem uso, conforme solicitado).

## Estrutura

```
supabase/migrations/   SQL: schema, RLS, triggers/auditoria, seed
src/
  components/ui/       Componentes base (estilo shadcn)
  components/          Layout, Sidebar, KanbanBoard, PageHeader
  hooks/               useAuth (contexto) + queries (TanStack Query)
  lib/                 supabase, types, utils, constants
  pages/               Login, Dashboard, contacts/, deals/, Calendar,
                       Import, admin/, Audit
```
