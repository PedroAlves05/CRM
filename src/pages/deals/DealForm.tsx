import * as React from "react";
import { toast } from "sonner";
import type { Deal } from "@/lib/types";
import { useSaveDeal, useStages, useProfiles, useContacts } from "@/hooks/queries";
import { useAuth } from "@/hooks/useAuth";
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
  deal?: Deal | null;
  /** Pré-seleciona o contato (ex.: criar deal a partir de um contato). */
  lockedContactId?: string;
  defaultOwnerId?: string | null;
}

export function DealForm({ open, onOpenChange, deal, lockedContactId, defaultOwnerId }: Props) {
  const { profile, isAdmin } = useAuth();
  const { data: stages } = useStages("deal");
  const { data: profiles } = useProfiles();
  const { data: contacts } = useContacts();
  const save = useSaveDeal();

  const [form, setForm] = React.useState({
    title: "",
    contact_id: "",
    value: "",
    estimated_value: "",
    stage: "oportunidade",
    owner_id: "",
    proposal_notes: "",
    meeting_notes: "",
  });

  React.useEffect(() => {
    if (!open) return;
    if (deal) {
      setForm({
        title: deal.title ?? "",
        contact_id: deal.contact_id ?? "",
        value: deal.value?.toString() ?? "",
        estimated_value: deal.estimated_value?.toString() ?? "",
        stage: deal.stage ?? "oportunidade",
        owner_id: deal.owner_id ?? "",
        proposal_notes: deal.proposal_notes ?? "",
        meeting_notes: deal.meeting_notes ?? "",
      });
    } else {
      setForm({
        title: "",
        contact_id: lockedContactId ?? "",
        value: "",
        estimated_value: "",
        stage: "oportunidade",
        owner_id: defaultOwnerId ?? profile?.id ?? "",
        proposal_notes: "",
        meeting_notes: "",
      });
    }
  }, [open, deal, lockedContactId, defaultOwnerId, profile]);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave() {
    if (!form.title.trim()) return toast.error("Informe o título do negócio.");
    if (!form.contact_id) return toast.error("Selecione o contato relacionado.");
    try {
      await save.mutateAsync({
        id: deal?.id,
        title: form.title.trim(),
        contact_id: form.contact_id,
        value: form.value ? Number(form.value) : null,
        estimated_value: form.estimated_value ? Number(form.estimated_value) : null,
        stage: form.stage,
        owner_id: form.owner_id || null,
        proposal_notes: form.proposal_notes || null,
        meeting_notes: form.meeting_notes || null,
      } as Partial<Deal>);
      toast.success(deal ? "Negócio atualizado." : "Negócio criado.");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao salvar negócio.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{deal ? "Editar negócio" : "Novo negócio"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Título *</Label>
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Contato *</Label>
            <Select
              value={form.contact_id}
              onValueChange={(v) => set("contact_id", v)}
              disabled={!!lockedContactId}
            >
              <SelectTrigger><SelectValue placeholder="Selecione um contato" /></SelectTrigger>
              <SelectContent>
                {contacts?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}{c.company_name ? ` · ${c.company_name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Valor (R$)</Label>
            <Input type="number" value={form.value} onChange={(e) => set("value", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Valor estimado (R$)</Label>
            <Input type="number" value={form.estimated_value} onChange={(e) => set("estimated_value", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Estágio</Label>
            <Select value={form.stage} onValueChange={(v) => set("stage", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {stages?.map((s) => <SelectItem key={s.id} value={s.key}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {isAdmin && (
            <div className="space-y-1.5">
              <Label>Proprietário</Label>
              <Select value={form.owner_id || "none"} onValueChange={(v) => set("owner_id", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Sem proprietário" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem proprietário</SelectItem>
                  {profiles?.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Notas de proposta / status</Label>
            <Textarea value={form.proposal_notes} onChange={(e) => set("proposal_notes", e.target.value)} />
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
