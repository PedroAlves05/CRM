import * as React from "react";
import { cn } from "@/lib/utils";

/** Avatar simples baseado em iniciais (sem dependência externa). */
export function Avatar({
  name,
  className,
}: {
  name?: string | null;
  className?: string;
}) {
  const text = (name ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <div
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-white shrink-0",
        className
      )}
    >
      {text || "?"}
    </div>
  );
}
