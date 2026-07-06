import * as React from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { useStages, useSaveStage, useDeleteStage } from "@/hooks/queries";
import type { PipelineStage } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function StageEditor({ pipeline, title }: { pipeline: "contact" | "deal"; title: string }) {
  const { data: stages = [] } = useStages(pipeline);
  const save = useSaveStage();
  const del = useDeleteStage();
  const [newLabel, setNewLabel] = React.useState("");

  async function updateField(s: PipelineStage, patch: Partial<PipelineStage>) {
    try {
      await save.mutateAsync({ id: s.id, ...patch });
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  async function addStage() {
    if (!newLabel.trim()) return;
    const key = newLabel
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    try {
      await save.mutateAsync({
        pipeline,
        key,
        label: newLabel.trim(),
        position: (stages.at(-1)?.position ?? 0) + 1,
        color: "#1A5C5E",
        is_won: false,
        is_lost: false,
      });
      setNewLabel("");
      toast.success("Estágio adicionado.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro (chave duplicada?).");
    }
  }

  async function remove(s: PipelineStage) {
    if (!confirm(`Excluir o estágio "${s.label}"? Registros nesse estágio podem ficar órfãos.`)) return;
    try {
      await del.mutateAsync(s.id);
      toast.success("Estágio removido.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {stages.map((s) => (
          <div key={s.id} className="flex items-center gap-2 rounded-md border border-border p-2">
            <GripVertical className="h-4 w-4 text-muted-foreground" />
            <input
              type="color"
              value={s.color}
              onChange={(e) => updateField(s, { color: e.target.value })}
              className="h-7 w-9 cursor-pointer rounded border border-border"
            />
            <Input
              defaultValue={s.label}
              onBlur={(e) => e.target.value !== s.label && updateField(s, { label: e.target.value })}
              className="flex-1"
            />
            <Input
              type="number"
              defaultValue={s.position}
              onBlur={(e) => Number(e.target.value) !== s.position && updateField(s, { position: Number(e.target.value) })}
              className="w-16"
              title="Posição"
            />
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              <input type="checkbox" checked={s.is_won} onChange={(e) => updateField(s, { is_won: e.target.checked })} /> Won
            </label>
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              <input type="checkbox" checked={s.is_lost} onChange={(e) => updateField(s, { is_lost: e.target.checked })} /> Lost
            </label>
            <Button size="icon" variant="ghost" onClick={() => remove(s)}>
              <Trash2 className="h-4 w-4 text-danger" />
            </Button>
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <Input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Novo estágio…"
          />
          <Button variant="accent" onClick={addStage}><Plus className="h-4 w-4" /> Adicionar</Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function StagesTab() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <StageEditor pipeline="contact" title="Pipeline de Contatos" />
      <StageEditor pipeline="deal" title="Pipeline de Negócios" />
    </div>
  );
}
