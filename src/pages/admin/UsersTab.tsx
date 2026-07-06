import { toast } from "sonner";
import { useProfiles, useUpdateProfile } from "@/hooks/queries";
import { useAuth } from "@/hooks/useAuth";
import type { AppRole } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

export function UsersTab() {
  const { profile } = useAuth();
  const { data: profiles = [] } = useProfiles();
  const update = useUpdateProfile();

  async function changeRole(id: string, role: AppRole) {
    try {
      await update.mutateAsync({ id, role });
      toast.success("Papel atualizado.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  async function toggleActive(id: string, is_active: boolean) {
    try {
      await update.mutateAsync({ id, is_active });
      toast.success(is_active ? "Usuário ativado." : "Usuário desativado.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 text-sm text-muted-foreground">
          No MVP, novos usuários se cadastram pela tela de login (e-mail/senha). Aqui o admin
          define papéis e ativa/desativa contas. O primeiro usuário cadastrado é admin
          automaticamente. <strong>Futuro:</strong> o cadastro aberto pode ser desativado em
          Configurações, restringindo a criação de usuários apenas a admins (via convite).
        </CardContent>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Desde</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium text-[color:var(--color-text-dark)]">
                  {p.full_name ?? "—"}
                </TableCell>
                <TableCell>{p.email}</TableCell>
                <TableCell>
                  <Select
                    value={p.role}
                    onValueChange={(v) => changeRole(p.id, v as AppRole)}
                    disabled={p.id === profile?.id}
                  >
                    <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="commercial">Comercial</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Badge color={p.is_active ? "#27AE7A" : "#C0392B"}>
                    {p.is_active ? "Ativo" : "Inativo"}
                  </Badge>
                </TableCell>
                <TableCell>{formatDate(p.created_at)}</TableCell>
                <TableCell>
                  {p.id !== profile?.id && (
                    <Button size="sm" variant="outline" onClick={() => toggleActive(p.id, !p.is_active)}>
                      {p.is_active ? "Desativar" : "Ativar"}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
