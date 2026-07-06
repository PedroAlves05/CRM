import type { MeetingStatus, MeetingType, Priority } from "./types";

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: "#7A7A7A",
  medium: "#D4A843",
  high: "#C0392B",
};

export const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  discovery: "Discovery call",
  sales: "Reunião de vendas",
  follow_up: "Follow-up",
  proposal_review: "Revisão de proposta",
  service: "Reunião de serviço",
  internal: "Reunião interna",
};

export const MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  scheduled: "Agendada",
  completed: "Realizada",
  cancelled: "Cancelada",
  no_show: "No-show",
  rescheduled: "Reagendada",
};

export const MEETING_STATUS_COLORS: Record<MeetingStatus, string> = {
  scheduled: "#1A5C5E",
  completed: "#27AE7A",
  cancelled: "#C0392B",
  no_show: "#D4A843",
  rescheduled: "#7A7A7A",
};

// Rótulos legíveis para ações do log de auditoria
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  contact_created: "Contato criado",
  contact_edited: "Contato editado",
  contact_assigned: "Contato atribuído",
  contact_stage_changed: "Estágio do contato alterado",
  contact_discarded: "Contato descartado",
  contact_deleted: "Contato excluído",
  deal_created: "Negócio criado",
  deal_edited: "Negócio editado",
  deal_assigned: "Negócio atribuído",
  deal_stage_changed: "Estágio do negócio alterado",
  deal_won: "Negócio fechado (Won)",
  deal_lost: "Negócio perdido (Lost)",
  deal_deleted: "Negócio excluído",
  meeting_created: "Reunião criada",
  meeting_edited: "Reunião editada",
  meeting_rescheduled: "Reunião reagendada",
  meeting_completed: "Reunião realizada",
  meeting_cancelled: "Reunião cancelada",
  meeting_no_show: "Reunião no-show",
  meeting_deleted: "Reunião excluída",
  spreadsheet_imported: "Planilha importada",
  user_created: "Usuário criado",
  user_role_changed: "Papel de usuário alterado",
};

// Campos do contato disponíveis para mapeamento na importação
export const CONTACT_IMPORT_FIELDS: { key: string; label: string }[] = [
  { key: "name", label: "Nome" },
  { key: "company_name", label: "Nome da Empresa" },
  { key: "email", label: "E-mail" },
  { key: "phone", label: "Telefone" },
  { key: "country", label: "País" },
  { key: "city", label: "Cidade" },
  { key: "sector", label: "Setor" },
  { key: "source", label: "Fonte / Source" },
  { key: "priority", label: "Prioridade (low/medium/high)" },
  { key: "notes", label: "Notas" },
];
