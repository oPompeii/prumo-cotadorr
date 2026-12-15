import { normalizar } from "./motor";
import type { EntradaCotacao, Faixa, FonteDeDados, Tabela, TipoVeiculo } from "./tipos";

/** Formato do docs/dados.json. */
export interface DadosJson {
  versao: string;
  regionais: { id: string; nome: string; ufs: string[] }[];
  bases: { id: string; nome: string; publico: string; regionais: string[] }[];
  categorias: { id: string; nome: string; tipo_veiculo: TipoVeiculo; desempate: number }[];
  servicos: { id: string; nome: string; tipo: string; descricao?: string }[];
  adicionais: { id: string; nome: string; preco_centavos: number; conflita_com: string[] }[];
  planos: {
    id: string;
    nome: string;
    descricao: string;
    tipo_veiculo: TipoVeiculo;
    ordem: number;
    regionais: string[];
    composicao: Record<
      string,
      {
        servicos: { servico: string; detalhe?: string }[];
        adicionais: { adicional: string; preco_centavos: number }[];
      }
    >;
  }[];
  tabelas: (Omit<Tabela, "lista_id"> & { lista_de_veiculos: string; faixas: Faixa[] })[];
  listas_de_veiculos: Record<
    string,
    Record<
      string,
      { marca: string; ano_minimo: number | null; familias: string[]; versoes: string[] }[]
    >
  >;
  casos_de_conferencia: {
    casos: {
      id: string;
      titulo: string;
      regras: string[];
      entrada: EntradaCotacao;
      esperado: Record<string, unknown>;
    }[];
  };
}

/** R21: junta os conflitos declarados nos dois sentidos. */
function conflitosDe(dados: DadosJson, id: string): string[] {
  const diretos = dados.adicionais.find((a) => a.id === id)?.conflita_com ?? [];
  const inversos = dados.adicionais.filter((a) => a.conflita_com.includes(id)).map((a) => a.id);
  return [...new Set([...diretos, ...inversos])];
}

/** Fonte em memória, usada só nos testes. O app lê do banco. */
export function criarFonteJson(dados: DadosJson): FonteDeDados {
  return {
    base: async (id) => dados.bases.find((b) => b.id === id) ?? null,
    regionais: async () => dados.regionais,
    categorias: async () => dados.categorias,
    tabelasDaRegional: async (regional) =>
      dados.tabelas
        .filter((t) => t.regional === regional)
        .map((t) => ({ ...t, lista_id: t.lista_de_veiculos })),
    marcaNaLista: async (lista, marcaNormalizada) =>
      Object.entries(dados.listas_de_veiculos[lista] ?? {}).flatMap(([categoria, marcas]) =>
        marcas
          .filter((m) => normalizar(m.marca) === marcaNormalizada)
          .map((m) => ({ ...m, categoria })),
      ),
    faixas: async (tabela, categoria) =>
      dados.tabelas
        .find((t) => t.id === tabela)
        ?.faixas.filter((f) => f.categoria === categoria) ?? [],
    planosDaRegional: async (regional) =>
      dados.planos
        .filter((p) => p.regionais.includes(regional))
        .map((p) => {
          const composicao = p.composicao[regional] ?? { servicos: [], adicionais: [] };
          return {
            id: p.id,
            nome: p.nome,
            descricao: p.descricao,
            ordem: p.ordem,
            servicos: composicao.servicos.map((s) => ({
              nome: dados.servicos.find((x) => x.id === s.servico)!.nome,
              detalhe: s.detalhe ?? null,
            })),
            adicionais: composicao.adicionais.map((a) => ({
              id: a.adicional,
              nome: dados.adicionais.find((x) => x.id === a.adicional)!.nome,
              preco_centavos: a.preco_centavos,
              conflita_com: conflitosDe(dados, a.adicional),
            })),
          };
        }),
  };
}
