import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type {
  AuditLog,
  Contact,
  Deal,
  ImportBatch,
  Meeting,
  PipelineStage,
  Profile,
} from "@/lib/types";

// ---------- Pipeline stages ----------
export function useStages(pipeline: "contact" | "deal") {
  return useQuery({
    queryKey: ["stages", pipeline],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pipeline_stages")
        .select("*")
        .eq("pipeline", pipeline)
        .order("position");
      if (error) throw error;
      return data as PipelineStage[];
    },
  });
}

// ---------- Profiles (usuários) ----------
export function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("full_name");
      if (error) throw error;
      return data as Profile[];
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: string } & Partial<Profile>) => {
      const { id, ...rest } = payload;
      const { error } = await supabase.from("profiles").update(rest).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}

// ---------- Pipeline stages (admin) ----------
export function useSaveStage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<PipelineStage> & { id?: string }) => {
      const { id, ...rest } = payload as any;
      if (id) {
        const { error } = await supabase.from("pipeline_stages").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("pipeline_stages").insert(rest);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stages"] }),
  });
}

export function useDeleteStage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pipeline_stages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stages"] }),
  });
}

// ---------- Settings ----------
export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("*");
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r: any) => [r.key, r.value])) as Record<string, unknown>;
    },
  });
}

export function useUpdateSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: unknown }) => {
      const { error } = await supabase
        .from("settings")
        .upsert({ key, value, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

// ---------- Contacts ----------
export function useContacts() {
  return useQuery({
    queryKey: ["contacts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contacts")
        .select("*, owner:profiles!contacts_owner_id_fkey(id, full_name, email, role, is_active, created_at, updated_at)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Contact[];
    },
  });
}

export function useContact(id: string | undefined) {
  return useQuery({
    queryKey: ["contact", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contacts")
        .select("*, owner:profiles!contacts_owner_id_fkey(*)")
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data as Contact;
    },
  });
}

export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Contact> & { id?: string }) => {
      const { id, owner, ...rest } = payload as any;
      if (id) {
        const { data, error } = await supabase
          .from("contacts")
          .update(rest)
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        return data as Contact;
      }
      const { data, error } = await supabase
        .from("contacts")
        .insert(rest)
        .select()
        .single();
      if (error) throw error;
      return data as Contact;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["contact"] });
    },
  });
}

export function useDeleteContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("contacts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["contacts"] }),
  });
}

// ---------- Deals ----------
const DEAL_SELECT =
  "*, contact:contacts(*), owner:profiles!deals_owner_id_fkey(id, full_name, email, role, is_active, created_at, updated_at)";

export function useDeals() {
  return useQuery({
    queryKey: ["deals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deals")
        .select(DEAL_SELECT)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Deal[];
    },
  });
}

export function useDeal(id: string | undefined) {
  return useQuery({
    queryKey: ["deal", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deals")
        .select(DEAL_SELECT)
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data as Deal;
    },
  });
}

export function useDealsByContact(contactId: string | undefined) {
  return useQuery({
    queryKey: ["deals", "contact", contactId],
    enabled: !!contactId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deals")
        .select(DEAL_SELECT)
        .eq("contact_id", contactId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Deal[];
    },
  });
}

export function useSaveDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Deal> & { id?: string }) => {
      const { id, contact, owner, ...rest } = payload as any;
      if (id) {
        const { data, error } = await supabase
          .from("deals")
          .update(rest)
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        return data as Deal;
      }
      const { data, error } = await supabase.from("deals").insert(rest).select().single();
      if (error) throw error;
      return data as Deal;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deals"] });
      qc.invalidateQueries({ queryKey: ["deal"] });
    },
  });
}

export function useDeleteDeal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("deals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["deals"] }),
  });
}

// ---------- Meetings ----------
const MEETING_SELECT =
  "*, contact:contacts(id, name, company_name, owner_id), deal:deals(id, title, owner_id), owner:profiles!meetings_owner_id_fkey(id, full_name, email, role, is_active, created_at, updated_at)";

export function useMeetings() {
  return useQuery({
    queryKey: ["meetings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meetings")
        .select(MEETING_SELECT)
        .order("meeting_date", { ascending: true });
      if (error) throw error;
      return data as Meeting[];
    },
  });
}

export function useMeetingsByContact(contactId: string | undefined) {
  return useQuery({
    queryKey: ["meetings", "contact", contactId],
    enabled: !!contactId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meetings")
        .select(MEETING_SELECT)
        .eq("contact_id", contactId!)
        .order("meeting_date", { ascending: false });
      if (error) throw error;
      return data as Meeting[];
    },
  });
}

export function useMeetingsByDeal(dealId: string | undefined) {
  return useQuery({
    queryKey: ["meetings", "deal", dealId],
    enabled: !!dealId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meetings")
        .select(MEETING_SELECT)
        .eq("deal_id", dealId!)
        .order("meeting_date", { ascending: false });
      if (error) throw error;
      return data as Meeting[];
    },
  });
}

export function useSaveMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Meeting> & { id?: string }) => {
      const { id, contact, deal, owner, ...rest } = payload as any;
      if (id) {
        const { data, error } = await supabase
          .from("meetings")
          .update(rest)
          .eq("id", id)
          .select()
          .single();
        if (error) throw error;
        return data as Meeting;
      }
      const { data, error } = await supabase.from("meetings").insert(rest).select().single();
      if (error) throw error;
      return data as Meeting;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["meetings"] }),
  });
}

export function useDeleteMeeting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("meetings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["meetings"] }),
  });
}

// ---------- Audit logs ----------
export function useAuditLogs() {
  return useQuery({
    queryKey: ["audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*, user:profiles!audit_logs_user_id_fkey(id, full_name, email)")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data as AuditLog[];
    },
  });
}

export function useEntityAudit(entity: string, entityId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["audit", entity, entityId],
    enabled: !!entityId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*, user:profiles!audit_logs_user_id_fkey(id, full_name, email)")
        .eq("entity", entity)
        .eq("entity_id", entityId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as AuditLog[];
    },
  });
}

// ---------- Import history ----------
export function useImportBatches() {
  return useQuery({
    queryKey: ["import_batches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("import_batches")
        .select("*, importer:profiles!import_batches_imported_by_fkey(id, full_name, email)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ImportBatch[];
    },
  });
}
