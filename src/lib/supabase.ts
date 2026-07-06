import { createClient } from "@supabase/supabase-js";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string) ?? "";
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// Sanitiza a URL: aceita só o domínio do projeto. Remove barras finais e um
// eventual caminho "/rest/v1" colado por engano — o supabase-js monta os
// endpoints (auth, rest, storage) sozinho a partir da URL base.
const url = rawUrl.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");

if (!url || !anonKey) {
  // Aviso claro no console se as variáveis não estiverem configuradas.
  console.error(
    "[CRM] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY ausentes. Copie .env.example para .env e preencha."
  );
}

export const supabase = createClient(url ?? "", anonKey ?? "", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
