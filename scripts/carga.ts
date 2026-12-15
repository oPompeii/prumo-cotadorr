/**
 * Carrega o docs/dados.json inteiro no Supabase, em lotes.
 * Uso: npm run banco:carga (lê .env.local; precisa da SUPABASE_SERVICE_ROLE_KEY).
 *
 * Pode rodar de novo: volta a configuração ao que está no dados.json. Itens criados
 * depois pelo app continuam, mas edições nos itens originais são desfeitas.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { emLotes, montarCarga } from "./montar-carga";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.");
  process.exit(1);
}
const banco = createClient(url, chave, { auth: { persistSession: false } });

async function carregar() {
  const dados = JSON.parse(readFileSync(new URL("../docs/dados.json", import.meta.url), "utf8"));
  for (const { tabela, limpar, linhas } of montarCarga(dados)) {
    if (limpar) {
      const { error } = await banco.from(tabela).delete().in(limpar.coluna, limpar.ids);
      if (error) throw new Error(`${tabela}: ${error.message}`);
    }
    for (const lote of emLotes(linhas)) {
      const { error } = await banco.from(tabela).upsert(lote);
      if (error) throw new Error(`${tabela}: ${error.message}`);
    }
    console.log(`${tabela}: ${linhas.length}`);
  }
}

carregar().then(
  () => console.log("Carga concluída."),
  (falha) => {
    console.error("A carga parou:", falha.message);
    process.exit(1);
  },
);
