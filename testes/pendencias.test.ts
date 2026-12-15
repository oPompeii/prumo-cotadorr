import { expect, test } from "vitest";
import { listarPendencias } from "@/lib/pendencias";

const cotada = (numero: number, negociacao: string, valida_ate: string, situacao = "ok") => ({
  numero,
  negociacao_id: negociacao,
  valida_ate,
  situacao,
  negociacoes: { cliente_nome: negociacao },
});
const aberta = (id: string, etapa_em: string) => ({
  id,
  cliente_nome: id,
  etapa: "cotacao",
  etapa_em,
});
const listar = (cotadas: Parameters<typeof listarPendencias>[0], abertas = [aberta("z", "2026-12-31T12:00:00Z")]) =>
  listarPendencias(cotadas, abertas, "2026-12-31", Date.parse("2026-12-31T12:00:00Z")).map(
    (p) => `${p.id}: ${p.titulo}`,
  );

test("avisa vencida, hoje, amanhã (na virada do ano) e fora da tabela", () => {
  expect(
    listar([
      cotada(5, "a", "2026-12-30"),
      cotada(4, "b", "2026-12-31"),
      cotada(3, "c", "2027-01-01"),
      cotada(2, "d", "2027-01-02"),
      cotada(1, "e", "2027-01-07", "fora_da_tabela"),
    ]),
  ).toEqual([
    "a: Proposta vencida",
    "b: Proposta vence hoje",
    "c: Proposta vence amanhã",
    "e: Fora da tabela",
  ]);
});

test("uma cotação nova resolve a pendência da antiga", () => {
  expect(listar([cotada(2, "a", "2027-01-07"), cotada(1, "a", "2026-12-01")])).toEqual([]);
});

test("negociação parada entra a partir de 3 dias e sem repetir", () => {
  const abertas = [aberta("a", "2026-12-20T12:00:00Z"), aberta("b", "2026-12-28T12:00:00Z"), aberta("c", "2026-12-29T12:00:00Z")];
  expect(listar([cotada(1, "a", "2026-12-27")], abertas)).toEqual([
    "a: Proposta vencida",
    "b: Na mesma etapa há 3 dias",
  ]);
});
