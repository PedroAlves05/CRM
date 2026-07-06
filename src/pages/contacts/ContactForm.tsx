import * as React from "react";
import { toast } from "sonner";
import type { Contact, Priority } from "@/lib/types";
import { useSaveContact, useStages, useProfiles } from "@/hooks/queries";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  contact?: Contact | null;
}

const empty = {
  name: "",
  company_name: "",
  email: "",
  phone: "",
  country: "",
  city: "",
  sector: "",
  source: "",
  priority: "medium" as Priority,
  stage: "oportunidade",
  notes: "",
  owner_id: "",
  last_contact_at: "",
  next_followup_at: "",
};

export function ContactForm({ open, onOpenChange, contact }: Props) {
  const { profile, isAdmin } = useAuth();
  const { data: stages } = useStages("contact");
  const { data: profiles } = useProfiles();
  const save = useSaveContact();
  const [form, setForm] = React.useState({ ...empty });

  React.useEffect(() => {
    if (open) {
      if (contact) {
        setForm({
          name: contact.name ?? "",
          company_name: contact.company_name ?? "",
          email: contact.email ?? "",
          phone: contact.phone ?? "",
          country: contact.country ?? "",
          city: contact.city ?? "",
          sector: contact.sector ?? "",
          source: contact.source ?? "",
          priority: contact.priority ?? "medium",
          stage: contact.stage ?? "oportunidade",
          notes: contact.notes ?? "",
          owner_id: contact.owner_id ?? "",
          last_contact_at: contact.last_contact_at ?? "",
          next_followup_at: contact.next_followup_at ?? "",
        });
      } else {
        setForm({ ...empty, owner_id: profile?.id ?? "" });
      }
    }
  }, [open, contact, profile]);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error("Informe o nome do contato.");
      return;
    }

    // Deduplicação global (mesma checagem da importação). Só verifica chaves
    // que mudaram — assim, ao editar, o próprio contato não gera falso positivo.
    const newEmail = form.email.trim().toLowerCase();
    const newPhone = form.phone.replace(/\D/g, "");
    const emailChanged = !!newEmail && newEmail !== (contact?.email?.toLowerCase() ?? "");
    const phoneChanged = !!newPhone && newPhone !== (contact?.phone?.replace(/\D/g, "") ?? "");
    if (emailChanged || phoneChanged) {
      const { data, error } = await supabase.rpc("existing_contact_keys", {
        p_emails: emailChanged ? [newEmail] : [],
        p_phones: phoneChanged ? [newPhone] : [],
      });
      if (!error && data && data.length > 0) {
        const mine = (data as { owned_by_me: boolean }[]).some((r) => r.owned_by_me);
        toast.error(
          mine
            ? "Já existe um contato seu com este e-mail/telefone."
            : "Este e-mail/telefone já está cadastrado por outro usuário."
        );
        return;
      }
    }

    try {
      await save.mutateAsync({
        id: contact?.id,
        name: form.name.trim(),
        company_name: form.company_name || null,
        email: form.email || null,
        phone: form.phone || null,
        country: form.country || null,
        city: form.city || null,
        sector: form.sector || null,
        source: form.source || null,
        priority: form.priority,
        stage: form.stage,
        notes: form.notes || null,
        owner_id: form.owner_id || null,
        last_contact_at: form.last_contact_at || null,
        next_followup_at: form.next_followup_at || null,
      } as Partial<Contact>);
      toast.success(contact ? "Contato atualizado." : "Contato criado.");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao salvar contato.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{contact ? "Editar contato" : "Novo contato"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nome *">
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Nome da Empresa">
            <Input value={form.company_name} onChange={(e) => set("company_name", e.target.value)} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label="Telefone">
            <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="País">
            <Input value={form.country} onChange={(e) => set("country", e.target.value)} />
          </Field>
          <Field label="Cidade">
            <Input value={form.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="Setor">
            <Input value={form.sector} onChange={(e) => set("sector", e.target.value)} />
          </Field>
          <Field label="Fonte / Source">
            <Input value={form.source} onChange={(e) => set("source", e.target.value)} />
          </Field>
          <Field label="Estágio">
            <Select value={form.stage} onValueChange={(v) => set("stage", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {stages?.map((s) => (
                  <SelectItem key={s.id} value={s.key}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Prioridade">
            <Select value={form.priority} onValueChange={(v) => set("priority", v as Priority)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Baixa</SelectItem>
                <SelectItem value="medium">Média</SelectItem>
                <SelectItem value="high">Alta</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Último contato">
            <Input type="date" value={form.last_contact_at} onChange={(e) => set("last_contact_at", e.target.value)} />
          </Field>
          <Field label="Próximo follow-up">
            <Input type="date" value={form.next_followup_at} onChange={(e) => set("next_followup_at", e.target.value)} />
          </Field>
          {isAdmin && (
            <Field label="Proprietário">
              <Select value={form.owner_id || "none"} onValueChange={(v) => set("owner_id", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Sem proprietário" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem proprietário</SelectItem>
                  {profiles?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <div className="sm:col-span-2">
            <Field label="Notas">
              <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="accent" onClick={handleSave} disabled={save.isPending}>
            {save.isPending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
