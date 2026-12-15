import { nomeDaEtapa } from "./dominio";
import { hoje, numeroDaProposta } from "./formato";

export interface Aberta {
  id: string;
  cliente_nome: string;
  etapa: string;
  etapa_em: string;
}

export interface Cotada {
  numero: number;
  negociacao_id: string;
  valida_ate: string;
  situacao: string;
  negociacoes: { cliente_nome: string };
}

export interface Pendencia {
  /** Negociação que o botão abre. */
  id: string;
  titulo: string;
  detalhe: string;
  acao: string;
}

const DIAS_PARADA = 3;
const MAXIMO = 6;
const UM_DIA = 86_400_000;

/**
 * Uma pendência por negociação aberta: primeiro as propostas, depois quem está parado.
 * `cotadas` vem da mais nova para a mais antiga e só a última de cada negociação conta.
 */
export function listarPendencias(
  cotadas: Cotada[],
  abertas: Aberta[],
  dia = hoje(),
  agora = Date.now(),
): Pendencia[] {
  const amanha = new Date(Date.parse(`${dia}T00:00:00Z`) + UM_DIA).toISOString().slice(0, 10);
  const vistas = new Set<string>();
  const pendencias: Pendencia[] = [];

  for (const c of cotadas) {
    if (vistas.has(c.negociacao_id)) continue;
    vistas.add(c.negociacao_id);
    const titulo =
      c.situacao === "fora_da_tabela"
        ? "Fora da tabela"
        : c.valida_ate < dia
          ? "Proposta vencida"
          : c.valida_ate === dia
            ? "Proposta vence hoje"
            : c.valida_ate === amanha
              ? "Proposta vence amanhã"
              : null;
    if (titulo)
      pendencias.push({
        id: c.negociacao_id,
        titulo,
        detalhe: `${c.negociacoes.cliente_nome}, proposta nº ${numeroDaProposta(c.numero)}`,
        acao: c.situacao === "fora_da_tabela" ? "Ver motivo" : "Renovar",
      });
  }

  const listadas = new Set(pendencias.map((p) => p.id));
  for (const n of abertas) {
    const dias = Math.floor((agora - Date.parse(n.etapa_em)) / UM_DIA);
    if (dias >= DIAS_PARADA && !listadas.has(n.id))
      pendencias.push({
        id: n.id,
        titulo: `Na mesma etapa há ${dias} dias`,
        detalhe: `${n.cliente_nome}, ${nomeDaEtapa(n.etapa)}`,
        acao: "Abrir",
      });
  }
  return pendencias.slice(0, MAXIMO);
}
