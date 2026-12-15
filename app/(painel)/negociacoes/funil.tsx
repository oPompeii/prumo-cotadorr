"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { DialogoPerda, SeletorEtapa } from "@/componentes/seletor-etapa";
import { useAviso } from "@/componentes/ui/avisos";
import { Situacao } from "@/componentes/ui/blocos";
import { CampoSelecao, CampoTexto } from "@/componentes/ui/campo";
import { Icone } from "@/componentes/ui/icone";
import { ETAPAS, type Etapa } from "@/lib/dominio";
import { emReais } from "@/lib/formato";
import { mudarEtapa } from "./acoes";
import type { CartaoFunil } from "./page";

const SEMANA = 7 * 86_400_000;
const semAcento = (texto: string) =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function Funil({
  cartoes,
  mostrarVendedor,
}: {
  cartoes: CartaoFunil[];
  mostrarVendedor: boolean;
}) {
  const [visiveis, mover] = useOptimistic(
    cartoes,
    (atuais, mudanca: { id: string; etapa: Etapa }) =>
      atuais.map((c) => (c.id === mudanca.id ? { ...c, etapa: mudanca.etapa } : c)),
  );
  const [alvo, definirAlvo] = useState<Etapa | null>(null);
  const [perdendo, definirPerdendo] = useState<string | null>(null);
  const avisar = useAviso();

  const [busca, definirBusca] = useState("");
  /** Só mostra quem mudou de etapa depois deste instante. */
  const [desde, definirDesde] = useState(0);
  // No celular, uma etapa por vez: começa na primeira que tem alguém.
  const [aba, definirAba] = useState<Etapa>(
    () => ETAPAS.find((e) => cartoes.some((c) => c.etapa === e.id))?.id ?? "novo_lead",
  );
  const procurado = semAcento(busca.trim());
  const filtrados = visiveis.filter(
    (c) =>
      semAcento(`${c.cliente_nome} ${c.marca} ${c.modelo}`).includes(procurado) &&
      Date.parse(c.etapa_em) >= desde,
  );

  function soltar(id: string, etapa: Etapa) {
    definirAlvo(null);
    const cartao = visiveis.find((c) => c.id === id);
    if (!cartao || cartao.etapa === etapa) return;
    if (etapa === "perdida") return definirPerdendo(id);
    startTransition(async () => {
      mover({ id, etapa });
      try {
        const resposta = await mudarEtapa({ id, etapa });
        if (resposta.mensagem) avisar(resposta.mensagem, !resposta.ok);
      } catch {
        avisar("Não deu para mover. Tente de novo.", true);
      }
    });
  }

  return (
    <>
      <div className="mb-5 grid gap-3 sm:max-w-xl sm:grid-cols-[1fr_13rem]">
        <CampoTexto
          rotulo="Buscar cliente ou veículo"
          type="search"
          placeholder="Ex.: Carlos ou Onix"
          value={busca}
          onChange={(evento) => definirBusca(evento.target.value)}
        />
        <CampoSelecao
          rotulo="Período"
          defaultValue=""
          onChange={(evento) => definirDesde(evento.target.value ? Date.now() - SEMANA : 0)}
        >
          <option value="">Todo o funil</option>
          <option value="semana">Últimos 7 dias</option>
        </CampoSelecao>
      </div>

      <div
        role="group"
        aria-label="Etapa"
        className="relative -mx-4 mb-4 flex overflow-x-auto border-b border-linha px-4 sm:-mx-8 sm:px-8 lg:hidden"
      >
        {ETAPAS.map((etapa) => (
          <button
            key={etapa.id}
            type="button"
            aria-pressed={aba === etapa.id}
            onClick={() => definirAba(etapa.id)}
            className="min-h-12 shrink-0 border-b-3 border-transparent px-3.5 font-semibold text-tinta-suave aria-pressed:border-cobalto aria-pressed:font-extrabold aria-pressed:text-cobalto"
          >
            {etapa.nome} {filtrados.filter((c) => c.etapa === etapa.id).length}
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[repeat(5,minmax(11rem,1fr))] lg:items-start lg:gap-3 lg:overflow-x-auto lg:pb-4">
        {ETAPAS.map((etapa) => {
          const daEtapa = filtrados.filter((c) => c.etapa === etapa.id);
          return (
            <section
              key={etapa.id}
              aria-label={`${etapa.nome}, ${daEtapa.length}`}
              onDragOver={(evento) => {
                evento.preventDefault();
                definirAlvo(etapa.id);
              }}
              onDragLeave={(evento) => {
                if (!evento.currentTarget.contains(evento.relatedTarget as Node)) definirAlvo(null);
              }}
              onDrop={(evento) => {
                evento.preventDefault();
                soltar(evento.dataTransfer.getData("text/plain"), etapa.id);
              }}
              className={`flex-col gap-3 lg:flex lg:min-h-48 lg:rounded-lg lg:p-3 ${aba === etapa.id ? "flex" : "hidden"} ${alvo === etapa.id ? "lg:bg-cobalto-claro" : "lg:bg-concreto"}`}
            >
              <h2 className="flex items-center justify-between max-lg:sr-only">
                <Situacao de={etapa.id} />
                <span className="pr-1 text-sm font-bold text-tinta-suave">{daEtapa.length}</span>
              </h2>
              {daEtapa.length === 0 && (
                <p className="py-6 text-center text-sm text-tinta-suave">Ninguém nesta etapa.</p>
              )}
              {daEtapa.map((cartao) => (
                <article
                  key={cartao.id}
                  draggable
                  onDragStart={(evento) => {
                    evento.dataTransfer.setData("text/plain", cartao.id);
                    evento.dataTransfer.effectAllowed = "move";
                  }}
                  className="rounded-lg border border-linha bg-papel p-3.5 shadow-sm lg:cursor-grab lg:active:cursor-grabbing"
                >
                  <h3 className="flex items-start justify-between gap-2 font-extrabold">
                    <Link
                      href={`/negociacoes/${cartao.id}`}
                      draggable={false}
                      className="min-w-0 hover:text-cobalto hover:underline"
                    >
                      {cartao.cliente_nome}
                    </Link>
                    <Icone nome="alca" className="size-5 text-tinta-suave max-lg:hidden" />
                  </h3>
                  <p className="text-sm leading-snug text-tinta-suave">
                    {cartao.marca} {cartao.modelo}
                  </p>
                  <p className="mt-1 text-sm text-tinta-suave">
                    FIPE{" "}
                    <strong className="text-tinta">{emReais(cartao.valor_fipe_centavos)}</strong>
                  </p>
                  {mostrarVendedor && cartao.perfis && (
                    <p className="text-sm text-tinta-suave">Com {cartao.perfis.nome}</p>
                  )}
                  {cartao.motivo_perda && (
                    <p className="text-sm text-vermelho">Perda: {cartao.motivo_perda}</p>
                  )}
                  <div className="mt-3">
                    <SeletorEtapa
                      id={cartao.id}
                      etapa={cartao.etapa}
                      rotulo={`Etapa de ${cartao.cliente_nome}`}
                    />
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      {perdendo && <DialogoPerda id={perdendo} aoFechar={() => definirPerdendo(null)} />}
    </>
  );
}
