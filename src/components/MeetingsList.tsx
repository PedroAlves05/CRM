import { CalendarDays } from "lucide-react";
import type { Meeting } from "@/lib/types";
import {
  MEETING_STATUS_COLORS,
  MEETING_STATUS_LABELS,
  MEETING_TYPE_LABELS,
} from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

/** Lista compacta de reuniões (usada nas páginas de Contato e Negócio). */
export function MeetingsList({ meetings }: { meetings: Meeting[] }) {
  if (meetings.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma reunião registrada.</p>;
  }
  return (
    <ul className="space-y-2">
      {meetings.map((m) => (
        <li
          key={m.id}
          className="flex items-start gap-3 rounded-md border border-border p-3"
        >
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-cream-alt">
            <CalendarDays className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-[color:var(--color-text-dark)]">
                {m.title}
              </span>
              <Badge color={MEETING_STATUS_COLORS[m.status]}>
                {MEETING_STATUS_LABELS[m.status]}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDate(m.meeting_date)}
              {m.start_time ? ` · ${m.start_time.slice(0, 5)}` : ""}
              {m.end_time ? `–${m.end_time.slice(0, 5)}` : ""}
              {" · "}
              {MEETING_TYPE_LABELS[m.type]}
            </p>
            {m.notes && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.notes}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
