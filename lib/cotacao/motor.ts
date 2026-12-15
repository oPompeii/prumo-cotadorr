import type {
  Categoria,
  CodigoErro,
  EntradaCotacao,
  FonteDeDados,
  MarcaNaLista,
  PlanoCotado,
  PlanoNaRegional,
  Regional,
  ResultadoCotacao,
  ResultadoErro,
  Tabela,
} from "./tipos";

export const CUPONS_ACEITOS: readonly number[] = [5, 10, 15];
const DIAS_DE_VALIDADE = 7;

/** R7: sem acento, em maiúscula e só com letras e números. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** R17: divisão de inteiros não negativos com meio centavo para cima. */
export function dividirArredondando(numerador: number, divisor: number): number {
  return Math.floor((numerador * 2 + divisor) / (divisor * 2));
}

/** Soma dias a uma data AAAA-MM-DD sem depender do fuso da máquina. */
function somarDias(data: string, dias: number): string {
  const instante = new Date(`${data}T00:00:00Z`);
  instante.setUTCDate(instante.getUTCDate() + dias);
  return instante.toISOString().slice(0, 10);
}

function dataValida(data: unknown): data is string {
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const instante = new Date(`${data}T00:00:00Z`);
  // Rejeita datas que o JavaScript "corrige", como 2026-02-31.
  return !Number.isNaN(instante.getTime()) && instante.toISOString().slice(0, 10) === data;
}

function inteiroNaoNegativo(valor: unknown): valor is number {
  return Number.isSafeInteger(valor) && (valor as number) >= 0;
}

function emReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function erro(codigo: CodigoErro, mensagem: string): ResultadoErro {
  return { status: "erro", codigo, mensagem };
}

function validarEntrada(entrada: EntradaCotacao): ResultadoErro | null {
  const invalida = (mensagem: string) => erro("entrada_invalida", mensagem);

  if (!dataValida(entrada.data)) return invalida("Informe uma data de cotação válida.");
  if (!["carro", "moto", "caminhao"].includes(entrada.tipo))
    return invalida("O tipo do veículo deve ser carro, moto ou caminhão.");
  if (!inteiroNaoNegativo(entrada.valor_fipe_centavos))
    return invalida("Informe o valor FIPE do veículo.");
  if (entrada.ano_modelo != null && !Number.isInteger(entrada.ano_modelo))
    return invalida("O ano do modelo não é válido.");
  // R22: qualquer percentual fora da lista é erro, inclusive zero.
  if (entrada.cupom_pct != null && !CUPONS_ACEITOS.includes(entrada.cupom_pct))
    return invalida("O cupom deve ser de 5%, 10% ou 15%.");
  // R23: a adesão combinada vai de zero para cima.
  for (const adesao of Object.values(entrada.adesoes ?? {}))
    if (adesao != null && !inteiroNaoNegativo(adesao))
      return invalida("A adesão combinada deve ser um valor de zero para cima.");
  return null;
}

/** R1 a R3. */
async function acharRegional(
  entrada: EntradaCotacao,
  fonte: FonteDeDados,
): Promise<Regional | ResultadoErro> {
  const [base, regionais] = await Promise.all([fonte.base(entrada.base), fonte.regionais()]);
  if (!base) return erro("base_inexistente", "A base de quem está cotando não existe.");

  const uf = entrada.uf?.trim().toUpperCase();

  if (!uf) {
    const unica = base.regionais.length === 1 ? base.regionais[0] : null;
    const regional = regionais.find((r) => r.id === unica);
    return regional ?? erro("uf_obrigatoria", "Escolha o estado de circulação.");
  }

  const regional = regionais.find((r) => r.ufs.some((sigla) => sigla.toUpperCase() === uf));
  if (!regional) return erro("uf_sem_regional", `O estado ${uf} não pertence a nenhuma regional.`);
  if (!base.regionais.includes(regional.id))
    return erro(
      "regional_fora_da_base",
      `A base ${base.nome} não atende a regional ${regional.nome}.`,
    );
  return regional;
}

/** R4: vigente na data; se houver mais de uma, a de início mais recente. */
export function escolherTabela(tabelas: Tabela[], data: string): Tabela | null {
  return (
    tabelas
      .filter((t) => t.vigente_de <= data && (!t.vigente_ate || data <= t.vigente_ate))
      .sort((a, b) => b.vigente_de.localeCompare(a.vigente_de))[0] ?? null
  );
}

/** R8: versão exata, depois família mais longa, depois menor desempate. */
function acharNaLista(
  marcas: MarcaNaLista[],
  modelo: string,
  categorias: Categoria[],
): MarcaNaLista | null {
  const alvo = normalizar(modelo);
  if (!alvo) return null;
  const desempate = new Map(categorias.map((c) => [c.id, c.desempate]));

  const candidatas = marcas
    .filter((m) => desempate.has(m.categoria))
    .map((marca) => {
      const versaoExata = marca.versoes.some((v) => normalizar(v) === alvo);
      const familias = marca.familias
        .map(normalizar)
        .filter((f) => f && alvo.startsWith(f))
        .map((f) => f.length);
      return { marca, forca: versaoExata ? Number.MAX_SAFE_INTEGER : Math.max(0, ...familias) };
    })
    .filter((c) => c.forca > 0)
    .sort(
      (a, b) =>
        b.forca - a.forca ||
        desempate.get(a.marca.categoria)! - desempate.get(b.marca.categoria)!,
    );

  return candidatas[0]?.marca ?? null;
}

/** R19 a R24: valores de um plano com os adicionais, o cupom e a adesão combinada. */
function cotarPlano(
  plano: PlanoNaRegional,
  mensalidade: number,
  adesaoDeTabela: number,
  entrada: EntradaCotacao,
): PlanoCotado | ResultadoErro {
  const pedidos = new Set(entrada.adicionais?.[plano.id] ?? []);
  const marcados = plano.adicionais.filter((a) => pedidos.has(a.id));

  // R21: a fonte devolve o conflito nos dois sentidos.
  for (const um of marcados) {
    const outro = marcados.find((a) => a.id !== um.id && um.conflita_com.includes(a.id));
    if (outro)
      return erro(
        "adicionais_conflitantes",
        `No plano ${plano.nome}, "${um.nome}" e "${outro.nome}" não podem ir juntos.`,
      );
  }

  const soma = marcados.reduce((total, a) => total + a.preco_centavos, 0);
  const cupom = entrada.cupom_pct ?? null;
  const cheia = mensalidade + soma;

  return {
    plano: plano.id,
    nome: plano.nome,
    descricao: plano.descricao,
    selecionado: entrada.plano === plano.id,
    servicos: plano.servicos.map((s) => (s.detalhe ? `${s.nome} — ${s.detalhe}` : s.nome)),
    adicionais: plano.adicionais.map((a) => ({
      id: a.id,
      nome: a.nome,
      preco_centavos: a.preco_centavos,
      marcado: pedidos.has(a.id),
    })),
    mensalidade_original_centavos: mensalidade,
    adicionais_centavos: soma,
    cupom_pct: cupom,
    mensalidade_final_centavos: cupom ? dividirArredondando(cheia * (100 - cupom), 100) : cheia,
    adesao_original_centavos: adesaoDeTabela,
    adesao_final_centavos: entrada.adesoes?.[plano.id] ?? adesaoDeTabela,
  };
}

/** Calcula uma cotação pelas regras R1 a R25 do playbook. Não grava nada. */
export async function cotar(
  entrada: EntradaCotacao,
  fonte: FonteDeDados,
): Promise<ResultadoCotacao> {
  const invalida = validarEntrada(entrada);
  if (invalida) return invalida;

  // Leituras independentes vão juntas: cada ida ao banco atrasa a tela do vendedor.
  const [regional, todasCategorias] = await Promise.all([
    acharRegional(entrada, fonte),
    fonte.categorias(),
  ]);
  if ("status" in regional) return regional;

  const [tabelas, planosDaRegional] = await Promise.all([
    fonte.tabelasDaRegional(regional.id),
    fonte.planosDaRegional(regional.id),
  ]);
  const tabela = escolherTabela(tabelas, entrada.data);
  if (!tabela)
    return erro(
      "sem_tabela_vigente",
      `A regional ${regional.nome} não tem tabela de preços vigente nessa data.`,
    );

  const contexto = {
    regional: regional.id,
    regional_nome: regional.nome,
    tabela: tabela.id,
    tabela_nome: tabela.nome,
  };

  // R5: só as categorias em que esse tipo de veículo pode cair.
  const categorias = todasCategorias.filter((c) => c.tipo_veiculo === entrada.tipo);
  let categoria: Categoria | undefined;

  if (entrada.tipo === "caminhao") {
    // Caminhão não consulta lista.
    categoria = categorias[0];
  } else {
    const marcas = await fonte.marcaNaLista(tabela.lista_id, normalizar(entrada.marca ?? ""));
    const achada = acharNaLista(marcas, entrada.modelo ?? "", categorias);
    categoria = categorias.find((c) => c.id === achada?.categoria);

    // R9: sem ano informado, não confere.
    if (
      categoria &&
      achada?.ano_minimo != null &&
      entrada.ano_modelo != null &&
      entrada.ano_modelo < achada.ano_minimo
    )
      return {
        status: "fora_da_tabela",
        ...contexto,
        categoria: categoria.id,
        categoria_nome: categoria.nome,
        motivo: "ano_nao_coberto",
        mensagem: `Para essa marca, cobrimos veículos a partir de ${achada.ano_minimo}.`,
        teto_centavos: null,
        cobre_desde: achada.ano_minimo,
      };
  }

  if (!categoria)
    return {
      status: "fora_da_tabela",
      ...contexto,
      categoria: null,
      categoria_nome: null,
      motivo: "nao_coberto",
      mensagem: "Sem plano disponível para esse veículo.",
      teto_centavos: null,
      cobre_desde: null,
    };

  const contextoDaCategoria = {
    ...contexto,
    categoria: categoria.id,
    categoria_nome: categoria.nome,
  };
  const valor = entrada.valor_fipe_centavos;
  const faixas = await fonte.faixas(tabela.id, categoria.id);
  const teto = faixas.length ? Math.max(...faixas.map((f) => f.fipe_ate_centavos)) : null;

  // R11: acima do teto não cota.
  if (teto !== null && valor > teto)
    return {
      status: "fora_da_tabela",
      ...contextoDaCategoria,
      motivo: "acima_do_teto",
      mensagem: `O valor FIPE passa do teto de ${emReais(teto)} para ${categoria.nome}.`,
      teto_centavos: teto,
      cobre_desde: null,
    };

  // R10: as duas pontas são da faixa.
  const faixa = faixas.find((f) => f.fipe_de_centavos <= valor && valor <= f.fipe_ate_centavos);
  if (!faixa)
    return {
      status: "fora_da_tabela",
      ...contextoDaCategoria,
      motivo: "sem_faixa",
      mensagem: faixas.length
        ? `Não há faixa de preço para esse valor em ${categoria.nome}.`
        : `Ainda não temos preço para ${categoria.nome} nessa regional.`,
      teto_centavos: null,
      cobre_desde: null,
    };

  // R12 e R13.
  const disponiveis = planosDaRegional
    .filter((p) => faixa.mensalidades[p.id] != null)
    .sort((a, b) => a.ordem - b.ordem);
  if (!disponiveis.length)
    return erro("sem_plano_na_faixa", "Nenhum plano tem preço para essa faixa de valor.");
  if (entrada.plano && !disponiveis.some((p) => p.id === entrada.plano))
    return erro("plano_indisponivel", "O plano escolhido não está disponível para esse veículo.");

  // R14.
  const adesaoDeTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  const planos: PlanoCotado[] = [];
  for (const plano of disponiveis) {
    const cotado = cotarPlano(plano, faixa.mensalidades[plano.id], adesaoDeTabela, entrada);
    if ("status" in cotado) return cotado;
    planos.push(cotado);
  }

  const regra = faixa.participacao;
  return {
    status: "ok",
    ...contextoDaCategoria,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    // R15.
    participacao:
      regra.tipo === "fixa"
        ? { tipo: "fixa", bps: null, valor_centavos: regra.centavos }
        : {
            tipo: "percentual",
            bps: regra.bps,
            valor_centavos: dividirArredondando(valor * regra.bps, 10_000),
          },
    cobra_rastreador: faixa.cobra_rastreador,
    adesao_original_centavos: adesaoDeTabela,
    // R23: a do plano escolhido; sem escolha, a de tabela.
    adesao_final_centavos:
      planos.find((p) => p.selecionado)?.adesao_final_centavos ?? adesaoDeTabela,
    planos,
    valida_ate: somarDias(entrada.data, DIAS_DE_VALIDADE),
  };
}
