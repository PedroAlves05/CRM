import * as React from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  Download,
  ListChecks,
  Columns3,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { CONTACT_IMPORT_FIELDS } from "@/lib/constants";
import { useProfiles, useImportBatches } from "@/hooks/queries";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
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

type Row = Record<string, any>;

const IMPORT_GUIDE_ROWS: { col: string; required: boolean; note: string }[] = [
  { col: "Nome", required: true, note: "Nome do contato/pessoa" },
  { col: "Nome da Empresa", required: false, note: "Razão social ou nome fantasia" },
  { col: "E-mail", required: false, note: "Usado na detecção de duplicados" },
  { col: "Telefone", required: false, note: "Usado na detecção de duplicados" },
  { col: "País", required: false, note: "Ex.: Brasil" },
  { col: "Cidade", required: false, note: "Ex.: São Paulo" },
  { col: "Setor", required: false, note: "Segmento/indústria" },
  { col: "Fonte / Source", required: false, note: "Origem do lead (ex.: Indicação, LinkedIn)" },
  { col: "Prioridade", required: false, note: "low, medium ou high" },
  { col: "Notas", required: false, note: "Observações livres" },
];

export default function ImportPage() {
  const qc = useQueryClient();
  const { profile, isAdmin } = useAuth();
  const { data: profiles = [] } = useProfiles();
  const { data: history = [] } = useImportBatches();

  const [fileName, setFileName] = React.useState("");
  const [columns, setColumns] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<Row[]>([]);
  const [mapping, setMapping] = React.useState<Record<string, string>>({});
  const [ownerId, setOwnerId] = React.useState<string>("none");
  // Chaves (e-mail/telefone) que já existem na base — checagem GLOBAL via RPC
  // SECURITY DEFINER. Guardamos por chave se ela pertence ao próprio usuário
  // (true) ou a outro (false) — sem revelar quem é o outro dono.
  const [dbKeys, setDbKeys] = React.useState<{
    emails: Map<string, boolean>;
    phones: Map<string, boolean>;
  }>({ emails: new Map(), phones: new Map() });
  const [importing, setImporting] = React.useState(false);
  const [result, setResult] = React.useState<null | {
    created: number;
    duplicates: number;
    errors: number;
    errorDetails: { row: number; message: string }[];
  }>(null);

  // Gera um modelo .xlsx com as colunas esperadas + 1 linha de exemplo.
  // Usamos XLSX (não CSV) porque o Excel em pt-BR usa ";" como separador e
  // abriria um CSV vírgula-separado todo em uma coluna só. O .xlsx abre
  // corretamente em colunas tanto no Excel quanto no Google Sheets.
  function downloadTemplate() {
    const headers = CONTACT_IMPORT_FIELDS.map((f) => f.label);
    const example = [
      "Maria Silva",
      "Empresa Exemplo Ltda",
      "maria@exemplo.com",
      "+55 11 91234-5678",
      "Brasil",
      "São Paulo",
      "Tecnologia",
      "Indicação",
      "medium",
      "Contato inicial via evento",
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, example]);
    // Largura confortável para todas as colunas
    ws["!cols"] = headers.map(() => ({ wch: 22 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Contatos");
    XLSX.writeFile(wb, "modelo-importacao-contatos.xlsx");
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target?.result, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Row>(ws, { defval: "" });
        if (json.length === 0) {
          toast.error("Planilha vazia.");
          return;
        }
        const cols = Object.keys(json[0]);
        setColumns(cols);
        setRows(json);
        // auto-mapeamento por nome de coluna
        const autoMap: Record<string, string> = {};
        for (const field of CONTACT_IMPORT_FIELDS) {
          const found = cols.find(
            (c) =>
              c.toLowerCase().includes(field.label.toLowerCase().split(" ")[0]) ||
              c.toLowerCase() === field.key
          );
          if (found) autoMap[field.key] = found;
        }
        setMapping(autoMap);
        toast.success(`${json.length} linha(s) lida(s).`);
      } catch {
        toast.error("Não foi possível ler o arquivo.");
      }
    };
    reader.readAsBinaryString(file);
  }

  // Chaves candidatas (e-mails/telefones) extraídas do arquivo, normalizadas.
  const candidateKeys = React.useMemo(() => {
    const emails: string[] = [];
    const phones: string[] = [];
    for (const row of rows) {
      if (mapping.email) {
        const e = String(row[mapping.email] ?? "").trim().toLowerCase();
        if (e) emails.push(e);
      }
      if (mapping.phone) {
        const p = String(row[mapping.phone] ?? "").replace(/\D/g, "");
        if (p) phones.push(p);
      }
    }
    return { emails: [...new Set(emails)], phones: [...new Set(phones)] };
  }, [rows, mapping]);

  // Consulta GLOBAL de duplicados via RPC (SECURITY DEFINER). Retorna apenas
  // quais e-mails/telefones já existem, sem expor os contatos de ninguém —
  // por isso funciona também para o comercial.
  React.useEffect(() => {
    if (!rows.length) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("existing_contact_keys", {
        p_emails: candidateKeys.emails,
        p_phones: candidateKeys.phones,
      });
      if (cancelled) return;
      if (error) {
        console.error("[import] dedup RPC:", error.message);
        return;
      }
      const emails = new Map<string, boolean>();
      const phones = new Map<string, boolean>();
      for (const r of (data ?? []) as { kind: string; value: string; owned_by_me: boolean }[]) {
        if (r.kind === "email") emails.set(r.value, !!r.owned_by_me);
        else phones.set(r.value, !!r.owned_by_me);
      }
      setDbKeys({ emails, phones });
    })();
    return () => {
      cancelled = true;
    };
  }, [candidateKeys, rows.length]);

  // Pré-visualização com detecção de duplicados (e-mail/telefone)
  const preview = React.useMemo(() => {
    const seenEmails = new Set<string>();
    const seenPhones = new Set<string>();

    return rows.map((row, idx) => {
      const mapped: Row = {};
      for (const [field, col] of Object.entries(mapping)) {
        if (col) mapped[field] = String(row[col] ?? "").trim();
      }
      const email = mapped.email?.toLowerCase();
      const phone = mapped.phone?.replace(/\D/g, "");
      let status: "ok" | "duplicate" | "error" = "ok";
      let message = "";

      const inDb = (email && dbKeys.emails.has(email)) || (phone && dbKeys.phones.has(phone));
      const inFile = (email && seenEmails.has(email)) || (phone && seenPhones.has(phone));
      // "Meu" se qualquer chave que casou pertence ao próprio usuário.
      const isMine =
        (email && dbKeys.emails.get(email) === true) ||
        (phone && dbKeys.phones.get(phone) === true);

      if (!mapped.name) {
        status = "error";
        message = "Sem nome";
      } else if (inDb) {
        status = "duplicate";
        message = isMine ? "Já existe na sua base" : "Já cadastrado por outro usuário";
      } else if (inFile) {
        status = "duplicate";
        message = "Repetido na planilha";
      }
      if (email) seenEmails.add(email);
      if (phone) seenPhones.add(phone);
      return { idx, mapped, status, message };
    });
  }, [rows, mapping, dbKeys]);

  const counts = React.useMemo(
    () => ({
      ok: preview.filter((p) => p.status === "ok").length,
      duplicate: preview.filter((p) => p.status === "duplicate").length,
      error: preview.filter((p) => p.status === "error").length,
    }),
    [preview]
  );

  async function handleImport() {
    setImporting(true);
    // Admin pode escolher o proprietário (ou deixar sem dono); o comercial
    // importa sempre para si mesmo (exigido pela RLS).
    const effectiveOwner = isAdmin ? (ownerId === "none" ? null : ownerId) : profile?.id ?? null;
    const toInsert = preview
      .filter((p) => p.status === "ok")
      .map((p) => ({
        name: p.mapped.name,
        company_name: p.mapped.company_name || null,
        email: p.mapped.email || null,
        phone: p.mapped.phone || null,
        country: p.mapped.country || null,
        city: p.mapped.city || null,
        sector: p.mapped.sector || null,
        source: p.mapped.source || null,
        notes: p.mapped.notes || null,
        priority: ["low", "medium", "high"].includes(p.mapped.priority) ? p.mapped.priority : "medium",
        stage: "oportunidade",
        owner_id: effectiveOwner,
      }));

    const errorDetails = preview
      .filter((p) => p.status === "error")
      .map((p) => ({ row: p.idx + 2, message: p.message }));

    let created = 0;
    try {
      if (toInsert.length > 0) {
        const { data, error } = await supabase.from("contacts").insert(toInsert).select("id");
        if (error) throw error;
        created = data?.length ?? 0;
      }
      await supabase.from("import_batches").insert({
        file_name: fileName,
        imported_by: profile?.id ?? null,
        rows_processed: rows.length,
        contacts_created: created,
        duplicates_skipped: counts.duplicate,
        errors_count: counts.error,
        error_details: errorDetails,
      });
      setResult({
        created,
        duplicates: counts.duplicate,
        errors: counts.error,
        errorDetails,
      });
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["import_batches"] });
      toast.success(`${created} contato(s) importado(s).`);
    } catch (e: any) {
      toast.error(e.message ?? "Erro na importação.");
    } finally {
      setImporting(false);
    }
  }

  function reset() {
    setFileName("");
    setColumns([]);
    setRows([]);
    setMapping({});
    setResult(null);
  }

  return (
    <div>
      <PageHeader title="Importar Contatos" subtitle="Importação via CSV ou XLSX (Google Sheets)" />

      {!rows.length && !result && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Área de upload */}
          <Card className="lg:col-span-1">
            <CardContent className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
              <FileSpreadsheet className="h-10 w-10 text-primary" />
              <p className="text-sm text-muted-foreground">
                Selecione um arquivo <strong>.csv</strong> ou <strong>.xlsx</strong>
              </p>
              <label>
                <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
                <Button variant="accent" asChild>
                  <span><Upload className="h-4 w-4" /> Selecionar arquivo</span>
                </Button>
              </label>
              <Button variant="outline" onClick={downloadTemplate}>
                <Download className="h-4 w-4" /> Baixar modelo XLSX
              </Button>
              <p className="max-w-[220px] text-xs text-muted-foreground">
                Dica: preencha o modelo no Excel ou Google Sheets e importe de volta —
                as colunas já vêm no formato certo.
              </p>
            </CardContent>
          </Card>

          {/* Guia de importação */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Como importar seus contatos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 text-sm text-[color:var(--color-text-body)]">
              {/* Passo a passo */}
              <div>
                <div className="mb-2 flex items-center gap-2 font-semibold text-[color:var(--color-text-dark)]">
                  <ListChecks className="h-4 w-4 text-accent" /> Passo a passo
                </div>
                <ol className="ml-1 list-inside list-decimal space-y-1">
                  <li>Baixe o <strong>modelo XLSX</strong> (botão ao lado) ou use sua própria planilha.</li>
                  <li>A <strong>primeira linha</strong> deve conter os títulos das colunas (cabeçalho).</li>
                  <li>Preencha uma linha por contato. Salve/exporte como <strong>CSV</strong> ou <strong>XLSX</strong>.</li>
                  <li>Clique em <strong>Selecionar arquivo</strong> e confira o <strong>mapeamento</strong> das colunas.</li>
                  <li>Escolha o <strong>proprietário</strong> e revise a <strong>prévia</strong> antes de confirmar.</li>
                </ol>
              </div>

              {/* Colunas */}
              <div>
                <div className="mb-2 flex items-center gap-2 font-semibold text-[color:var(--color-text-dark)]">
                  <Columns3 className="h-4 w-4 text-accent" /> Colunas reconhecidas
                </div>
                <p className="mb-2 text-muted-foreground">
                  Só o <strong>Nome</strong> é obrigatório. As demais são opcionais — se faltar alguma,
                  deixe em branco ou escolha “Ignorar” no mapeamento. Os nomes não precisam ser
                  idênticos: o sistema tenta reconhecer automaticamente e você ajusta o que for preciso.
                </p>
                <div className="overflow-hidden rounded-md border border-border">
                  <table className="w-full text-xs">
                    <thead className="bg-cream-alt/60 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-1.5 text-left font-semibold">Coluna</th>
                        <th className="px-3 py-1.5 text-left font-semibold">Obrigatória?</th>
                        <th className="px-3 py-1.5 text-left font-semibold">Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {IMPORT_GUIDE_ROWS.map((r) => (
                        <tr key={r.col} className="border-t border-border">
                          <td className="px-3 py-1.5 font-medium text-[color:var(--color-text-dark)]">{r.col}</td>
                          <td className="px-3 py-1.5">
                            {r.required ? (
                              <span className="font-medium text-danger">Sim</span>
                            ) : (
                              <span className="text-muted-foreground">Não</span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 text-muted-foreground">{r.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Regras */}
              <div>
                <div className="mb-2 flex items-center gap-2 font-semibold text-[color:var(--color-text-dark)]">
                  <ShieldCheck className="h-4 w-4 text-accent" /> Boas práticas e regras
                </div>
                <ul className="ml-1 list-inside list-disc space-y-1 text-muted-foreground">
                  <li>
                    <strong>Duplicados:</strong> contatos com o mesmo e-mail ou telefone já
                    existente na base <strong>(em toda a empresa)</strong> — ou repetidos dentro do
                    próprio arquivo — são <strong>ignorados</strong> automaticamente. A checagem não
                    revela de quem é o contato existente.
                  </li>
                  <li>
                    <strong>Prioridade:</strong> use exatamente <code>low</code>, <code>medium</code> ou
                    <code> high</code>. Qualquer outro valor vira <code>medium</code>.
                  </li>
                  <li>
                    Todos os contatos entram no estágio <strong>“Oportunidade (nunca feito contato)”</strong>.
                  </li>
                  <li>
                    Telefone de preferência com DDI/DDD (ex.: <code>+55 11 91234-5678</code>) para a
                    detecção de duplicados funcionar melhor.
                  </li>
                  <li>Evite células mescladas, linhas em branco no meio e mais de uma aba com dados.</li>
                  <li>
                    <strong>Excel em português + CSV:</strong> o Excel pt-BR separa colunas por
                    <code> ; </code>. Se for salvar como CSV, use “CSV UTF-8” — ou, mais simples,
                    salve como <strong>.xlsx</strong> para evitar problemas de separador.
                  </li>
                  <li>Arquivos grandes: a prévia mostra as 100 primeiras linhas, mas <strong>todas</strong> são importadas.</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {rows.length > 0 && !result && (
        <div className="space-y-5">
          {/* Mapeamento */}
          <Card>
            <CardHeader>
              <CardTitle>Mapeamento de colunas · {fileName}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CONTACT_IMPORT_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label>{field.label}</Label>
                  <Select
                    value={mapping[field.key] || "none"}
                    onValueChange={(v) =>
                      setMapping((m) => ({ ...m, [field.key]: v === "none" ? "" : v }))
                    }
                  >
                    <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Ignorar —</SelectItem>
                      {columns.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>Atribuir a (proprietário)</Label>
                {isAdmin ? (
                  <Select value={ownerId} onValueChange={setOwnerId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem proprietário</SelectItem>
                      {profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="rounded-md border border-border bg-cream-alt/40 px-3 py-2 text-sm text-muted-foreground">
                    Os contatos serão atribuídos a <strong>você</strong>.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Preview */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Pré-visualização</CardTitle>
              <div className="flex gap-2 text-sm">
                <span className="text-accent">{counts.ok} novos</span>
                <span className="text-gold">{counts.duplicate} duplicados</span>
                <span className="text-danger">{counts.error} erros</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="max-h-80 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>E-mail</TableHead>
                      <TableHead>Telefone</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.slice(0, 100).map((p) => (
                      <TableRow key={p.idx}>
                        <TableCell>{p.idx + 2}</TableCell>
                        <TableCell>{p.mapped.name || "—"}</TableCell>
                        <TableCell>{p.mapped.email || "—"}</TableCell>
                        <TableCell>{p.mapped.phone || "—"}</TableCell>
                        <TableCell>
                          {p.status === "ok" && <span className="text-accent">Novo</span>}
                          {p.status === "duplicate" && (
                            <span
                              className={
                                p.message === "Já cadastrado por outro usuário"
                                  ? "font-medium text-danger"
                                  : "text-gold"
                              }
                            >
                              {p.message || "Duplicado"}
                            </span>
                          )}
                          {p.status === "error" && <span className="text-danger">{p.message}</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" onClick={reset}>Cancelar</Button>
                <Button variant="accent" onClick={handleImport} disabled={importing || counts.ok === 0}>
                  {importing ? "Importando…" : `Importar ${counts.ok} contato(s)`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {result && (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-10">
            <CheckCircle2 className="h-12 w-12 text-accent" />
            <h2 className="text-xl font-semibold text-[color:var(--color-text-dark)]">Importação concluída</h2>
            <div className="flex gap-8 text-center">
              <Stat label="Criados" value={result.created} color="var(--color-accent)" />
              <Stat label="Duplicados" value={result.duplicates} color="var(--color-gold)" />
              <Stat label="Erros" value={result.errors} color="var(--color-red)" />
            </div>
            <Button variant="outline" onClick={reset}>Nova importação</Button>
          </CardContent>
        </Card>
      )}

      {/* Histórico */}
      <Card className="mt-6">
        <CardHeader><CardTitle>Histórico de importações</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Arquivo</TableHead>
                <TableHead>Por</TableHead>
                <TableHead>Processadas</TableHead>
                <TableHead>Criados</TableHead>
                <TableHead>Duplicados</TableHead>
                <TableHead>Erros</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>{formatDateTime(b.created_at)}</TableCell>
                  <TableCell>{b.file_name}</TableCell>
                  <TableCell>{b.importer?.full_name ?? "—"}</TableCell>
                  <TableCell>{b.rows_processed}</TableCell>
                  <TableCell className="text-accent">{b.contacts_created}</TableCell>
                  <TableCell className="text-gold">{b.duplicates_skipped}</TableCell>
                  <TableCell className="text-danger">{b.errors_count}</TableCell>
                </TableRow>
              ))}
              {history.length === 0 && (
                <TableRow><TableCell colSpan={7} className="py-6 text-center text-muted-foreground">Nenhuma importação ainda.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="text-3xl font-bold" style={{ color }}>{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}
