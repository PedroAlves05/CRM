import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Plus, LayoutGrid, List, Search } from "lucide-react";
import { toast } from "sonner";
import { useDeals, useStages, useSaveDeal, useProfiles } from "@/hooks/queries";
import type { Deal } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { KanbanBoard } from "@/components/KanbanBoard";
import { DealForm } from "./DealForm";
import {
  DateRangeFilter,
  passesDateRange,
  type DateRangeState,
} from "@/components/DateRangeFilter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function DealsPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { data: deals = [], isLoading } = useDeals();
  const { data: stages = [] } = useStages("deal");
  const { data: profiles = [] } = useProfiles();
  const saveDeal = useSaveDeal();

  const [view, setView] = React.useState<"kanban" | "table">("kanban");
  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");
  const [ownerFilter, setOwnerFilter] = React.useState("all");
  const [dateRange, setDateRange] = React.useState<DateRangeState>({
    field: "created_at",
    from: "",
    to: "",
  });
  const [formOpen, setFormOpen] = React.useState(false);

  const stageMap = React.useMemo(
    () => Object.fromEntries(stages.map((s) => [s.key, s])),
    [stages]
  );

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    return deals.filter((d) => {
      if (stageFilter !== "all" && d.stage !== stageFilter) return false;
      if (ownerFilter !== "all" && d.owner_id !== ownerFilter) return false;
      if (!passesDateRange(d, dateRange)) return false;
      if (
        q &&
        ![d.title, d.contact?.name, d.contact?.company_name, d.contact?.city, d.contact?.sector]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q))
      )
        return false;
      return true;
    });
  }, [deals, search, stageFilter, ownerFilter, dateRange]);

  const totalValue = filtered.reduce((sum, d) => sum + (d.value ?? 0), 0);

  async function handleStageChange(id: string, stageKey: string) {
    try {
      const stage = stageMap[stageKey];
      const patch: Partial<Deal> = { id, stage: stageKey } as Partial<Deal>;
      if (stage?.is_won || stage?.is_lost) {
        (patch as any).closed_at = new Date().toISOString();
        if (stage.is_won) (patch as any).final_value = deals.find((d) => d.id === id)?.value ?? null;
      }
      await saveDeal.mutateAsync(patch);
      toast.success("Estágio atualizado.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  return (
    <div>
      <PageHeader
        title="Negócios"
        subtitle="Pipeline comercial e negociação"
        actions={
          <>
            <div className="flex rounded-lg border border-border bg-white p-0.5">
              <button className={`rounded-md p-1.5 ${view === "kanban" ? "bg-cream-alt" : ""}`} onClick={() => setView("kanban")}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button className={`rounded-md p-1.5 ${view === "table" ? "bg-cream-alt" : ""}`} onClick={() => setView("table")}>
                <List className="h-4 w-4" />
              </button>
            </div>
            <Button variant="accent" onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" /> Novo negócio
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar…" className="w-56 pl-8" />
        </div>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Estágio" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os estágios</SelectItem>
            {stages.map((s) => <SelectItem key={s.id} value={s.key}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {isAdmin && (
          <Select value={ownerFilter} onValueChange={setOwnerFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Proprietário" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos proprietários</SelectItem>
              {profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <DateRangeFilter
          fields={[
            { value: "created_at", label: "Criado em" },
            { value: "updated_at", label: "Atualizado em" },
            { value: "closed_at", label: "Fechado em" },
            { value: "meeting_at", label: "Data da reunião" },
          ]}
          value={dateRange}
          onChange={setDateRange}
        />
        <span className="ml-auto text-sm text-muted-foreground">
          {filtered.length} negócio(s) · <strong className="text-accent">{formatCurrency(totalValue)}</strong>
        </span>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : view === "kanban" ? (
        <KanbanBoard
          stages={stages}
          items={filtered}
          getId={(d) => d.id}
          getStage={(d) => d.stage}
          onStageChange={handleStageChange}
          renderCard={(d) => (
            <Card className="p-3 hover:shadow-md" onClick={() => navigate(`/deals/${d.id}`)}>
              <div className="font-medium text-[color:var(--color-text-dark)]">{d.title}</div>
              <p className="text-xs text-muted-foreground">{d.contact?.name ?? "—"}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-accent">{formatCurrency(d.value)}</span>
                <span className="text-xs text-muted-foreground">{d.owner?.full_name?.split(" ")[0] ?? "—"}</span>
              </div>
            </Card>
          )}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead>Contato</TableHead>
                <TableHead>Estágio</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead>Proprietário</TableHead>
                <TableHead>Fechado em</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => (
                <TableRow key={d.id} className="cursor-pointer" onClick={() => navigate(`/deals/${d.id}`)}>
                  <TableCell className="font-medium text-[color:var(--color-text-dark)]">{d.title}</TableCell>
                  <TableCell>{d.contact?.name ?? "—"}</TableCell>
                  <TableCell><Badge color={stageMap[d.stage]?.color}>{stageMap[d.stage]?.label ?? d.stage}</Badge></TableCell>
                  <TableCell className="text-accent">{formatCurrency(d.value)}</TableCell>
                  <TableCell>{d.owner?.full_name ?? "—"}</TableCell>
                  <TableCell>{formatDate(d.closed_at)}</TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">Nenhum negócio encontrado.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      <DealForm open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
