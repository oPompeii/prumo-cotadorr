import { describe, expect, it } from "vitest";
import { compararComEsperado, resumirParaConferencia } from "@/lib/cotacao/conferencia";
import { criarFonteJson } from "@/lib/cotacao/fonte-json";
import { cotar, dividirArredondando, normalizar } from "@/lib/cotacao/motor";
import type { EntradaCotacao, ResultadoOk } from "@/lib/cotacao/tipos";
import { lerDados } from "./dados";

const dados = lerDados();
const fonte = criarFonteJson(dados);
const casos = dados.casos_de_conferencia.casos;

const carroSP: EntradaCotacao = casos.find((c) => c.id === "P01")!.entrada;

async function cotarOk(entrada: EntradaCotacao, origem = fonte): Promise<ResultadoOk> {
  const resultado = await cotar(entrada, origem);
  if (resultado.status !== "ok") throw new Error(JSON.stringify(resultado));
  return resultado;
}

describe("casos de conferência", () => {
  it.each(casos.map((c) => [c.id, c.titulo, c] as const))("%s: %s", async (_id, _titulo, caso) => {
    const obtido = resumirParaConferencia(await cotar(caso.entrada, fonte));
    expect(obtido).toEqual(caso.esperado);
    expect(compararComEsperado(caso.esperado, obtido)).toEqual([]);
  });
});

describe("regional e base (R1 a R3)", () => {
  it("aceita o estado em minúscula", async () => {
    expect(await cotar({ ...carroSP, uf: "sp" }, fonte)).toMatchObject({ regional: "sudeste" });
  });

  it("recusa estado fora de qualquer regional", async () => {
    expect(await cotar({ ...carroSP, uf: "XX" }, fonte)).toMatchObject({ codigo: "uf_sem_regional" });
  });

  it("exige o estado quando a base atende mais de uma regional", async () => {
    expect(await cotar({ ...carroSP, uf: null }, fonte)).toMatchObject({ codigo: "uf_obrigatoria" });
  });

  it("dispensa o estado quando a base atende uma só, e recusa as outras", async () => {
    const alterados = lerDados();
    alterados.bases[0].regionais = ["sul"];
    const base = alterados.bases[0].id;
    const origem = criarFonteJson(alterados);
    expect(await cotar({ ...carroSP, base, uf: "" }, origem)).toMatchObject({ regional: "sul" });
    expect(await cotar({ ...carroSP, base }, origem)).toMatchObject({
      codigo: "regional_fora_da_base",
    });
  });

  it("recusa base inexistente", async () => {
    expect(await cotar({ ...carroSP, base: "nada" }, fonte)).toMatchObject({
      codigo: "base_inexistente",
    });
  });
});

describe("tabela vigente (R4)", () => {
  it.each([
    ["2026-09-18", "sudeste-2026-09-18"],
    ["2026-09-29", "sudeste-2026-09-18"],
    ["2026-09-30", "sudeste-2026-09-30"],
  ])("em %s vale %s", async (data, tabela) => {
    expect(await cotar({ ...carroSP, data }, fonte)).toMatchObject({ tabela });
  });

  it("sem tabela na data é erro", async () => {
    expect(await cotar({ ...carroSP, data: "2026-09-17" }, fonte)).toMatchObject({
      codigo: "sem_tabela_vigente",
    });
  });

  it("com duas vigentes, vence a de início mais recente", async () => {
    const alterados = lerDados();
    alterados.tabelas.find((t) => t.id === "sudeste-2026-09-18")!.vigente_ate = null;
    expect(await cotar(carroSP, criarFonteJson(alterados))).toMatchObject({
      tabela: "sudeste-2026-09-30",
    });
  });
});

describe("categoria do veículo (R5 a R9)", () => {
  it("normaliza como o playbook", () => {
    expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizar("CITROËN")).toBe("CITROEN");
  });

  it.each([
    ["T-Cross Sense 200 TSI 1.0 Flex 5p Aut.", "caminhonete_especial"],
    ["Gol City (Trend)/Titan 1.0 T. Flex 8V 4p", "carro"],
  ])("VW %s cai em %s", async (modelo, categoria) => {
    const entrada = { ...carroSP, plano: null, marca: "VW - VolksWagen", modelo };
    expect(await cotar(entrada, fonte)).toMatchObject({ categoria });
  });

  /** Acrescenta uma marca fictícia à lista, para controlar o que concorre. */
  function comMarca(itens: { categoria: string; versoes?: string[]; familias?: string[] }[]) {
    const alterados = lerDados();
    const lista = alterados.listas_de_veiculos["sudeste-2026-09-30"];
    for (const { categoria, versoes = [], familias = [] } of itens)
      lista[categoria].push({ marca: "Fictícia", versoes, familias, ano_minimo: null });
    return criarFonteJson(alterados);
  }
  const ficticio = { ...carroSP, plano: null, marca: "FICTICIA", modelo: "Alfa Beta 1.0" };

  it("versão exata vence família de outra categoria", async () => {
    const origem = comMarca([
      { categoria: "carro", versoes: ["ALFA BETA 1.0"] },
      { categoria: "caminhonete_especial", familias: ["ALFA BETA 1.0"] },
    ]);
    expect(await cotar(ficticio, origem)).toMatchObject({ categoria: "carro" });
  });

  it("entre famílias, vence a mais longa", async () => {
    const origem = comMarca([
      { categoria: "caminhonete_especial", familias: ["ALFA"] },
      { categoria: "carro", familias: ["ALFA BETA"] },
    ]);
    expect(await cotar(ficticio, origem)).toMatchObject({ categoria: "carro" });
  });

  it.each(["familias", "versoes"])("no empate de %s, vence o menor desempate", async (campo) => {
    const origem = comMarca([
      { categoria: "carro", [campo]: ["ALFA BETA 1.0"] },
      { categoria: "importado", [campo]: ["ALFA BETA 1.0"] },
    ]);
    expect(await cotar(ficticio, origem)).toMatchObject({ categoria: "importado" });
  });

  it("não procura moto na lista de carro", async () => {
    expect(await cotar({ ...carroSP, plano: null, tipo: "moto" }, fonte)).toMatchObject({
      motivo: "nao_coberto",
    });
  });

  it("confere o ano mínimo da marca e ignora quando não há ano", async () => {
    const lista = dados.listas_de_veiculos["sudeste-2026-09-30"].carro;
    const modelo = lista.find((m) => m.marca === "FORD")!.versoes[0];
    const ford = { ...carroSP, plano: null, marca: "Ford", modelo };
    expect(await cotar({ ...ford, ano_modelo: 1992 }, fonte)).toMatchObject({
      motivo: "ano_nao_coberto",
      cobre_desde: 1993,
    });
    expect(await cotar({ ...ford, ano_modelo: 1993 }, fonte)).toMatchObject({ status: "ok" });
    expect(await cotar({ ...ford, ano_modelo: null }, fonte)).toMatchObject({ status: "ok" });
  });
});

describe("faixa e teto (R10 e R11)", () => {
  it("as duas pontas são da faixa e um centavo acima do teto não cota", async () => {
    const com = (valor_fipe_centavos: number) => cotar({ ...carroSP, valor_fipe_centavos }, fonte);
    expect(await com(7_000_001)).toMatchObject({ faixa: [7_000_001, 8_000_000] });
    expect(await com(8_000_000)).toMatchObject({ faixa: [7_000_001, 8_000_000] });
    expect(await com(15_000_000)).toMatchObject({ status: "ok" });
    expect(await com(15_000_001)).toMatchObject({
      motivo: "acima_do_teto",
      teto_centavos: 15_000_000,
    });
  });

  it("caminhão e van saem sem faixa", async () => {
    expect(await cotar({ ...carroSP, tipo: "caminhao" }, fonte)).toMatchObject({
      categoria: "caminhao",
      motivo: "sem_faixa",
      teto_centavos: null,
    });
    const origem = comVan();
    expect(
      await cotar({ ...carroSP, plano: null, marca: "Fictícia", modelo: "Furgão" }, origem),
    ).toMatchObject({ categoria: "van", motivo: "sem_faixa" });
  });

  function comVan() {
    const alterados = lerDados();
    alterados.listas_de_veiculos["sudeste-2026-09-30"].van.push({
      marca: "Fictícia",
      ano_minimo: null,
      familias: ["FURGÃO"],
      versoes: [],
    });
    return criarFonteJson(alterados);
  }
});

describe("planos (R12 e R13)", () => {
  it("plano que não apareceu é indisponível", async () => {
    expect(await cotar({ ...carroSP, plano: "motocicleta" }, fonte)).toMatchObject({
      codigo: "plano_indisponivel",
    });
  });

  it("faixa sem plano que atenda a regional é erro", async () => {
    const alterados = lerDados();
    for (const plano of alterados.planos) plano.regionais = ["sul"];
    expect(await cotar(carroSP, criarFonteJson(alterados))).toMatchObject({
      codigo: "sem_plano_na_faixa",
    });
  });
});

describe("valores (R14 a R25)", () => {
  it("arredonda meio centavo para cima", async () => {
    expect(dividirArredondando(2_580_150 * 700, 10_000)).toBe(180_611);
    expect(dividirArredondando(26_467 * 90, 100)).toBe(23_820);
    expect(dividirArredondando(1, 2)).toBe(1);
    const resultado = await cotarOk({ ...carroSP, valor_fipe_centavos: 2_580_150 });
    expect(resultado.participacao.valor_centavos).toBe(180_611);
  });

  it("adesão da faixa vence a padrão da tabela, mesmo sendo zero", async () => {
    const alterados = lerDados();
    for (const tabela of alterados.tabelas)
      for (const faixa of tabela.faixas) faixa.adesao_centavos = 0;
    const resultado = await cotarOk(carroSP, criarFonteJson(alterados));
    expect(resultado.adesao_final_centavos).toBe(0);
  });

  it("monta o texto do serviço com o detalhe", async () => {
    const { planos } = await cotarOk(carroSP);
    expect(planos[1].servicos).toContain(
      "Guincho/Reboque (até 24 utilizações por ano, consulte regras) — 500km de ida e 500km de volta",
    );
  });

  it("ignora adicional que o plano não oferece e separa os marcados por plano", async () => {
    const { planos } = await cotarOk({
      ...carroSP,
      adicionais: { essencial: ["vidros_75", "inventado"], motocicleta: ["vidros_75"] },
    });
    expect(planos.map((p) => p.adicionais_centavos)).toEqual([6000, 0]);
    expect(planos[0].mensalidade_original_centavos).toBe(27_505);
  });

  it("recusa adicionais que se excluem, com o conflito cadastrado em um só lado", async () => {
    const alterados = lerDados();
    const [a, b] = alterados.adicionais;
    b.conflita_com = [a.id];
    for (const ordem of [
      [a.id, b.id],
      [b.id, a.id],
    ])
      expect(
        await cotar({ ...carroSP, adicionais: { essencial: ordem } }, criarFonteJson(alterados)),
      ).toMatchObject({ codigo: "adicionais_conflitantes" });
  });

  it("cupom incide sobre mensalidade mais adicionais, sem mexer em adesão e participação", async () => {
    const semCupom = await cotarOk(carroSP);
    const comCupom = await cotarOk({
      ...carroSP,
      cupom_pct: 15,
      adicionais: { principal: ["vidros_75"] },
    });
    // (329,05 + 60,00) × 85% = 330,6925
    expect(comCupom.planos[1].mensalidade_final_centavos).toBe(33_069);
    expect(comCupom.participacao).toEqual(semCupom.participacao);
    expect(comCupom.adesao_final_centavos).toBe(semCupom.adesao_final_centavos);
  });

  it.each([0, 7, 20, -5, 10.5])("recusa cupom de %s%%", async (cupom_pct) => {
    expect(await cotar({ ...carroSP, cupom_pct }, fonte)).toMatchObject({
      codigo: "entrada_invalida",
    });
  });

  it("combina a adesão por plano, inclusive zero, e guarda a original", async () => {
    const entrada = { ...carroSP, adesoes: { principal: 0, essencial: 10_000 } };
    const resultado = await cotarOk(entrada);
    expect(resultado.planos.map((p) => p.adesao_final_centavos)).toEqual([10_000, 0]);
    expect(resultado.planos.map((p) => p.adesao_original_centavos)).toEqual([24_999, 24_999]);
    expect(resultado.adesao_final_centavos).toBe(0);
    // Sem plano escolhido, a adesão da cotação é a de tabela.
    expect((await cotarOk({ ...entrada, plano: null })).adesao_final_centavos).toBe(24_999);
    expect(await cotar({ ...carroSP, adesoes: { principal: -1 } }, fonte)).toMatchObject({
      codigo: "entrada_invalida",
    });
  });

  it("vale por sete dias, virando o mês e o ano", async () => {
    expect((await cotarOk({ ...carroSP, data: "2026-12-28" })).valida_ate).toBe("2027-01-04");
  });
});
