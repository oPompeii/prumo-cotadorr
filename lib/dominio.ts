import type { MotivoForaDaTabela, TipoVeiculo } from "./cotacao/tipos";

export const ETAPAS = [
  { id: "novo_lead", nome: "Novo lead" },
  { id: "cotacao", nome: "Cotação" },
  { id: "em_negociacao", nome: "Em negociação" },
  { id: "venda", nome: "Venda" },
  { id: "perdida", nome: "Perdida" },
] as const;

export type Etapa = (typeof ETAPAS)[number]["id"];
export const IDS_ETAPAS = ETAPAS.map((e) => e.id) as [Etapa, ...Etapa[]];
export const nomeDaEtapa = (id: string) => ETAPAS.find((e) => e.id === id)?.nome ?? id;

export const TIPOS: { id: TipoVeiculo; nome: string }[] = [
  { id: "carro", nome: "Carro" },
  { id: "moto", nome: "Moto" },
  { id: "caminhao", nome: "Caminhão" },
];

/** Estados do Brasil: a geografia é fixa; a qual regional pertencem está no banco. */
export const ESTADOS: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AM: "Amazonas",
  AP: "Amapá",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MG: "Minas Gerais",
  MS: "Mato Grosso do Sul",
  MT: "Mato Grosso",
  PA: "Pará",
  PB: "Paraíba",
  PE: "Pernambuco",
  PI: "Piauí",
  PR: "Paraná",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RO: "Rondônia",
  RR: "Roraima",
  RS: "Rio Grande do Sul",
  SC: "Santa Catarina",
  SE: "Sergipe",
  SP: "São Paulo",
  TO: "Tocantins",
};

export const NOME_DO_MOTIVO: Record<MotivoForaDaTabela, string> = {
  nao_coberto: "Veículo sem cobertura",
  ano_nao_coberto: "Ano não coberto",
  sem_faixa: "Categoria sem preço",
  acima_do_teto: "Acima do teto",
};
