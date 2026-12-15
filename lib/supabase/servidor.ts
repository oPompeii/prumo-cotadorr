import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Cliente com a sessão de quem está logado. Toda leitura e gravação passa pela RLS. */
export async function criarBanco() {
  const biscoitos = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => biscoitos.getAll(),
        setAll: (novos) => {
          try {
            for (const { name, value, options } of novos) biscoitos.set(name, value, options);
          } catch {
            // Componentes de servidor não gravam cookies. O proxy.ts já renova a sessão.
          }
        },
      },
    },
  );
}
