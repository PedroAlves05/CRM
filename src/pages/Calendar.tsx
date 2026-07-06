import * as React from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  useMeetings,
  useSaveMeeting,
  useDeleteMeeting,
  useContacts,
  useDeals,
  useProfiles,
} from "@/hooks/queries";
import { useAuth } from "@/hooks/useAuth";
import type { Meeting, MeetingStatus, MeetingType } from "@/lib/types";
import {
  MEETING_STATUS_COLORS,
  MEETING_STATUS_LABELS,
  MEETING_TYPE_LABELS,
} from "@/lib/constants";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CalendarView = "day" | "week" | "month";

const VIEW_LABELS: Record<CalendarView, string> = {
  day: "Dia",
  week: "Semana",
  month: "Mês",
};

export default function CalendarPage() {
  const { data: meetings = [] } = useMeetings();
  const [view, setView] = React.useState<CalendarView>("week");
  const [cursor, setCursor] = React.useState<Date>(() => new Date());
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Meeting | null>(null);
  const [presetDate, setPresetDate] = React.useState<string | undefined>();

  // Índice de reuniões por dia (yyyy-MM-dd) — evita filtrar a lista toda várias vezes.
  const meetingsByDay = React.useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const m of meetings) {
      const key = m.meeting_date;
      const arr = map.get(key) ?? [];
      arr.push(m);
      map.set(key, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.start_time > b.start_time ? 1 : -1));
    }
    return map;
  }, [meetings]);

  const dayMeetings = (day: Date) => meetingsByDay.get(format(day, "yyyy-MM-dd")) ?? [];

  function navigate(dir: -1 | 1) {
    setCursor((c) =>
      view === "day" ? addDays(c, dir) : view === "week" ? addWeeks(c, dir) : addMonths(c, dir)
    );
  }

  const rangeLabel = React.useMemo(() => {
    if (view === "day") return format(cursor, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    if (view === "month") return format(cursor, "MMMM 'de' yyyy", { locale: ptBR });
    const ws = startOfWeek(cursor, { weekStartsOn: 1 });
    return `${format(ws, "dd MMM", { locale: ptBR })} – ${format(
      endOfWeek(cursor, { weekStartsOn: 1 }),
      "dd MMM yyyy",
      { locale: ptBR }
    )}`;
  }, [cursor, view]);

  function openNew(date?: Date) {
    setEditing(null);
    setPresetDate(date ? format(date, "yyyy-MM-dd") : undefined);
    setFormOpen(true);
  }
  function openEdit(m: Meeting) {
    setEditing(m);
    setPresetDate(undefined);
    setFormOpen(true);
  }
  // Abre a visão de Dia focada em uma data específica.
  function openDay(date: Date) {
    setCursor(date);
    setView("day");
  }

  return (
    <div>
      <PageHeader
        title="Calendário de Reuniões"
        subtitle="Agenda interna do CRM"
        actions={<Button variant="accent" onClick={() => openNew()}><Plus className="h-4 w-4" /> Nova reunião</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
          Hoje
        </Button>
        <Button variant="outline" size="icon" onClick={() => navigate(1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <span className="font-medium capitalize text-[color:var(--color-text-dark)]">{rangeLabel}</span>

        {/* Alternância de visualização */}
        <div className="ml-auto flex rounded-lg border border-border bg-white p-0.5">
          {(Object.keys(VIEW_LABELS) as CalendarView[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                view === v
                  ? "bg-primary text-white"
                  : "text-[color:var(--color-text-body)] hover:bg-cream-alt"
              }`}
            >
              {VIEW_LABELS[v]}
            </button>
          ))}
        </div>
      </div>

      {view === "day" && (
        <DayView day={cursor} meetings={dayMeetings(cursor)} onNew={openNew} onEdit={openEdit} />
      )}
      {view === "week" && (
        <WeekView
          cursor={cursor}
          getDayMeetings={dayMeetings}
          onNew={openNew}
          onEdit={openEdit}
          onSelectDay={openDay}
        />
      )}
      {view === "month" && (
        <MonthView
          cursor={cursor}
          getDayMeetings={dayMeetings}
          onNew={openNew}
          onEdit={openEdit}
          onSelectDay={openDay}
        />
      )}

      <MeetingForm
        open={formOpen}
        onOpenChange={setFormOpen}
        meeting={editing}
        presetDate={presetDate}
      />
    </div>
  );
}

// ---------- Cartão de reunião (usado em Dia/Semana) ----------
function MeetingCard({ m, onEdit }: { m: Meeting; onEdit: (m: Meeting) => void }) {
  return (
    <Card
      className="cursor-pointer border-l-4 p-2.5 hover:shadow-md"
      style={{ borderLeftColor: MEETING_STATUS_COLORS[m.status] }}
      onClick={() => onEdit(m)}
    >
      <div className="text-xs font-semibold text-[color:var(--color-text-dark)]">
        {m.start_time?.slice(0, 5)}{m.end_time ? `–${m.end_time.slice(0, 5)}` : ""}
      </div>
      <div className="text-sm font-medium text-[color:var(--color-text-dark)]">{m.title}</div>
      {m.contact?.name && <p className="text-xs text-muted-foreground">{m.contact.name}</p>}
      <Badge className="mt-1" color={MEETING_STATUS_COLORS[m.status]}>
        {MEETING_STATUS_LABELS[m.status]}
      </Badge>
    </Card>
  );
}

// ---------- Visão de Dia ----------
function DayView({
  day,
  meetings,
  onNew,
  onEdit,
}: {
  day: Date;
  meetings: Meeting[];
  onNew: (d?: Date) => void;
  onEdit: (m: Meeting) => void;
}) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-semibold capitalize text-[color:var(--color-text-dark)]">
          {format(day, "EEEE, dd MMM", { locale: ptBR })}
        </span>
        <Button size="sm" variant="outline" onClick={() => onNew(day)}>
          <Plus className="h-4 w-4" /> Adicionar
        </Button>
      </div>
      <div className="mx-auto flex max-w-2xl flex-col gap-2">
        {meetings.length === 0 ? (
          <div className="rounded-md border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
            Nenhuma reunião neste dia.
          </div>
        ) : (
          meetings.map((m) => <MeetingCard key={m.id} m={m} onEdit={onEdit} />)
        )}
      </div>
    </Card>
  );
}

// ---------- Visão de Semana ----------
function WeekView({
  cursor,
  getDayMeetings,
  onNew,
  onEdit,
  onSelectDay,
}: {
  cursor: Date;
  getDayMeetings: (d: Date) => Meeting[];
  onNew: (d?: Date) => void;
  onEdit: (m: Meeting) => void;
  onSelectDay: (d: Date) => void;
}) {
  const weekStart = startOfWeek(cursor, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
      {days.map((day) => {
        const list = getDayMeetings(day);
        const isToday = isSameDay(day, new Date());
        return (
          <div key={day.toISOString()} className="flex flex-col">
            <div
              className={`mb-2 flex items-center gap-1 rounded-lg pl-2 pr-1 ${
                isToday ? "bg-primary text-white" : "bg-cream-alt text-[color:var(--color-text-dark)]"
              }`}
            >
              <button
                onClick={() => onSelectDay(day)}
                className="flex-1 py-1.5 text-left text-sm font-semibold hover:opacity-80"
                title="Ver este dia"
              >
                {format(day, "EEE dd", { locale: ptBR })}
              </button>
              <button
                onClick={() => onNew(day)}
                title="Nova reunião"
                className={`flex h-6 w-6 items-center justify-center rounded-md ${
                  isToday ? "hover:bg-white/20" : "hover:bg-white"
                }`}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {list.map((m) => <MeetingCard key={m.id} m={m} onEdit={onEdit} />)}
              {list.length === 0 && (
                <button
                  onClick={() => onSelectDay(day)}
                  className="rounded-md border border-dashed border-border py-4 text-center text-xs text-muted-foreground hover:bg-cream-alt/50"
                >
                  —
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Visão de Mês ----------
function MonthView({
  cursor,
  getDayMeetings,
  onNew,
  onEdit,
  onSelectDay,
}: {
  cursor: Date;
  getDayMeetings: (d: Date) => Meeting[];
  onNew: (d?: Date) => void;
  onEdit: (m: Meeting) => void;
  onSelectDay: (d: Date) => void;
}) {
  const gridStart = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const weekdayNames = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border bg-cream-alt/60">
        {weekdayNames.map((w) => (
          <div key={w} className="px-2 py-2 text-center text-xs font-semibold uppercase text-muted-foreground">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const list = getDayMeetings(day);
          const inMonth = isSameMonth(day, cursor);
          const isToday = isSameDay(day, new Date());
          return (
            <div
              key={day.toISOString()}
              className={`group min-h-[104px] border-b border-r border-border p-1.5 ${
                inMonth ? "bg-white" : "bg-cream-alt/30"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <button
                  onClick={() => onSelectDay(day)}
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday
                      ? "bg-primary text-white"
                      : inMonth
                      ? "text-[color:var(--color-text-dark)] hover:bg-cream-alt"
                      : "text-muted-foreground hover:bg-cream-alt"
                  }`}
                  title="Ver este dia"
                >
                  {format(day, "d")}
                </button>
                <button
                  onClick={() => onNew(day)}
                  title="Nova reunião"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-cream-alt hover:text-[color:var(--color-text-dark)] group-hover:opacity-100"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1">
                {list.slice(0, 3).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onEdit(m)}
                    className="flex items-center gap-1 truncate rounded px-1 py-0.5 text-left text-[11px] hover:bg-cream-alt"
                    style={{ color: MEETING_STATUS_COLORS[m.status] }}
                    title={`${m.start_time?.slice(0, 5)} ${m.title}`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: MEETING_STATUS_COLORS[m.status] }}
                    />
                    <span className="truncate text-[color:var(--color-text-dark)]">
                      {m.start_time?.slice(0, 5)} {m.title}
                    </span>
                  </button>
                ))}
                {list.length > 3 && (
                  <span className="px-1 text-[11px] text-muted-foreground">+{list.length - 3} mais</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function MeetingForm({
  open,
  onOpenChange,
  meeting,
  presetDate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  meeting?: Meeting | null;
  presetDate?: string;
}) {
  const { profile, isAdmin } = useAuth();
  const { data: contacts = [] } = useContacts();
  const { data: deals = [] } = useDeals();
  const { data: profiles = [] } = useProfiles();
  const save = useSaveMeeting();
  const del = useDeleteMeeting();

  const [form, setForm] = React.useState({
    title: "",
    contact_id: "",
    deal_id: "",
    owner_id: "",
    meeting_date: "",
    start_time: "09:00",
    end_time: "10:00",
    status: "scheduled" as MeetingStatus,
    type: "discovery" as MeetingType,
    notes: "",
  });

  React.useEffect(() => {
    if (!open) return;
    if (meeting) {
      setForm({
        title: meeting.title,
        contact_id: meeting.contact_id ?? "",
        deal_id: meeting.deal_id ?? "",
        owner_id: meeting.owner_id ?? "",
        meeting_date: meeting.meeting_date,
        start_time: meeting.start_time?.slice(0, 5) ?? "09:00",
        end_time: meeting.end_time?.slice(0, 5) ?? "",
        status: meeting.status,
        type: meeting.type,
        notes: meeting.notes ?? "",
      });
    } else {
      setForm((f) => ({
        ...f,
        title: "",
        contact_id: "",
        deal_id: "",
        owner_id: profile?.id ?? "",
        meeting_date: presetDate ?? format(new Date(), "yyyy-MM-dd"),
        status: "scheduled",
        type: "discovery",
        notes: "",
      }));
    }
  }, [open, meeting, presetDate, profile]);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSave() {
    if (!form.title.trim()) return toast.error("Informe o título.");
    if (!form.contact_id && !form.deal_id) return toast.error("Vincule a um contato ou negócio.");
    try {
      await save.mutateAsync({
        id: meeting?.id,
        title: form.title.trim(),
        contact_id: form.contact_id || null,
        deal_id: form.deal_id || null,
        owner_id: form.owner_id || null,
        meeting_date: form.meeting_date,
        start_time: form.start_time,
        end_time: form.end_time || null,
        status: form.status,
        type: form.type,
        notes: form.notes || null,
      } as Partial<Meeting>);
      toast.success(meeting ? "Reunião atualizada." : "Reunião criada.");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  async function handleDelete() {
    if (!meeting) return;
    if (!confirm("Excluir esta reunião?")) return;
    await del.mutateAsync(meeting.id);
    toast.success("Reunião excluída.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{meeting ? "Editar reunião" : "Nova reunião"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Título *</Label>
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Contato</Label>
            <Select value={form.contact_id || "none"} onValueChange={(v) => set("contact_id", v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Nenhum —</SelectItem>
                {contacts.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Negócio (opcional)</Label>
            <Select value={form.deal_id || "none"} onValueChange={(v) => set("deal_id", v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Nenhum —</SelectItem>
                {deals.map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Data</Label>
            <Input type="date" value={form.meeting_date} onChange={(e) => set("meeting_date", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label>Início</Label>
              <Input type="time" value={form.start_time} onChange={(e) => set("start_time", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Fim</Label>
              <Input type="time" value={form.end_time} onChange={(e) => set("end_time", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <Select value={form.type} onValueChange={(v) => set("type", v as MeetingType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(MEETING_TYPE_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => set("status", v as MeetingStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(MEETING_STATUS_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isAdmin && (
            <div className="space-y-1.5">
              <Label>Responsável</Label>
              <Select value={form.owner_id || "none"} onValueChange={(v) => set("owner_id", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Nenhum —</SelectItem>
                  {profiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name ?? p.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Notas</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          {meeting && (
            <Button variant="destructive" onClick={handleDelete} className="mr-auto">Excluir</Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="accent" onClick={handleSave} disabled={save.isPending}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
