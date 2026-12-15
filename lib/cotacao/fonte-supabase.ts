import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AdicionalOferecido,
  Categoria,
  Faixa,
  FonteDeDados,
  MarcaNaLista,
  Regional,
  Tabela,
} from "./tipos";

interface BaseComRegionais {
  id: string;
  nome: string;
  bases_regionais: { regional: string }[];
}

/** Falha alto: um erro de leitura nunca pode virar "sem plano" na tela. */
function exigir<T>(resposta: { data: T | null; error: { message: string } | null }): T {
  if (resposta.error) throw new Error(`Falha ao ler as tabelas: ${resposta.error.message}`);
  return resposta.data as T;
}

/**
 * Fonte do motor lendo do Supabase com a sessão de quem está logado, então a RLS vale.
 * Crie uma por requisição: o cache vive só dentro dela.
 */
export function criarFonteSupabase(banco: SupabaseClient): FonteDeDados {
  const cache = new Map<string, Promise<unknown>>();
  function lembrar<T>(chave: string, buscar: () => Promise<T>): Promise<T> {
    if (!cache.has(chave)) cache.set(chave, buscar());
    return cache.get(chave) as Promise<T>;
  }

  return {
    base: (id) =>
      lembrar(`base:${id}`, async () => {
        const linha = exigir<BaseComRegionais | null>(
          await banco
            .from("bases")
            .select("id, nome, bases_regionais(regional)")
            .eq("id", id)
            .maybeSingle<BaseComRegionais>(),
        );
        if (!linha) return null;
        const { nome, bases_regionais } = linha;
        return { id, nome, regionais: bases_regionais.map((r) => r.regional) };
      }),

    regionais: () =>
      lembrar("regionais", async () =>
        exigir(await banco.from("regionais").select("id, nome, ufs").returns<Regional[]>()),
      ),

    categorias: () =>
      lembrar("categorias", async () =>
        exigir(
          await banco
            .from("categorias")
            .select("id, nome, tipo_veiculo, desempate")
            .returns<Categoria[]>(),
        ),
      ),

    tabelasDaRegional: (regional) =>
      lembrar(`tabelas:${regional}`, async () =>
        exigir(
          await banco
            .from("tabelas")
            .select("id, regional, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id")
            .eq("regional", regional)
            .returns<Tabela[]>(),
        ),
      ),

    marcaNaLista: (lista, marcaNormalizada) =>
      lembrar(`marca:${lista}:${marcaNormalizada}`, async () =>
        exigir(
          await banco
            .from("veiculos_marcas")
            .select("categoria, ano_minimo, familias, versoes")
            .eq("lista_id", lista)
            .eq("marca_norm", marcaNormalizada)
            .returns<MarcaNaLista[]>(),
        ),
      ),

    faixas: (tabela, categoria) =>
      lembrar(`faixas:${tabela}:${categoria}`, async () => {
        const linhas = exigir(
          await banco
            .from("faixas")
            .select("*, faixas_mensalidades(plano, centavos)")
            .eq("tabela_id", tabela)
            .eq("categoria", categoria)
            .order("fipe_de_centavos"),
        );
        return linhas.map(
          (f): Faixa => ({
            categoria: f.categoria,
            fipe_de_centavos: f.fipe_de_centavos,
            fipe_ate_centavos: f.fipe_ate_centavos,
            adesao_centavos: f.adesao_centavos,
            participacao:
              f.part_tipo === "fixa"
                ? { tipo: "fixa", centavos: f.part_centavos }
                : { tipo: "percentual", bps: f.part_bps },
            cobra_rastreador: f.cobra_rastreador,
            mensalidades: Object.fromEntries(
              f.faixas_mensalidades.map((m: { plano: string; centavos: number }) => [
                m.plano,
                m.centavos,
              ]),
            ),
          }),
        );
      }),

    planosDaRegional: (regional) =>
      lembrar(`planos:${regional}`, async () => {
        const [planos, servicos, adicionais, conflitos] = await Promise.all([
          banco
            .from("planos")
            .select("id, nome, descricao, ordem, planos_regionais!inner(regional)")
            .eq("planos_regionais.regional", regional)
            .order("ordem"),
          banco
            .from("planos_composicao")
            .select("plano, detalhe, servicos(nome)")
            .eq("regional", regional)
            .order("pos")
            .returns<{ plano: string; detalhe: string | null; servicos: { nome: string } }[]>(),
          banco
            .from("planos_adicionais")
            .select("plano, adicional, preco_centavos, adicionais(nome)")
            .eq("regional", regional)
            .order("pos")
            .returns<
              {
                plano: string;
                adicional: string;
                preco_centavos: number;
                adicionais: { nome: string };
              }[]
            >(),
          banco.from("adicionais_conflitos").select("a, b"),
        ]);
        const pares = exigir(conflitos);
        const itensServico = exigir(servicos);
        const itensAdicional = exigir(adicionais);

        return exigir(planos).map((plano) => ({
          id: plano.id,
          nome: plano.nome,
          descricao: plano.descricao,
          ordem: plano.ordem,
          servicos: itensServico
            .filter((s) => s.plano === plano.id)
            .map((s) => ({ nome: s.servicos.nome, detalhe: s.detalhe })),
          adicionais: itensAdicional
            .filter((a) => a.plano === plano.id)
            .map(
              (a): AdicionalOferecido => ({
                id: a.adicional,
                nome: a.adicionais.nome,
                preco_centavos: a.preco_centavos,
                // R21: o par é gravado uma vez e vale nos dois sentidos.
                conflita_com: pares.flatMap((p) =>
                  p.a === a.adicional ? [p.b] : p.b === a.adicional ? [p.a] : [],
                ),
              }),
            ),
        }));
      }),
  };
}
