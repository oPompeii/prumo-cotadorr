import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a service_role, que ignora a RLS. Use só em server action de usuários,
 * depois de exigirAdmin().
 */
export function criarBancoAdministrador() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) throw new Error("SUPABASE_SERVICE_ROLE_KEY não está definida no servidor.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
