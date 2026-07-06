import * as React from "react";
import { toast } from "sonner";
import { useSettings, useUpdateSetting } from "@/hooks/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export function SettingsTab() {
  const { data: settings = {} } = useSettings();
  const update = useUpdateSetting();
  const [companyName, setCompanyName] = React.useState("");
  const [currency, setCurrency] = React.useState("");

  React.useEffect(() => {
    setCompanyName((settings.company_name as string) ?? "");
    setCurrency((settings.default_currency as string) ?? "BRL");
  }, [settings]);

  async function save(key: string, value: unknown) {
    try {
      await update.mutateAsync({ key, value });
      toast.success("Configuração salva.");
    } catch (e: any) {
      toast.error(e.message ?? "Erro.");
    }
  }

  const allowSignup = (settings.allow_public_signup as boolean) ?? true;

  return (
    <div className="max-w-xl space-y-5">
      <Card>
        <CardHeader><CardTitle>Configurações gerais</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome da empresa</Label>
            <div className="flex gap-2">
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              <Button variant="outline" onClick={() => save("company_name", companyName)}>Salvar</Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Moeda padrão</Label>
            <div className="flex gap-2">
              <Input value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-32" />
              <Button variant="outline" onClick={() => save("default_currency", currency)}>Salvar</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cadastro de usuários</CardTitle></CardHeader>
        <CardContent>
          <label className="flex items-start gap-3">
            <Checkbox
              checked={allowSignup}
              onCheckedChange={(v) => save("allow_public_signup", !!v)}
              className="mt-0.5"
            />
            <span className="text-sm text-[color:var(--color-text-body)]">
              Permitir cadastro público (qualquer pessoa pode criar conta na tela de login).
              <br />
              <span className="text-muted-foreground">
                Recomendado <strong>desativar</strong> em produção para que apenas admins criem usuários.
                A flag fica registrada aqui para a regra de produto evoluir com segurança.
              </span>
            </span>
          </label>
        </CardContent>
      </Card>
    </div>
  );
}
