/** Tipos do motor de cotação. Todo valor em dinheiro é inteiro, em centavos. */

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export interface Base {
  id: string;
  nome: string;
  /** Regionais que a base atende. */
  regionais: string[];
}

export interface Categoria {
  id: string;
  nome: string;
  tipo_veiculo: TipoVeiculo;
  desempate: number;
}

export interface Tabela {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_id: string;
}

export type RegraParticipacao =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export interface Faixa {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: RegraParticipacao;
  cobra_rastreador: boolean;
  /** Mensalidade em centavos, por id do plano. */
  mensalidades: Record<string, number>;
}

/** Uma marca dentro de uma categoria da lista de veículos. */
export interface MarcaNaLista {
  categoria: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
}

export interface AdicionalOferecido {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

/** Plano já com a composição da regional consultada. */
export interface PlanoNaRegional {
  id: string;
  nome: string;
  descricao: string;
  ordem: number;
  servicos: { nome: string; detalhe: string | null }[];
  adicionais: AdicionalOferecido[];
}

/** De onde o motor lê as tabelas. Implementada em memória (testes) e no Supabase (app). */
export interface FonteDeDados {
  base(id: string): Promise<Base | null>;
  regionais(): Promise<Regional[]>;
  categorias(): Promise<Categoria[]>;
  tabelasDaRegional(regional: string): Promise<Tabela[]>;
  marcaNaLista(lista: string, marcaNormalizada: string): Promise<MarcaNaLista[]>;
  faixas(tabela: string, categoria: string): Promise<Faixa[]>;
  /** Só os planos que atendem a regional. */
  planosDaRegional(regional: string): Promise<PlanoNaRegional[]>;
}

export interface EntradaCotacao {
  data: string;
  base: string;
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  plano?: string | null;
  /** Ids dos adicionais marcados, por plano. */
  adicionais?: Record<string, string[]> | null;
  /** Adesão combinada em centavos, por plano. */
  adesoes?: Record<string, number> | null;
  cupom_pct?: number | null;
}

export type CodigoErro =
  | "entrada_invalida"
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "base_inexistente"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoForaDaTabela =
  | "nao_coberto"
  | "ano_nao_coberto"
  | "sem_faixa"
  | "acima_do_teto";

export interface AdicionalCotado {
  id: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
}

export interface PlanoCotado {
  plano: string;
  nome: string;
  descricao: string;
  selecionado: boolean;
  servicos: string[];
  adicionais: AdicionalCotado[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

interface Contexto {
  regional: string;
  regional_nome: string;
  tabela: string;
  tabela_nome: string;
}

export interface ResultadoErro {
  status: "erro";
  codigo: CodigoErro;
  mensagem: string;
}

export interface ResultadoForaDaTabela extends Contexto {
  status: "fora_da_tabela";
  categoria: string | null;
  categoria_nome: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
}

export interface ResultadoOk extends Contexto {
  status: "ok";
  categoria: string;
  categoria_nome: string;
  faixa: [number, number];
  participacao: {
    tipo: "fixa" | "percentual";
    bps: number | null;
    valor_centavos: number;
  };
  cobra_rastreador: boolean;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  planos: PlanoCotado[];
  valida_ate: string;
}

export type ResultadoCotacao = ResultadoErro | ResultadoForaDaTabela | ResultadoOk;
