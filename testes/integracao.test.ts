/**
 * Roda os 10 casos contra o banco de verdade, com as tabelas que estiverem lá.
 * Sem as variáveis de ambiente, o teste é pulado com aviso.
 */
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { resumirParaConferencia } from "@/lib/cotacao/conferencia";
import { criarFonteSupabase } from "@/lib/cotacao/fonte-supabase";
import { cotar } from "@/lib/cotacao/motor";
import { lerDados } from "./dados";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
const configurado = Boolean(url && chave);
if (!configurado)
  console.warn("Integração pulada: defina as variáveis do Supabase no .env.local para rodar.");

describe.skipIf(!configurado)("casos de conferência contra o banco", () => {
  const casos = lerDados().casos_de_conferencia.casos;
  it.each(casos.map((c) => [c.id, c] as const))("%s", async (_id, caso) => {
    const banco = createClient(url!, chave!, { auth: { persistSession: false } });
    const resultado = await cotar(caso.entrada, criarFonteSupabase(banco));
    expect(resumirParaConferencia(resultado)).toEqual(caso.esperado);
  });
});
