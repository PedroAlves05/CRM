import * as React from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  useDeal,
  useStages,
  useSaveDeal,
  useDeleteDeal,
  useEntityAudit,
  useMeetingsByDeal,
} from "@/hooks/queries";
import { MeetingsList } from "@/components/MeetingsList";
import { useAuth } from "@/hooks/useAuth";
import { AUDIT_ACTION_LABELS } from "@/lib/constants";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { DealForm } from "./DealForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type CloseKind = "fechado" | "desqualificado" | "perdido" | null;

export default function DealDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { data: deal, isLoading } = useDeal(id);
  const { data: stages = [] } = useStages("deal");
  const { data: dealMeetings = [] } = useMeetingsByDeal(id);
  const { data: audit = [] } = useEntityAudit("deals", id, isAdmin);
  const saveDeal = useSaveDeal();
  const deleteDeal = useDeleteDeal();

  const [editOpen, setEditOpen] = React.useState(false);
  const [closeKind, setCloseKind] = React.useState<CloseKind>(null);
  const [reason, setReason] = React.useState("");
  const [finalValue, setFinalValue] = React.useState("");

  const stageMap = React.useMemo(
    () => Object.fromEntries(stages.map((s) => [s.key, s])),
    [stages]
  );

  if (isLoading) return <p className="text-muted-foreground">Carregando…</p>;
  if (!deal) return <p className="text-muted-foreground">Negócio não encontrado.</p>;
  const c = deal.contact;

  function openClose(kind: CloseKind) {
    setCloseKind(kind);
    setReason("");
    setFinalValue(deal!.value?.toString() ?? "");
  }

  async function confirmClose() {
    if (!closeKind) return;
    try {
      const patch: any = {
        id: deal!.id,
        stage: closeKind,
        closed_at: new Date().toISOString(),
      };
      if (closeKind === "fechado") {
        patch.final_value = finalValue ? Number(finalValue) : deal!.value;
      } else if (closeKind === "perdido") {
        patch.lost_reason = reason;
      } else if (closeKind === "desqualificado") {
        patch.disqualification_reason = reason;
      }
      await saveDeal.mutateAsync(patch);
      toast.success("Negócio atualizado.");
      setCloseKind(null);
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  async function handleDelete() {
    if (!confirm("Excluir este negócio?")) return;
    try {
      await deleteDeal.mutateAsync(deal!.id);
      toast.success("Negócio excluído.");
      navigate("/deals");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  return (
    <div>
      <PageHeader
        title={deal.title}
        subtitle={c?.name ? `Contato: ${c.name}` : undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/deals")}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" /> Editar
            </Button>
            <Button variant="accent" onClick={() => openClose("fechado")}>
              <CheckCircle2 className="h-4 w-4" /> Fechar (Won)
            </Button>
            <Button variant="destructive" onClick={() => openClose("perdido")}>
              <XCircle className="h-4 w-4" /> Perdido
            </Button>
            <Button variant="destructive" onClick={() => openClose("desqualificado")}>
              Desqualificar
            </Button>
            {isAdmin && (
              <Button variant="ghost" onClick={handleDelete}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Deal */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Informações do negócio</CardTitle>
            <Badge color={stageMap[deal.stage]?.color}>{stageMap[deal.stage]?.label ?? deal.stage}</Badge>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
            <Info label="Valor" value={formatCurrency(deal.value)} />
            <Info label="Valor estimado" value={formatCurrency(deal.estimated_value)} />
            <Info label="Valor final" value={formatCurrency(deal.final_value)} />
            <Info label="Proprietário" value={deal.owner?.full_name} />
            <Info label="Reunião" value={formatDateTime(deal.meeting_at)} />
            <Info label="Fechado em" value={formatDate(deal.closed_at)} />
            {deal.lost_reason && (
              <div className="col-span-full rounded-md bg-danger/10 p-3">
                <p className="text-xs font-medium text-danger">Motivo da perda</p>
                <p className="text-sm">{deal.lost_reason}</p>
              </div>
            )}
            {deal.disqualification_reason && (
              <div className="col-span-full rounded-md bg-danger/10 p-3">
                <p className="text-xs font-medium text-danger">Motivo da desqualificação</p>
                <p className="text-sm">{deal.disqualification_reason}</p>
              </div>
            )}
            {deal.proposal_notes && (
              <div className="col-span-full">
                <p className="text-xs text-muted-foreground">Notas de proposta / status</p>
                <p className="whitespace-pre-wrap text-sm">{deal.proposal_notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contato relacionado */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Contato relacionado</CardTitle>
            {c && (
              <Link to={`/contacts/${c.id}`} className="text-sm text-accent hover:underline">
                Abrir
              </Link>
            )}
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {c ? (
              <>
                <Info label="Nome" value={c.name} />
                <Info label="Empresa" value={c.company_name} />
                <Info label="E-mail" value={c.email} />
                <Info label="Telefone" value={c.phone} />
                <Info label="País" value={c.country} />
                <Info label="Cidade" value={c.city} />
                <Info label="Setor" value={c.sector} />
              </>
            ) : (
              <p className="text-muted-foreground">Contato não disponível.</p>
            )}
          </CardContent>
        </Card>

        {/* Reuniões do negócio */}
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Reuniões</CardTitle></CardHeader>
          <CardContent>
            <MeetingsList meetings={dealMeetings} />
          </CardContent>
        </Card>

        {isAdmin && (
          <Card className="lg:col-span-3">
            <CardHeader><CardTitle>Histórico de atividades</CardTitle></CardHeader>
            <CardContent>
              {audit.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem registros.</p>
              ) : (
                <ul className="space-y-3">
                  {audit.map((a) => (
                    <li key={a.id} className="flex gap-3 text-sm">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                      <div>
                        <span className="font-medium text-[color:var(--color-text-dark)]">
                          {AUDIT_ACTION_LABELS[a.action] ?? a.action}
                        </span>
                        <span className="text-muted-foreground"> · {a.user?.full_name ?? "Sistema"} · {formatDateTime(a.created_at)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <DealForm open={editOpen} onOpenChange={setEditOpen} deal={deal} />

      <Dialog open={!!closeKind} onOpenChange={(v) => !v && setCloseKind(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {closeKind === "fechado" && "Fechar negócio (Won)"}
              {closeKind === "perdido" && "Marcar como perdido (Lost)"}
              {closeKind === "desqualificado" && "Desqualificar (Lost)"}
            </DialogTitle>
          </DialogHeader>
          {closeKind === "fechado" ? (
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Valor final (R$)</label>
              <input
                type="number"
                value={finalValue}
                onChange={(e) => setFinalValue(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Motivo</label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Descreva o motivo…" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseKind(null)}>Cancelar</Button>
            <Button
              variant={closeKind === "fechado" ? "accent" : "destructive"}
              onClick={confirmClose}
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-[color:var(--color-text-dark)]">{value || "—"}</p>
    </div>
  );
}
