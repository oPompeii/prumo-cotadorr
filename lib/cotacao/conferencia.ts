import type { ResultadoCotacao } from "./tipos";

/** Reduz o resultado do motor ao formato `esperado` dos casos de conferência. */
export function resumirParaConferencia(resultado: ResultadoCotacao): Record<string, unknown> {
  if (resultado.status === "erro") return { status: "erro", codigo: resultado.codigo };

  const { status, regional, tabela, categoria } = resultado;
  if (resultado.status === "fora_da_tabela") {
    const { motivo, teto_centavos, cobre_desde } = resultado;
    return { status, regional, tabela, categoria, motivo, teto_centavos, cobre_desde };
  }

  return {
    status,
    regional,
    tabela,
    categoria,
    faixa: resultado.faixa,
    participacao: resultado.participacao,
    cobra_rastreador: resultado.cobra_rastreador,
    adesao_final_centavos: resultado.adesao_final_centavos,
    planos: resultado.planos.map((p) => ({
      plano: p.plano,
      selecionado: p.selecionado,
      qtd_servicos: p.servicos.length,
      adicionais_marcados: p.adicionais.filter((a) => a.marcado).map((a) => a.id),
      mensalidade_original_centavos: p.mensalidade_original_centavos,
      adicionais_centavos: p.adicionais_centavos,
      mensalidade_final_centavos: p.mensalidade_final_centavos,
      adesao_original_centavos: p.adesao_original_centavos,
      adesao_final_centavos: p.adesao_final_centavos,
    })),
    valida_ate: resultado.valida_ate,
  };
}

export interface Diferenca {
  campo: string;
  esperado: unknown;
  obtido: unknown;
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

/** Lista as diferenças entre o esperado e o obtido, com o caminho de cada campo. */
export function compararComEsperado(
  esperado: unknown,
  obtido: unknown,
  caminho = "",
): Diferenca[] {
  if (ehObjeto(esperado) && ehObjeto(obtido)) {
    const campos = new Set([...Object.keys(esperado), ...Object.keys(obtido)]);
    return [...campos].flatMap((campo) =>
      compararComEsperado(esperado[campo], obtido[campo], caminho ? `${caminho}.${campo}` : campo),
    );
  }
  return esperado === obtido ? [] : [{ campo: caminho, esperado, obtido }];
}
