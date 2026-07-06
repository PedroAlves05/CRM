import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: string;
}

/** Badge com cor customizável (usa a paleta via prop `color`). */
export function Badge({ className, color, style, ...props }: BadgeProps) {
  const customStyle = color
    ? { backgroundColor: `${color}1A`, color, borderColor: `${color}40`, ...style }
    : style;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        !color && "border-border bg-cream-alt text-[color:var(--color-text-body)]",
        className
      )}
      style={customStyle}
      {...props}
    />
  );
}
