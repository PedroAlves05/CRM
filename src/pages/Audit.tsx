import * as React from "react";
import { useAuditLogs } from "@/hooks/queries";
import { AUDIT_ACTION_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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

const ENTITY_LABELS: Record<string, string> = {
  contacts: "Contato",
  deals: "Negócio",
  meetings: "Reunião",
  users: "Usuário",
  import_batches: "Importação",
};

export default function AuditPage() {
  const { data: logs = [], isLoading } = useAuditLogs();
  const [search, setSearch] = React.useState("");
  const [entity, setEntity] = React.useState("all");

  const filtered = logs.filter((l) => {
    if (entity !== "all" && l.entity !== entity) return false;
    if (search) {
      const q = search.toLowerCase();
      const text = `${AUDIT_ACTION_LABELS[l.action] ?? l.action} ${l.user?.full_name ?? ""} ${l.user?.email ?? ""}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  return (
    <div>
      <PageHeader title="Log de Auditoria" subtitle="Registro de ações importantes no CRM" />

      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar ação/usuário…" className="w-64" />
        <Select value={entity} onValueChange={setEntity}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Entidade" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as entidades</SelectItem>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="ml-auto self-center text-sm text-muted-foreground">{filtered.length} registro(s)</span>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data/Hora</TableHead>
              <TableHead>Usuário</TableHead>
              <TableHead>Ação</TableHead>
              <TableHead>Entidade</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Carregando…</TableCell></TableRow>
            ) : filtered.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap">{formatDateTime(l.created_at)}</TableCell>
                <TableCell>{l.user?.full_name ?? l.user?.email ?? "Sistema"}</TableCell>
                <TableCell><Badge>{AUDIT_ACTION_LABELS[l.action] ?? l.action}</Badge></TableCell>
                <TableCell>{ENTITY_LABELS[l.entity] ?? l.entity}</TableCell>
              </TableRow>
            ))}
            {!isLoading && filtered.length === 0 && (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Nenhum registro.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
