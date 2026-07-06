import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface DateFieldOption {
  value: string;
  label: string;
}

export interface DateRangeState {
  field: string;
  from: string;
  to: string;
}

/** Filtro por intervalo de datas: escolhe o campo (criado/atualizado/…) e de/até. */
export function DateRangeFilter({
  fields,
  value,
  onChange,
}: {
  fields: DateFieldOption[];
  value: DateRangeState;
  onChange: (v: DateRangeState) => void;
}) {
  const active = value.from || value.to;
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-white px-2 py-1">
      <Select value={value.field} onValueChange={(field) => onChange({ ...value, field })}>
        <SelectTrigger className="h-7 w-40 border-0 shadow-none focus:ring-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {fields.map((f) => (
            <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground">de</span>
      <Input
        type="date"
        value={value.from}
        onChange={(e) => onChange({ ...value, from: e.target.value })}
        className="h-7 w-36"
      />
      <span className="text-xs text-muted-foreground">até</span>
      <Input
        type="date"
        value={value.to}
        onChange={(e) => onChange({ ...value, to: e.target.value })}
        className="h-7 w-36"
      />
      {active && (
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          title="Limpar datas"
          onClick={() => onChange({ ...value, from: "", to: "" })}
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

/** Retorna true se o item passa no filtro de data (comparação por dia, ISO). */
export function passesDateRange(
  item: Record<string, any>,
  { field, from, to }: DateRangeState
): boolean {
  if (!from && !to) return true;
  const raw = item[field] as string | null | undefined;
  if (!raw) return false; // sem a data → não entra quando há filtro
  const day = String(raw).slice(0, 10); // yyyy-MM-dd
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}
