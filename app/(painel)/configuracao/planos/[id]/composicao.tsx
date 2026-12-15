"use client";

import { useState } from "react";
import { useAcao } from "@/componentes/ui/avisos";
import { Painel } from "@/componentes/ui/blocos";
import { Botao } from "@/componentes/ui/botao";
import { EntradaReais, Marcador } from "@/componentes/ui/campo";
import { salvarComposicao } from "../../acoes";
import type { Opcao } from "../../editores";

interface ServicoNoPlano {
  servico: string;
  detalhe: string;
}

export function EditorComposicao({
  plano,
  regional,
  servicos,
  adicionais,
  servicosIniciais,
  precosIniciais,
}: {
  plano: string;
  regional: string;
  servicos: Opcao[];
  adicionais: (Opcao & { preco_centavos: number })[];
  servicosIniciais: ServicoNoPlano[];
  /** Preço no plano, por id do adicional. Quem não está aqui não é oferecido. */
  precosIniciais: Record<string, number>;
}) {
  const { pendente, executar } = useAcao();
  const [lista, definirLista] = useState(servicosIniciais);
  const [precos, definirPrecos] = useState<Record<string, number | null>>(precosIniciais);
  const [mudou, definirMudou] = useState(false);

  const nomeDe = (id: string) => servicos.find((s) => s.id === id)?.nome ?? id;
  const disponiveis = servicos.filter((s) => !lista.some((item) => item.servico === s.id));

  function mudarLista(nova: ServicoNoPlano[]) {
    definirLista(nova);
    definirMudou(true);
  }

  function mover(indice: number, passo: number) {
    const nova = [...lista];
    [nova[indice], nova[indice + passo]] = [nova[indice + passo], nova[indice]];
    mudarLista(nova);
  }

  function mudarPreco(id: string, valor: number | null | undefined) {
    const novos = { ...precos };
    if (valor === undefined) delete novos[id];
    else novos[id] = valor;
    definirPrecos(novos);
    definirMudou(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <Painel titulo={`Serviços inclusos (${lista.length})`}>
        <ol className="mb-4 divide-y divide-linha">
          {lista.map((item, indice) => (
            <li
              key={item.servico}
              className="grid items-center gap-2 py-2 md:grid-cols-[1fr_16rem_auto]"
            >
              <span>{nomeDe(item.servico)}</span>
              <input
                className="campo"
                aria-label={`Detalhe de ${nomeDe(item.servico)}`}
                placeholder="Detalhe (opcional)"
                maxLength={200}
                value={item.detalhe}
                onChange={(evento) =>
                  mudarLista(
                    lista.map((s, i) => (i === indice ? { ...s, detalhe: evento.target.value } : s)),
                  )
                }
              />
              <span className="flex gap-1">
                <Botao
                  variante="sutil"
                  pequeno
                  disabled={indice === 0}
                  aria-label={`Subir ${nomeDe(item.servico)}`}
                  onClick={() => mover(indice, -1)}
                >
                  ↑
                </Botao>
                <Botao
                  variante="sutil"
                  pequeno
                  disabled={indice === lista.length - 1}
                  aria-label={`Descer ${nomeDe(item.servico)}`}
                  onClick={() => mover(indice, 1)}
                >
                  ↓
                </Botao>
                <Botao
                  variante="sutil"
                  pequeno
                  aria-label={`Tirar ${nomeDe(item.servico)}`}
                  onClick={() => mudarLista(lista.filter((_, i) => i !== indice))}
                >
                  Tirar
                </Botao>
              </span>
            </li>
          ))}
        </ol>
        {disponiveis.length > 0 && (
          <select
            className="campo max-w-xl"
            aria-label="Incluir um serviço"
            value=""
            onChange={(evento) =>
              mudarLista([...lista, { servico: evento.target.value, detalhe: "" }])
            }
          >
            <option value="">Incluir um serviço…</option>
            {disponiveis.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        )}
      </Painel>

      <Painel titulo="Adicionais oferecidos">
        <ul className="divide-y divide-linha">
          {adicionais.map((a) => {
            const oferecido = a.id in precos;
            return (
              <li key={a.id} className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_11rem]">
                <Marcador
                  rotulo={a.nome}
                  checked={oferecido}
                  onChange={() => mudarPreco(a.id, oferecido ? undefined : a.preco_centavos)}
                />
                <EntradaReais
                  aria-label={`Preço de ${a.nome} neste plano`}
                  disabled={!oferecido}
                  valor={oferecido ? precos[a.id] : a.preco_centavos}
                  aoMudar={(valor) => mudarPreco(a.id, valor)}
                />
              </li>
            );
          })}
        </ul>
      </Painel>

      <div className="sticky bottom-20 flex items-center gap-4 rounded-lg border border-linha bg-papel p-4 shadow-barra lg:bottom-4">
        <Botao
          disabled={pendente || !mudou}
          onClick={() =>
            executar(
              () =>
                salvarComposicao({
                  plano,
                  regional,
                  servicos: lista,
                  // A ordem dos adicionais na proposta é a do cadastro.
                  adicionais: adicionais
                    .filter((a) => a.id in precos)
                    .map((a) => ({ adicional: a.id, preco_centavos: precos[a.id] })),
                }),
              () => definirMudou(false),
            )
          }
        >
          {pendente ? "Salvando…" : "Salvar composição"}
        </Botao>
        <span className="text-sm text-tinta-suave" aria-live="polite">
          {mudou ? "Há mudanças não salvas nesta regional." : "Tudo salvo."}
        </span>
      </div>
    </div>
  );
}
