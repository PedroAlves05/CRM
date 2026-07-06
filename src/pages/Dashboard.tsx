import * as React from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Briefcase,
  CalendarClock,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  isToday,
  isThisWeek,
  isBefore,
  parseISO,
  startOfDay,
} from "date-fns";
import { useContacts, useDeals, useMeetings, useStages, useProfiles } from "@/hooks/queries";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function DashboardPage() {
  const { isAdmin, profile } = useAuth();
  const { data: allContacts = [] } = useContacts();
  const { data: allDeals = [] } = useDeals();
  const { data: allMeetings = [] } = useMeetings();
  const { data: contactStages = [] } = useStages("contact");
  const { data: dealStages = [] } = useStages("deal");
  const { data: profiles = [] } = useProfiles();

  // Filtro por usuário — disponível apenas para admin. Comerciais já recebem
  // somente os próprios dados via RLS, então o filtro não se aplica a eles.
  const [ownerFilter, setOwnerFilter] = React.useState("all");
  const applyOwner = isAdmin && ownerFilter !== "all";
  const contacts = React.useMemo(
    () => (applyOwner ? allContacts.filter((c) => c.owner_id === ownerFilter) : allContacts),
    [allContacts, applyOwner, ownerFilter]
  );
  const deals = React.useMemo(
    () => (applyOwner ? allDeals.filter((d) => d.owner_id === ownerFilter) : allDeals),
    [allDeals, applyOwner, ownerFilter]
  );
  const meetings = React.useMemo(
    () => (applyOwner ? allMeetings.filter((m) => m.owner_id === ownerFilter) : allMeetings),
    [allMeetings, applyOwner, ownerFilter]
  );

  const today = startOfDay(new Date());

  const wonStages = new Set(dealStages.filter((s) => s.is_won).map((s) => s.key));
  const lostStages = new Set(dealStages.filter((s) => s.is_lost).map((s) => s.key));

  const wonDeals = deals.filter((d) => wonStages.has(d.stage));
  const lostDeals = deals.filter((d) => lostStages.has(d.stage));
  // Números do Postgres (numeric) podem vir como string — normalizamos.
  const num = (v: unknown) => Number(v) || 0;
  const dealAmount = (d: (typeof deals)[number]) =>
    num(d.value) || num(d.final_value) || num(d.estimated_value);
  const totalValue = deals.reduce((s, d) => s + dealAmount(d), 0);
  const wonValue = wonDeals.reduce((s, d) => s + (num(d.final_value) || num(d.value)), 0);

  const discarded = contacts.filter((c) => c.stage === "descartado").length;

  const upcomingMeetings = meetings.filter(
    (m) => m.status === "scheduled" && !isBefore(parseISO(m.meeting_date), today)
  );
  const todayMeetings = meetings.filter((m) => isToday(parseISO(m.meeting_date)));
  const weekMeetings = meetings.filter((m) =>
    isThisWeek(parseISO(m.meeting_date), { weekStartsOn: 1 })
  );

  const followups = contacts.filter((c) => c.next_followup_at);
  const overdueFollowups = followups.filter(
    (c) => isBefore(parseISO(c.next_followup_at!), today) && c.stage !== "descartado"
  );

  // Remove o trecho entre parênteses do rótulo (ex.: "Oportunidade (nunca…)" -> "Oportunidade")
  const shortLabel = (label: string) => label.replace(/\s*\(.*?\)\s*/g, "").trim();
  const contactByStage = contactStages.map((s) => ({
    name: shortLabel(s.label),
    value: contacts.filter((c) => c.stage === s.key).length,
    color: s.color,
  }));
  const dealByStage = dealStages.map((s) => ({
    name: shortLabel(s.label),
    value: deals.filter((d) => d.stage === s.key).length,
    color: s.color,
  }));

  return (
    <div>
      <PageHeader
        title={isAdmin ? "Dashboard — Empresa" : "Meu Dashboard"}
        subtitle={
          isAdmin
            ? "Visão geral de toda a operação comercial"
            : `Olá, ${profile?.full_name ?? ""} — seus números`
        }
        actions={
          isAdmin ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Usuário:</span>
              <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toda a empresa</SelectItem>
                  {profiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={Users} label="Contatos" value={contacts.length} color="#0F3D3E" to="/contacts" />
        <Kpi icon={Briefcase} label="Negócios" value={deals.length} color="#1A5C5E" to="/deals" />
        <Kpi icon={TrendingUp} label="Valor em pipeline" value={formatCurrency(totalValue)} color="#27AE7A" />
        <Kpi icon={CheckCircle2} label="Valor ganho" value={formatCurrency(wonValue)} color="#2DD48B" />
        <Kpi icon={CheckCircle2} label="Negócios ganhos" value={wonDeals.length} color="#27AE7A" />
        <Kpi icon={XCircle} label="Negócios perdidos" value={lostDeals.length} color="#C0392B" />
        <Kpi icon={Users} label="Contatos descartados" value={discarded} color="#C0392B" />
        <Kpi icon={CalendarClock} label="Reuniões hoje" value={todayMeetings.length} color="#D4A843" to="/calendar" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={CalendarClock} label="Reuniões na semana" value={weekMeetings.length} color="#1A5C5E" to="/calendar" />
        <Kpi icon={CalendarClock} label="Próximas reuniões" value={upcomingMeetings.length} color="#0F3D3E" to="/calendar" />
        <Kpi icon={CalendarClock} label="Follow-ups" value={followups.length} color="#D4A843" />
        <Kpi icon={AlertTriangle} label="Follow-ups atrasados" value={overdueFollowups.length} color="#C0392B" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard title="Contatos por estágio" data={contactByStage} />
        <ChartCard title="Negócios por estágio" data={dealByStage} />
      </div>

      {overdueFollowups.length > 0 && (
        <Card className="mt-6 border-danger/30">
          <CardHeader>
            <CardTitle className="text-danger">Follow-ups atrasados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {overdueFollowups.slice(0, 8).map((c) => (
              <Link key={c.id} to={`/contacts/${c.id}`} className="flex justify-between rounded-md px-2 py-1.5 text-sm hover:bg-cream-alt">
                <span className="font-medium text-[color:var(--color-text-dark)]">{c.name}</span>
                <span className="text-danger">{formatDate(c.next_followup_at)}</span>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  color,
  to,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  color: string;
  to?: string;
}) {
  const content = (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}1A` }}>
          <Icon className="h-5 w-5" style={{ color }} />
        </div>
        <div>
          <div className="text-lg font-bold text-[color:var(--color-text-dark)]">{value}</div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
  return to ? <Link to={to}>{content}</Link> : content;
}

// Breakdown por estágio: rótulo completo + contagem + barra proporcional.
function ChartCard({
  title,
  data,
}: {
  title: string;
  data: { name: string; value: number; color: string }[];
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <span className="text-sm text-muted-foreground">Total: {total}</span>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.map((d) => (
          <div key={d.name}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-[color:var(--color-text-body)]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.name}
              </span>
              <span className="font-semibold text-[color:var(--color-text-dark)]">{d.value}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-cream-alt">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${(d.value / max) * 100}%`, backgroundColor: d.color }}
              />
            </div>
          </div>
        ))}
        {data.length === 0 && <p className="text-sm text-muted-foreground">Sem dados.</p>}
      </CardContent>
    </Card>
  );
}
