export type AppRole = "admin" | "commercial";
export type Priority = "low" | "medium" | "high";
export type MeetingStatus =
  | "scheduled"
  | "completed"
  | "cancelled"
  | "no_show"
  | "rescheduled";
export type MeetingType =
  | "discovery"
  | "sales"
  | "follow_up"
  | "proposal_review"
  | "service"
  | "internal";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: AppRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PipelineStage {
  id: string;
  pipeline: "contact" | "deal";
  key: string;
  label: string;
  position: number;
  color: string;
  is_won: boolean;
  is_lost: boolean;
  created_at: string;
}

export interface Contact {
  id: string;
  name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  city: string | null;
  sector: string | null;
  stage: string;
  notes: string | null;
  owner_id: string | null;
  source: string | null;
  priority: Priority;
  last_contact_at: string | null;
  next_followup_at: string | null;
  discard_reason: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  owner?: Profile | null;
}

export interface Deal {
  id: string;
  contact_id: string;
  title: string;
  value: number | null;
  estimated_value: number | null;
  final_value: number | null;
  stage: string;
  owner_id: string | null;
  meeting_at: string | null;
  meeting_notes: string | null;
  proposal_notes: string | null;
  closed_at: string | null;
  lost_reason: string | null;
  disqualification_reason: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
  contact?: Contact | null;
  owner?: Profile | null;
}

export interface Meeting {
  id: string;
  title: string;
  contact_id: string | null;
  deal_id: string | null;
  owner_id: string | null;
  meeting_date: string;
  start_time: string;
  end_time: string | null;
  status: MeetingStatus;
  notes: string | null;
  type: MeetingType;
  external_calendar_provider: string | null;
  external_calendar_event_id: string | null;
  calendar_sync_status: string | null;
  last_calendar_sync_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  contact?: Contact | null;
  deal?: Deal | null;
  owner?: Profile | null;
}

export interface ImportBatch {
  id: string;
  file_name: string;
  imported_by: string | null;
  rows_processed: number;
  contacts_created: number;
  duplicates_skipped: number;
  errors_count: number;
  error_details: { row: number; message: string }[] | null;
  created_at: string;
  importer?: Profile | null;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: string;
  user?: Profile | null;
}
