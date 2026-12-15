"use client";

import { useRef, useState } from "react";
import { useAcao } from "@/componentes/ui/avisos";
import { Aviso } from "@/componentes/ui/blocos";
import { Botao } from "@/componentes/ui/botao";
import { EntradaReais } from "@/componentes/ui/campo";
import { emReais } from "@/lib/formato";
import { salvarFaixas } from "../../acoes";
import type { Opcao } from "../../editores";

export interface FaixaEditavel {
  chave: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number | null;
  adesao_centavos: number | null;
  part_tipo: "fixa" | "percentual";
  part_centavos: number | null;
  part_bps: number | null;
  cobra_rastreador: boolean;
  /** Mensalidade por plano. Vazio: o plano não aparece nesta faixa. */
  mensalidades: Record<string, number | null>;
}

/**
 * O começo de cada faixa é sempre o fim da anterior mais um centavo, então a tabela
 * nunca fica com buraco nem sobreposição.
 */
function encadear(faixas: FaixaEditavel[]): FaixaEditavel[] {
  let inicio = faixas[0]?.fipe_de_centavos ?? 0;
  return faixas.map((f) => {
    const ajustada = { ...f, fipe_de_centavos: inicio };
    inicio = (f.fipe_ate_centavos ?? inicio) + 1;
    return ajustada;
  });
}

export function EditorFaixas({
  tabela,
  categoria,
  planos,
  iniciais,
}: {
  tabela: string;
  categoria: Opcao;
  planos: Opcao[];
  iniciais: FaixaEditavel[];
}) {
  const { pendente, executar } = useAcao();
  const [faixas, definirFaixas] = useState(iniciais);
  const [mudou, definirMudou] = useState(false);
  const proxima = useRef(0);

  function mudar(novas: FaixaEditavel[]) {
    definirFaixas(encadear(novas));
    definirMudou(true);
  }
  const editar = (indice: number, parte: Partial<FaixaEditavel>) =>
    mudar(faixas.map((f, i) => (i === indice ? { ...f, ...parte } : f)));

  function acrescentar() {
    const ultima = faixas.at(-1);
    const base: Omit<FaixaEditavel, "chave"> = ultima ?? {
      fipe_de_centavos: 0,
      fipe_ate_centavos: null,
      adesao_centavos: null,
      part_tipo: "percentual",
      part_centavos: null,
      part_bps: null,
      cobra_rastreador: false,
      mensalidades: {},
    };
    mudar([
      ...faixas,
      { ...base, chave: `nova-${proxima.current++}`, fipe_ate_centavos: null },
    ]);
  }

  function salvar() {
    executar(
      () =>
        salvarFaixas({
          tabela,
          categoria: categoria.id,
          faixas: faixas.map(({ mensalidades, ...f }) => ({
            fipe_de_centavos: f.fipe_de_centavos,
            fipe_ate_centavos: f.fipe_ate_centavos,
            adesao_centavos: f.adesao_centavos,
            part_tipo: f.part_tipo,
            part_centavos: f.part_centavos,
            part_bps: f.part_bps,
            cobra_rastreador: f.cobra_rastreador,
            mensalidades: Object.fromEntries(
              Object.entries(mensalidades).filter(([, valor]) => valor !== null),
            ),
          })),
        }),
      () => definirMudou(false),
    );
  }

  const teto = faixas.at(-1)?.fipe_ate_centavos;

  return (
    <div>
      <p className="mb-4 max-w-prose text-tinta-suave">
        {teto
          ? `O teto de ${categoria.nome} é o fim da última faixa: ${emReais(teto)}. Acima dele, o veículo sai como fora da tabela.`
          : `${categoria.nome} sem faixa sai sempre como fora da tabela.`}
      </p>
      {planos.length === 0 && (
        <Aviso tom="latao">
          Nenhum plano é para este tipo de veículo. Crie um em Planos para poder dar preço.
        </Aviso>
      )}
      <div className="relative overflow-x-auto rounded-lg border border-linha bg-papel">
        <table className="w-full text-left text-sm [&_.campo]:min-h-10 [&_td]:px-2 [&_td]:py-1.5 [&_th]:px-2 [&_th]:py-3">
          <thead className="border-b border-linha bg-concreto-claro text-tinta-suave">
            <tr className="[&_th]:font-semibold [&_th]:whitespace-nowrap">
              <th scope="col">FIPE de</th>
              <th scope="col">FIPE até (R$)</th>
              {planos.map((p) => (
                <th key={p.id} scope="col">
                  {p.nome} (R$)
                </th>
              ))}
              <th scope="col">Participação</th>
              <th scope="col">Adesão própria (R$)</th>
              <th scope="col">Rastreador</th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linha">
            {faixas.map((f, indice) => {
              const nome = `faixa ${indice + 1}`;
              return (
                <tr key={f.chave}>
                  <td className="whitespace-nowrap">{emReais(f.fipe_de_centavos)}</td>
                  <td>
                    <EntradaReais
                      className="min-w-32"
                      aria-label={`Fim da ${nome}`}
                      valor={f.fipe_ate_centavos}
                      aoMudar={(valor) => editar(indice, { fipe_ate_centavos: valor })}
                    />
                  </td>
                  {planos.map((p) => (
                    <td key={p.id}>
                      <EntradaReais
                        className="min-w-24"
                        aria-label={`Mensalidade ${p.nome} na ${nome}`}
                        valor={f.mensalidades[p.id] ?? null}
                        aoMudar={(valor) =>
                          editar(indice, { mensalidades: { ...f.mensalidades, [p.id]: valor } })
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <span className="flex gap-1">
                      <select
                        className="campo w-20! px-2!"
                        aria-label={`Tipo de participação da ${nome}`}
                        value={f.part_tipo}
                        onChange={(evento) =>
                          editar(indice, {
                            part_tipo: evento.target.value as FaixaEditavel["part_tipo"],
                          })
                        }
                      >
                        <option value="fixa">R$</option>
                        <option value="percentual">%</option>
                      </select>
                      {/* 7% é guardado como 700 centésimos, o mesmo formato de 7,00. */}
                      <EntradaReais
                        key={f.part_tipo}
                        className="min-w-24"
                        aria-label={`Participação da ${nome}`}
                        valor={f.part_tipo === "fixa" ? f.part_centavos : f.part_bps}
                        aoMudar={(valor) =>
                          editar(
                            indice,
                            f.part_tipo === "fixa" ? { part_centavos: valor } : { part_bps: valor },
                          )
                        }
                      />
                    </span>
                  </td>
                  <td>
                    <EntradaReais
                      className="min-w-24"
                      aria-label={`Adesão própria da ${nome}`}
                      placeholder="Padrão"
                      valor={f.adesao_centavos}
                      aoMudar={(valor) => editar(indice, { adesao_centavos: valor })}
                    />
                  </td>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      className="size-5 accent-cobalto"
                      aria-label={`Exige rastreador na ${nome}`}
                      checked={f.cobra_rastreador}
                      onChange={(evento) =>
                        editar(indice, { cobra_rastreador: evento.target.checked })
                      }
                    />
                  </td>
                  <td>
                    <Botao
                      variante="sutil"
                      pequeno
                      aria-label={`Tirar ${nome}`}
                      onClick={() => {
                        const restantes = faixas.filter((_, i) => i !== indice);
                        // Tirar a primeira não pode deixar o começo da tabela sem faixa.
                        if (indice === 0 && restantes[0])
                          restantes[0] = { ...restantes[0], fipe_de_centavos: f.fipe_de_centavos };
                        mudar(restantes);
                      }}
                    >
                      Tirar
                    </Botao>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="sticky bottom-20 mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-linha bg-papel p-4 lg:bottom-4">
        <Botao disabled={pendente || !mudou} onClick={salvar}>
          {pendente ? "Salvando…" : "Salvar faixas"}
        </Botao>
        <Botao variante="secundario" disabled={planos.length === 0} onClick={acrescentar}>
          Nova faixa
        </Botao>
        <span className="text-sm text-tinta-suave" aria-live="polite">
          {mudou ? "Há mudanças não salvas nesta categoria." : "Tudo salvo."}
        </span>
      </div>
    </div>
  );
}
