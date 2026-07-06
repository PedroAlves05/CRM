import * as React from "react";
import type { PipelineStage } from "@/lib/types";
import { cn } from "@/lib/utils";

interface KanbanBoardProps<T> {
  stages: PipelineStage[];
  items: T[];
  getId: (item: T) => string;
  getStage: (item: T) => string;
  onStageChange: (id: string, stageKey: string) => void;
  renderCard: (item: T) => React.ReactNode;
}

/** Quadro Kanban com drag-and-drop nativo (sem dependências). */
export function KanbanBoard<T>({
  stages,
  items,
  getId,
  getStage,
  onStageChange,
  renderCard,
}: KanbanBoardProps<T>) {
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overStage, setOverStage] = React.useState<string | null>(null);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {stages.map((stage) => {
        const colItems = items.filter((i) => getStage(i) === stage.key);
        return (
          <div
            key={stage.id}
            className={cn(
              "flex w-72 shrink-0 flex-col rounded-lg bg-cream-alt/60 transition-colors",
              overStage === stage.key && "ring-2 ring-accent"
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setOverStage(stage.key);
            }}
            onDragLeave={() => setOverStage((s) => (s === stage.key ? null : s))}
            onDrop={() => {
              if (dragId && getStage(items.find((i) => getId(i) === dragId)!) !== stage.key) {
                onStageChange(dragId, stage.key);
              }
              setDragId(null);
              setOverStage(null);
            }}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: stage.color }} />
                <span className="text-sm font-semibold text-[color:var(--color-text-dark)]">
                  {stage.label}
                </span>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {colItems.length}
              </span>
            </div>
            <div className="flex flex-1 flex-col gap-2 px-2 pb-2">
              {colItems.map((item) => (
                <div
                  key={getId(item)}
                  draggable
                  onDragStart={() => setDragId(getId(item))}
                  onDragEnd={() => setDragId(null)}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {renderCard(item)}
                </div>
              ))}
              {colItems.length === 0 && (
                <div className="rounded-md border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                  Vazio
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
