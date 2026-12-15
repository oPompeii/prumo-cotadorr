"use server";

import { z } from "zod";
import {
  compararComEsperado,
  type Diferenca,
  resumirParaConferencia,
} from "@/lib/cotacao/conferencia";
import { criarFonteSupabase } from "@/lib/cotacao/fonte-supabase";
import { cotar } from "@/lib/cotacao/motor";
import type { EntradaCotacao } from "@/lib/cotacao/tipos";
import { certo, errado, type Resposta } from "@/lib/resposta";
import { exigirAdmin } from "@/lib/sessao";

export interface CasoRodado {
  id: string;
  titulo: string;
  obtido: Record<string, unknown>;
  /** Null quando o caso veio sem resultado esperado. */
  diferencas: Diferenca[] | null;
}

// Tipos básicos só: quem julga a entrada é o motor, com os códigos do playbook.
const entrada = z.looseObject({
  data: z.string(),
  base: z.string(),
  uf: z.string().nullish(),
  tipo: z.string(),
  marca: z.string().default(""),
  modelo: z.string().default(""),
  ano_modelo: z.number().nullish(),
  valor_fipe_centavos: z.number(),
  plano: z.string().nullish(),
  adicionais: z.record(z.string(), z.array(z.string())).nullish(),
  adesoes: z.record(z.string(), z.number()).nullish(),
  cupom_pct: z.number().nullish(),
});
const caso = z.object({
  id: z.string().optional(),
  titulo: z.string().optional(),
  entrada,
  esperado: z.record(z.string(), z.unknown()).optional(),
});
type Caso = z.infer<typeof caso>;

async function rodar(casos: Caso[]): Promise<CasoRodado[]> {
  const { banco } = await exigirAdmin();
  const fonte = criarFonteSupabase(banco);
  return Promise.all(
    casos.map(async (c, indice) => {
      const obtido = resumirParaConferencia(await cotar(c.entrada as EntradaCotacao, fonte));
      return {
        id: c.id ?? `Caso ${indice + 1}`,
        titulo: c.titulo ?? `${c.entrada.marca} ${c.entrada.modelo}`,
        obtido,
        diferencas: c.esperado ? compararComEsperado(c.esperado, obtido) : null,
      };
    }),
  );
}

export async function rodarGravados(): Promise<Resposta<CasoRodado[]>> {
  const { banco } = await exigirAdmin();
  const { data, error } = await banco
    .from("casos_conferencia")
    .select("id, titulo, entrada, esperado")
    .order("id");
  if (error) return errado("Não deu para ler os casos gravados.");
  return certo(undefined, await rodar(z.array(caso).parse(data)));
}

/** Aceita uma entrada pura, um caso com `entrada` e `esperado`, ou uma lista deles. */
export async function rodarTexto(texto: unknown): Promise<Resposta<CasoRodado[]>> {
  await exigirAdmin();
  const lido = z.string().max(200_000).safeParse(texto);
  if (!lido.success) return errado("O texto é grande demais.");
  let bruto: unknown;
  try {
    bruto = JSON.parse(lido.data);
  } catch {
    return errado("O texto não é um JSON válido.");
  }
  const lista = (Array.isArray(bruto) ? bruto : [bruto]).map((item) =>
    item && typeof item === "object" && "entrada" in item ? item : { entrada: item },
  );
  const casos = z.array(caso).min(1).max(100).safeParse(lista);
  if (!casos.success) {
    const { path, message } = casos.error.issues[0];
    return errado(`Confira o campo ${path.join(".") || "principal"}: ${message}`);
  }
  return certo(undefined, await rodar(casos.data));
}
