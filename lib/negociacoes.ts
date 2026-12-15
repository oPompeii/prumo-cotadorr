import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { z } from "zod";
import { criarFonteSupabase } from "./cotacao/fonte-supabase";
import { cotar } from "./cotacao/motor";
import type { TipoVeiculo } from "./cotacao/tipos";
import type { Etapa } from "./dominio";
import { hoje } from "./formato";

export interface Negociacao {
  id: string;
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string | null;
  placa: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo: number | null;
  valor_fipe_centavos: number;
  uf: string | null;
  base: string;
  etapa: Etapa;
  etapa_em: string;
  motivo_perda: string | null;
  vendedor_id: string;
  created_at: string;
}

/** O que a tela pode escolher. Preço nunca vem do navegador. */
export const formatoEscolhas = z.object({
  plano: z.string().max(80).nullable(),
  adicionais: z.record(z.string().max(80), z.array(z.string().max(80)).max(50)),
  adesoes: z.record(z.string().max(80), z.number().int().min(0).max(100_000_000)),
  cupom_pct: z.number().int().nullable(),
});
export type Escolhas = z.infer<typeof formatoEscolhas>;

export const SEM_ESCOLHAS: Escolhas = {
  plano: null,
  adicionais: {},
  adesoes: {},
  cupom_pct: null,
};

/** Devolve null se não existe ou se a RLS não deixa ver. */
export async function lerNegociacao(
  banco: SupabaseClient,
  id: string,
): Promise<Negociacao | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await banco
    .from("negociacoes")
    .select("*")
    .eq("id", id)
    .maybeSingle<Negociacao>();
  if (error) throw new Error(error.message);
  return data;
}

/** Cota o veículo da negociação hoje, com as tabelas vivas do banco. */
export function cotarNegociacao(banco: SupabaseClient, n: Negociacao, escolhas: Escolhas) {
  return cotar(
    {
      data: hoje(),
      base: n.base,
      uf: n.uf,
      tipo: n.tipo,
      marca: n.marca,
      modelo: n.modelo,
      ano_modelo: n.ano_modelo,
      valor_fipe_centavos: n.valor_fipe_centavos,
      ...escolhas,
    },
    criarFonteSupabase(banco),
  );
}

/** Endereço público do site, para montar o link da proposta. */
export async function enderecoDoSite(): Promise<string> {
  const cabecalhos = await headers();
  const servidor = cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host");
  const local = servidor?.startsWith("localhost") || servidor?.startsWith("127.");
  return `${local ? "http" : "https"}://${servidor}`;
}
