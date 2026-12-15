import type { DadosJson } from "../lib/cotacao/fonte-json";
import { normalizar } from "../lib/cotacao/motor";

export type Linha = Record<string, unknown>;

export interface Passo {
  tabela: string;
  /** Apaga antes as linhas destes ids, para não sobrar vínculo de uma carga anterior. */
  limpar?: { coluna: string; ids: string[] };
  linhas: Linha[];
}

const ids = (itens: { id: string }[]) => itens.map((item) => item.id);

/** Traduz o dados.json para linhas das tabelas, na ordem que as chaves estrangeiras pedem. */
export function montarCarga(dados: DadosJson): Passo[] {
  const conflitos = new Map(
    dados.adicionais.flatMap((item) =>
      item.conflita_com.map((outro) => {
        const [a, b] = [item.id, outro].sort();
        return [`${a}|${b}`, { a, b }] as const;
      }),
    ),
  );
  const composicoes = dados.planos.flatMap((p) =>
    Object.entries(p.composicao).map(([regional, itens]) => ({ plano: p.id, regional, ...itens })),
  );
  const faixas = dados.tabelas.flatMap((t) =>
    t.faixas.map((f) => ({ ...f, id: crypto.randomUUID(), tabela_id: t.id })),
  );
  const planos = { coluna: "plano", ids: ids(dados.planos) };

  return [
    { tabela: "regionais", linhas: dados.regionais },
    { tabela: "categorias", linhas: dados.categorias },
    {
      tabela: "servicos",
      linhas: dados.servicos.map((s) => ({ ...s, descricao: s.descricao ?? null })),
    },
    {
      tabela: "bases",
      linhas: dados.bases.map(({ id, nome, publico }) => ({ id, nome, publico })),
    },
    {
      tabela: "bases_regionais",
      limpar: { coluna: "base", ids: ids(dados.bases) },
      linhas: dados.bases.flatMap((b) => b.regionais.map((regional) => ({ base: b.id, regional }))),
    },
    {
      tabela: "adicionais",
      linhas: dados.adicionais.map(({ id, nome, preco_centavos }) => ({ id, nome, preco_centavos })),
    },
    {
      tabela: "adicionais_conflitos",
      limpar: { coluna: "a", ids: ids(dados.adicionais) },
      linhas: [...conflitos.values()],
    },
    {
      tabela: "planos",
      linhas: dados.planos.map(({ id, nome, descricao, tipo_veiculo, ordem }) => ({
        id,
        nome,
        descricao,
        tipo_veiculo,
        ordem,
      })),
    },
    {
      tabela: "planos_regionais",
      limpar: planos,
      linhas: dados.planos.flatMap((p) => p.regionais.map((regional) => ({ plano: p.id, regional }))),
    },
    {
      tabela: "planos_composicao",
      limpar: planos,
      linhas: composicoes.flatMap(({ plano, regional, servicos }) =>
        servicos.map((s, indice) => ({
          plano,
          regional,
          servico: s.servico,
          detalhe: s.detalhe ?? null,
          pos: indice + 1,
        })),
      ),
    },
    {
      tabela: "planos_adicionais",
      limpar: planos,
      linhas: composicoes.flatMap(({ plano, regional, adicionais }) =>
        adicionais.map((a, indice) => ({ plano, regional, ...a, pos: indice + 1 })),
      ),
    },
    {
      tabela: "tabelas",
      linhas: dados.tabelas.map((t) => ({
        id: t.id,
        regional: t.regional,
        nome: t.nome,
        vigente_de: t.vigente_de,
        vigente_ate: t.vigente_ate,
        adesao_padrao_centavos: t.adesao_padrao_centavos,
        lista_id: t.lista_de_veiculos,
      })),
    },
    {
      tabela: "faixas",
      limpar: { coluna: "tabela_id", ids: ids(dados.tabelas) },
      linhas: faixas.map((f) => ({
        id: f.id,
        tabela_id: f.tabela_id,
        categoria: f.categoria,
        fipe_de_centavos: f.fipe_de_centavos,
        fipe_ate_centavos: f.fipe_ate_centavos,
        adesao_centavos: f.adesao_centavos,
        part_tipo: f.participacao.tipo,
        part_centavos: f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
        part_bps: f.participacao.tipo === "percentual" ? f.participacao.bps : null,
        cobra_rastreador: f.cobra_rastreador,
      })),
    },
    {
      tabela: "faixas_mensalidades",
      linhas: faixas.flatMap((f) =>
        Object.entries(f.mensalidades).map(([plano, centavos]) => ({
          faixa_id: f.id,
          plano,
          centavos,
        })),
      ),
    },
    {
      tabela: "veiculos_marcas",
      limpar: { coluna: "lista_id", ids: Object.keys(dados.listas_de_veiculos) },
      linhas: Object.entries(dados.listas_de_veiculos).flatMap(([lista_id, categorias]) =>
        Object.entries(categorias).flatMap(([categoria, marcas]) =>
          marcas.map((m) => ({ lista_id, categoria, marca_norm: normalizar(m.marca), ...m })),
        ),
      ),
    },
    { tabela: "casos_conferencia", linhas: dados.casos_de_conferencia.casos },
  ];
}

/** Tamanho máximo de cada envio, com folga para o limite de 1 MB por consulta. */
const LIMITE_DE_BYTES = 500_000;

export function* emLotes(linhas: Linha[]): Generator<Linha[]> {
  let lote: Linha[] = [];
  let bytes = 0;
  for (const linha of linhas) {
    const tamanho = Buffer.byteLength(JSON.stringify(linha));
    if (lote.length && (bytes + tamanho > LIMITE_DE_BYTES || lote.length >= 500)) {
      yield lote;
      lote = [];
      bytes = 0;
    }
    lote.push(linha);
    bytes += tamanho;
  }
  if (lote.length) yield lote;
}
