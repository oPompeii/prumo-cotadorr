"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { DialogoPerda, SeletorEtapa } from "@/componentes/seletor-etapa";
import { useAviso } from "@/componentes/ui/avisos";
import { ETAPAS, type Etapa } from "@/lib/dominio";
import { emReais } from "@/lib/formato";
import { mudarEtapa } from "./acoes";
import type { CartaoFunil } from "./page";

const COR_DA_COLUNA: Record<Etapa, string> = {
  novo_lead: "border-t-[#8592ab]",
  cotacao: "border-t-cobalto",
  em_negociacao: "border-t-latao",
  venda: "border-t-verde",
  perdida: "border-t-vermelho",
};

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
      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8 xl:mx-0 xl:grid xl:grid-cols-5 xl:px-0">
        {ETAPAS.map((etapa) => {
          const daEtapa = visiveis.filter((c) => c.etapa === etapa.id);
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
              className={`flex min-h-48 w-[80vw] max-w-80 shrink-0 snap-start flex-col gap-3 rounded-md border-t-4 p-3 xl:w-auto xl:max-w-none ${COR_DA_COLUNA[etapa.id]} ${alvo === etapa.id ? "bg-cobalto-claro" : "bg-concreto"}`}
            >
              <h2 className="flex justify-between font-bold">
                {etapa.nome}
                <span className="text-tinta-suave">{daEtapa.length}</span>
              </h2>
              {daEtapa.map((cartao) => (
                <article
                  key={cartao.id}
                  draggable
                  onDragStart={(evento) => {
                    evento.dataTransfer.setData("text/plain", cartao.id);
                    evento.dataTransfer.effectAllowed = "move";
                  }}
                  className="cursor-grab rounded-md border border-linha bg-papel p-3 active:cursor-grabbing"
                >
                  <h3 className="font-bold">
                    <Link
                      href={`/negociacoes/${cartao.id}`}
                      draggable={false}
                      className="text-cobalto hover:underline"
                    >
                      {cartao.cliente_nome}
                    </Link>
                  </h3>
                  <p className="text-sm leading-snug">
                    {cartao.marca} {cartao.modelo}
                  </p>
                  <p className="mt-1 text-sm text-tinta-suave">
                    FIPE {emReais(cartao.valor_fipe_centavos)}
                  </p>
                  {mostrarVendedor && cartao.perfis && (
                    <p className="text-sm text-tinta-suave">Com {cartao.perfis.nome}</p>
                  )}
                  {cartao.motivo_perda && (
                    <p className="text-sm text-vermelho">Perda: {cartao.motivo_perda}</p>
                  )}
                  <div className="mt-2">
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
