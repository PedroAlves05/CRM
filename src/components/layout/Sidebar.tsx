import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  CalendarDays,
  Upload,
  Shield,
  ScrollText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/contacts", label: "Contatos", icon: Users },
  { to: "/deals", label: "Negócios", icon: Briefcase },
  { to: "/calendar", label: "Calendário", icon: CalendarDays },
  { to: "/import", label: "Importar", icon: Upload },
  { to: "/admin", label: "Admin", icon: Shield, adminOnly: true },
  { to: "/audit", label: "Auditoria", icon: ScrollText, adminOnly: true },
];

export function Sidebar() {
  const { isAdmin } = useAuth();
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-primary text-white">
      <div className="flex h-16 items-center gap-2 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent font-bold">
          C
        </div>
        <span className="text-lg font-semibold">CRM CSELF</span>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2">
        {navItems
          .filter((i) => !i.adminOnly || isAdmin)
          .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent text-white"
                    : "text-white/75 hover:bg-primary-soft hover:text-white"
                )
              }
            >
              <item.icon className="h-4.5 w-4.5" />
              {item.label}
            </NavLink>
          ))}
      </nav>
      <div className="px-5 py-4 text-xs text-white/50">v0.1 · MVP</div>
    </aside>
  );
}
