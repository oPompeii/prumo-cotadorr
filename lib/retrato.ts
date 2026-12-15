import type { ResultadoForaDaTabela, ResultadoOk } from "./cotacao/tipos";

/** O que o app manda gravar. Número, datas e vendedor são carimbados pelo banco. */
export interface RetratoParaGravar {
  /** Versão do formato: retratos antigos nunca são convertidos. */
  formato: 1;
  cliente: { nome: string };
  veiculo: {
    placa: string | null;
    tipo: string;
    marca: string;
    modelo: string;
    ano_modelo: number | null;
    valor_fipe_centavos: number;
    uf: string | null;
  };
  base: { id: string; nome: string };
  resultado: ResultadoOk | ResultadoForaDaTabela;
}

/** Retrato como está no banco (R26). */
export interface Retrato extends RetratoParaGravar {
  numero: number;
  criada_em: string;
  data: string;
  valida_ate: string;
  vendedor: { nome: string; whatsapp: string };
}
