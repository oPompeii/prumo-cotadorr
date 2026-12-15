import "server-only";
import { z } from "zod";
import type { TipoVeiculo } from "./cotacao/tipos";
import { hoje, lerReais } from "./formato";

const ENDERECO = "https://fipe.parallelum.com.br/api/v2";
const TIPOS_NA_API: Record<TipoVeiculo, string> = {
  carro: "cars",
  moto: "motorcycles",
  caminhao: "trucks",
};
/** A tabela FIPE muda uma vez por mês; um dia de cache poupa o limite de uso. */
const UM_DIA = 24 * 3600;

export class FalhaFipe extends Error {}

const itens = z.array(z.object({ code: z.string(), name: z.string() }));
const preco = z.object({
  price: z.string(),
  brand: z.string(),
  model: z.string(),
  modelYear: z.number(),
});

async function buscar<T>(caminho: string, formato: z.ZodType<T>): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${ENDERECO}${caminho}`, {
      next: { revalidate: UM_DIA },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new FalhaFipe("A tabela FIPE não respondeu. Digite os dados à mão.");
  }
  if (resposta.status === 429)
    throw new FalhaFipe("A tabela FIPE atingiu o limite de consultas. Digite os dados à mão.");
  if (!resposta.ok)
    throw new FalhaFipe("A tabela FIPE recusou a consulta. Digite os dados à mão.");
  const lido = formato.safeParse(await resposta.json().catch(() => null));
  if (!lido.success)
    throw new FalhaFipe("A tabela FIPE respondeu algo inesperado. Digite os dados à mão.");
  return lido.data;
}

export interface ItemFipe {
  codigo: string;
  nome: string;
}

const traduzir = (lista: z.infer<typeof itens>): ItemFipe[] =>
  lista.map((item) => ({ codigo: item.code, nome: item.name }));

export async function marcasFipe(tipo: TipoVeiculo): Promise<ItemFipe[]> {
  return traduzir(await buscar(`/${TIPOS_NA_API[tipo]}/brands`, itens));
}

export async function modelosFipe(tipo: TipoVeiculo, marca: string): Promise<ItemFipe[]> {
  return traduzir(await buscar(`/${TIPOS_NA_API[tipo]}/brands/${marca}/models`, itens));
}

export async function anosFipe(
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
): Promise<ItemFipe[]> {
  const anos = await buscar(`/${TIPOS_NA_API[tipo]}/brands/${marca}/models/${modelo}/years`, itens);
  // A FIPE usa o ano 32000 para veículo zero quilômetro.
  return traduzir(anos).map((a) => ({ ...a, nome: a.nome.replace(/^32000/, "Zero km") }));
}

export async function valorFipe(tipo: TipoVeiculo, marca: string, modelo: string, ano: string) {
  const lido = await buscar(
    `/${TIPOS_NA_API[tipo]}/brands/${marca}/models/${modelo}/years/${ano}`,
    preco,
  );
  const valor = lerReais(lido.price);
  if (!valor) throw new FalhaFipe("A tabela FIPE não tem valor para esse ano. Digite à mão.");
  return {
    marca: lido.brand,
    modelo: lido.model,
    ano_modelo: lido.modelYear === 32000 ? Number(hoje().slice(0, 4)) : lido.modelYear,
    valor_fipe_centavos: valor,
  };
}
