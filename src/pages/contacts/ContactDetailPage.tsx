import * as React from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Briefcase,
  Ban,
  Trash2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  useContact,
  useDealsByContact,
  useStages,
  useSaveContact,
  useDeleteContact,
  useEntityAudit,
  useMeetingsByContact,
} from "@/hooks/queries";
import { MeetingsList } from "@/components/MeetingsList";
import { useAuth } from "@/hooks/useAuth";
import { AUDIT_ACTION_LABELS, PRIORITY_COLORS, PRIORITY_LABELS } from "@/lib/constants";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { ContactForm } from "./ContactForm";
import { DealForm } from "../deals/DealForm";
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

export default function ContactDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { data: contact, isLoading } = useContact(id);
  const { data: deals = [] } = useDealsByContact(id);
  const { data: contactMeetings = [] } = useMeetingsByContact(id);
  const { data: stages = [] } = useStages("contact");
  const { data: audit = [] } = useEntityAudit("contacts", id, isAdmin);
  const saveContact = useSaveContact();
  const deleteContact = useDeleteContact();

  const [editOpen, setEditOpen] = React.useState(false);
  const [dealOpen, setDealOpen] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const [discardReason, setDiscardReason] = React.useState("");

  const stageMap = React.useMemo(
    () => Object.fromEntries(stages.map((s) => [s.key, s])),
    [stages]
  );

  if (isLoading) return <p className="text-muted-foreground">Carregando…</p>;
  if (!contact) return <p className="text-muted-foreground">Contato não encontrado.</p>;

  const canCreateDeal = contact.stage === "interesse";

  async function handleDiscard() {
    try {
      await saveContact.mutateAsync({ id: contact!.id, stage: "descartado", discard_reason: discardReason });
      toast.success("Contato descartado.");
      setDiscardOpen(false);
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  async function handleDelete() {
    if (!confirm("Excluir este contato? Esta ação não pode ser desfeita.")) return;
    try {
      await deleteContact.mutateAsync(contact!.id);
      toast.success("Contato excluído.");
      navigate("/contacts");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  return (
    <div>
      <PageHeader
        title={contact.name}
        subtitle={contact.company_name ?? undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/contacts")}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" /> Editar
            </Button>
            <Button
              variant="accent"
              onClick={() => setDealOpen(true)}
              disabled={!canCreateDeal}
              title={canCreateDeal ? "Criar negócio" : "Disponível quando o contato estiver em 'Interesse sinalizado'"}
            >
              <Briefcase className="h-4 w-4" /> Criar negócio
            </Button>
            {contact.stage !== "descartado" && (
              <Button variant="destructive" onClick={() => setDiscardOpen(true)}>
                <Ban className="h-4 w-4" /> Descartar
              </Button>
            )}
            {isAdmin && (
              <Button variant="ghost" onClick={handleDelete}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Informações */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Informações do contato</CardTitle>
            <Badge color={stageMap[contact.stage]?.color}>
              {stageMap[contact.stage]?.label ?? contact.stage}
            </Badge>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
            <Info label="E-mail" value={contact.email} />
            <Info label="Telefone" value={contact.phone} />
            <Info label="Empresa" value={contact.company_name} />
            <Info label="Setor" value={contact.sector} />
            <Info label="País" value={contact.country} />
            <Info label="Cidade" value={contact.city} />
            <Info label="Fonte" value={contact.source} />
            <Info label="Proprietário" value={contact.owner?.full_name} />
            <div>
              <p className="text-xs text-muted-foreground">Prioridade</p>
              <Badge color={PRIORITY_COLORS[contact.priority]}>{PRIORITY_LABELS[contact.priority]}</Badge>
            </div>
            <Info label="Último contato" value={formatDate(contact.last_contact_at)} />
            <Info label="Próximo follow-up" value={formatDate(contact.next_followup_at)} />
            <Info label="Criado em" value={formatDate(contact.created_at)} />
            {contact.discard_reason && (
              <div className="col-span-full rounded-md bg-danger/10 p-3">
                <p className="text-xs font-medium text-danger">Motivo de descarte</p>
                <p className="text-sm text-[color:var(--color-text-body)]">{contact.discard_reason}</p>
              </div>
            )}
            {contact.notes && (
              <div className="col-span-full">
                <p className="text-xs text-muted-foreground">Notas</p>
                <p className="whitespace-pre-wrap text-sm text-[color:var(--color-text-body)]">{contact.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Negócios relacionados */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Negócios</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setDealOpen(true)} disabled={!canCreateDeal}>
              <Plus className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {deals.length === 0 && <p className="text-sm text-muted-foreground">Nenhum negócio ainda.</p>}
            {deals.map((d) => (
              <Link
                key={d.id}
                to={`/deals/${d.id}`}
                className="block rounded-md border border-border p-3 hover:bg-cream-alt"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[color:var(--color-text-dark)]">{d.title}</span>
                  <span className="text-sm text-accent">{formatCurrency(d.value)}</span>
                </div>
                <p className="text-xs text-muted-foreground">{d.stage}</p>
              </Link>
            ))}
          </CardContent>
        </Card>

        {/* Reuniões do contato */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Reuniões</CardTitle>
          </CardHeader>
          <CardContent>
            <MeetingsList meetings={contactMeetings} />
          </CardContent>
        </Card>

        {/* Histórico / timeline (admin) */}
        {isAdmin && (
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Histórico de atividades</CardTitle>
            </CardHeader>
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
                        <span className="text-muted-foreground">
                          {" "}· {a.user?.full_name ?? "Sistema"} · {formatDateTime(a.created_at)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <ContactForm open={editOpen} onOpenChange={setEditOpen} contact={contact} />
      <DealForm
        open={dealOpen}
        onOpenChange={setDealOpen}
        lockedContactId={contact.id}
        defaultOwnerId={contact.owner_id}
      />

      <Dialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Descartar contato</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Informe o motivo do descarte (sem fit / out).</p>
            <Textarea value={discardReason} onChange={(e) => setDiscardReason(e.target.value)} placeholder="Motivo…" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDiscardOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDiscard}>Confirmar descarte</Button>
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
