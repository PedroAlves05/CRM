import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Plus, LayoutGrid, List, Search } from "lucide-react";
import { toast } from "sonner";
import { useContacts, useStages, useSaveContact, useProfiles } from "@/hooks/queries";
import type { Contact } from "@/lib/types";
import { PRIORITY_COLORS, PRIORITY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { PageHeader } from "@/components/PageHeader";
import { KanbanBoard } from "@/components/KanbanBoard";
import { ContactForm } from "./ContactForm";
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

export default function ContactsPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { data: contacts = [], isLoading } = useContacts();
  const { data: stages = [] } = useStages("contact");
  const { data: profiles = [] } = useProfiles();
  const saveContact = useSaveContact();

  const [view, setView] = React.useState<"kanban" | "table">("kanban");
  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("all");
  const [ownerFilter, setOwnerFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [dateRange, setDateRange] = React.useState<DateRangeState>({
    field: "next_followup_at",
    from: "",
    to: "",
  });
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Contact | null>(null);

  const stageMap = React.useMemo(
    () => Object.fromEntries(stages.map((s) => [s.key, s])),
    [stages]
  );

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    return contacts.filter((c) => {
      if (stageFilter !== "all" && c.stage !== stageFilter) return false;
      if (ownerFilter !== "all" && c.owner_id !== ownerFilter) return false;
      if (priorityFilter !== "all" && c.priority !== priorityFilter) return false;
      if (!passesDateRange(c, dateRange)) return false;
      if (
        q &&
        ![c.name, c.company_name, c.email, c.city, c.sector, c.country]
          .filter(Boolean)
          .some((v) => v!.toLowerCase().includes(q))
      )
        return false;
      return true;
    });
  }, [contacts, search, stageFilter, ownerFilter, priorityFilter, dateRange]);

  async function handleStageChange(id: string, stageKey: string) {
    try {
      await saveContact.mutateAsync({ id, stage: stageKey });
      toast.success("Estágio atualizado.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao atualizar.");
    }
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  return (
    <div>
      <PageHeader
        title="Contatos"
        subtitle="Pipeline de prospecção e qualificação"
        actions={
          <>
            <div className="flex rounded-lg border border-border bg-white p-0.5">
              <button
                className={`rounded-md p-1.5 ${view === "kanban" ? "bg-cream-alt" : ""}`}
                onClick={() => setView("kanban")}
                title="Kanban"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                className={`rounded-md p-1.5 ${view === "table" ? "bg-cream-alt" : ""}`}
                onClick={() => setView("table")}
                title="Lista"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
            <Button variant="accent" onClick={openNew}>
              <Plus className="h-4 w-4" /> Novo contato
            </Button>
          </>
        }
      />

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar…"
            className="w-56 pl-8"
          />
        </div>
        <FilterSelect value={stageFilter} onChange={setStageFilter} placeholder="Estágio"
          options={[{ value: "all", label: "Todos os estágios" }, ...stages.map((s) => ({ value: s.key, label: s.label }))]} />
        {isAdmin && (
          <FilterSelect value={ownerFilter} onChange={setOwnerFilter} placeholder="Proprietário"
            options={[{ value: "all", label: "Todos proprietários" }, ...profiles.map((p) => ({ value: p.id, label: p.full_name ?? p.email }))]} />
        )}
        <FilterSelect value={priorityFilter} onChange={setPriorityFilter} placeholder="Prioridade"
          options={[{ value: "all", label: "Todas prioridades" }, { value: "high", label: "Alta" }, { value: "medium", label: "Média" }, { value: "low", label: "Baixa" }]} />
        <DateRangeFilter
          fields={[
            { value: "created_at", label: "Criado em" },
            { value: "updated_at", label: "Atualizado em" },
            { value: "last_contact_at", label: "Último contato" },
            { value: "next_followup_at", label: "Próximo follow-up" },
          ]}
          value={dateRange}
          onChange={setDateRange}
        />
        <span className="ml-auto text-sm text-muted-foreground">{filtered.length} contato(s)</span>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : view === "kanban" ? (
        <KanbanBoard
          stages={stages}
          items={filtered}
          getId={(c) => c.id}
          getStage={(c) => c.stage}
          onStageChange={handleStageChange}
          renderCard={(c) => (
            <Card className="p-3 hover:shadow-md" onClick={() => navigate(`/contacts/${c.id}`)}>
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium text-[color:var(--color-text-dark)]">{c.name}</span>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: PRIORITY_COLORS[c.priority] }} title={PRIORITY_LABELS[c.priority]} />
              </div>
              {c.company_name && <p className="text-xs text-muted-foreground">{c.company_name}</p>}
              {c.email && <p className="mt-1 truncate text-xs text-muted-foreground">{c.email}</p>}
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>{c.owner?.full_name?.split(" ")[0] ?? "—"}</span>
                {c.next_followup_at && <span>FU: {formatDate(c.next_followup_at)}</span>}
              </div>
            </Card>
          )}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Estágio</TableHead>
                <TableHead>Prioridade</TableHead>
                <TableHead>Proprietário</TableHead>
                <TableHead>Cidade</TableHead>
                <TableHead>Próx. follow-up</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate(`/contacts/${c.id}`)}>
                  <TableCell className="font-medium text-[color:var(--color-text-dark)]">{c.name}</TableCell>
                  <TableCell>{c.company_name ?? "—"}</TableCell>
                  <TableCell>
                    <Badge color={stageMap[c.stage]?.color}>{stageMap[c.stage]?.label ?? c.stage}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge color={PRIORITY_COLORS[c.priority]}>{PRIORITY_LABELS[c.priority]}</Badge>
                  </TableCell>
                  <TableCell>{c.owner?.full_name ?? "—"}</TableCell>
                  <TableCell>{c.city ?? "—"}</TableCell>
                  <TableCell>{formatDate(c.next_followup_at)}</TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    Nenhum contato encontrado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      <ContactForm open={formOpen} onOpenChange={setFormOpen} contact={editing} />
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-44"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
