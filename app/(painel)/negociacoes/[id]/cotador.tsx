"use client";

import { useRef, useState, useTransition } from "react";
import { useAcao, useAviso } from "@/componentes/ui/avisos";
import { Aviso, Painel } from "@/componentes/ui/blocos";
import { Botao, BotaoLink } from "@/componentes/ui/botao";
import { CampoReais, Marcador } from "@/componentes/ui/campo";
import { CUPONS_ACEITOS } from "@/lib/cotacao/motor";
import type { PlanoCotado, ResultadoCotacao } from "@/lib/cotacao/tipos";
import { NOME_DO_MOTIVO } from "@/lib/dominio";
import { emReais } from "@/lib/formato";
import type { Escolhas } from "@/lib/negociacoes";
import { type CotacaoGerada, calcular, gerarCotacao } from "../acoes";

const SERVICOS_A_VISTA = 6;

export function Cotador({
  negociacao,
  inicial,
  escolhasIniciais,
}: {
  negociacao: string;
  inicial: ResultadoCotacao;
  escolhasIniciais: Escolhas;
}) {
  const [resultado, definirResultado] = useState(inicial);
  const [escolhas, definirEscolhas] = useState(escolhasIniciais);
  const [calculando, iniciar] = useTransition();
  const [gerada, definirGerada] = useState<CotacaoGerada | null>(null);
  const { pendente: gerando, executar } = useAcao();
  const avisar = useAviso();

  // Últimas escolhas que o motor aceitou: é para onde se volta numa recusa.
  const aceitas = useRef(escolhasIniciais);
  const pedido = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  function recalcular(novas: Escolhas, atraso = 0) {
    definirEscolhas(novas);
    definirGerada(null);
    const meu = ++pedido.current;
    clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      iniciar(async () => {
        const recusar = (mensagem: string) => {
          avisar(mensagem, true);
          definirEscolhas(aceitas.current);
        };
        try {
          const resposta = await calcular(negociacao, novas);
          // Chegou depois de outra mudança: a resposta que vale é a da última.
          if (meu !== pedido.current) return;
          if (!resposta.ok) return recusar(resposta.mensagem);
          if (resposta.dados.status === "erro") return recusar(resposta.dados.mensagem);
          aceitas.current = novas;
          definirResultado(resposta.dados);
        } catch {
          if (meu === pedido.current) recusar("Não deu para recalcular. Tente de novo.");
        }
      });
    }, atraso);
  }

  if (resultado.status === "erro")
    return (
      <Aviso tom="vermelho" titulo="Não dá para cotar ainda">
        <p>{resultado.mensagem}</p>
        <BotaoLink
          variante="secundario"
          pequeno
          className="mt-3"
          href={`/negociacoes/${negociacao}/editar`}
        >
          Corrigir os dados
        </BotaoLink>
      </Aviso>
    );

  const gerar = () =>
    executar(() => gerarCotacao(negociacao, escolhas), (nova) => definirGerada(nova));

  if (resultado.status === "fora_da_tabela")
    return (
      <Painel>
        <Aviso tom="latao" titulo={NOME_DO_MOTIVO[resultado.motivo]}>
          {resultado.mensagem}
        </Aviso>
        <p className="my-4 max-w-prose text-tinta-suave">
          Regional {resultado.regional_nome}, {resultado.tabela_nome}. Confira se marca, modelo, ano
          e valor estão como na tabela FIPE. Se estiverem, registre a cotação para guardar o motivo.
        </p>
        <div className="flex flex-wrap gap-2">
          <Botao onClick={gerar} disabled={gerando || gerada !== null}>
            {gerada ? "Registrada" : gerando ? "Registrando…" : "Registrar sem planos"}
          </Botao>
          <BotaoLink variante="secundario" href={`/negociacoes/${negociacao}/editar`}>
            Corrigir os dados
          </BotaoLink>
        </div>
      </Painel>
    );

  const escolhido = resultado.planos.find((p) => p.plano === escolhas.plano);
  const { participacao } = resultado;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-x-8 gap-y-2 rounded-lg bg-noite px-5 py-4 text-white">
        <Dado nome="Categoria" valor={resultado.categoria_nome} />
        <Dado nome="Regional" valor={resultado.regional_nome} />
        <Dado
          nome="Participação por evento"
          valor={`${emReais(participacao.valor_centavos)}${
            participacao.bps ? ` (${(participacao.bps / 100).toLocaleString("pt-BR")}% da FIPE)` : ""
          }`}
        />
        <Dado nome="Rastreador" valor={resultado.cobra_rastreador ? "Obrigatório" : "Não exigido"} />
      </div>

      <div
        className={`grid gap-4 ${resultado.planos.length > 1 ? "xl:grid-cols-2" : ""}`}
        aria-busy={calculando}
      >
        {resultado.planos.map((plano) => (
          <CartaoPlano
            key={plano.plano}
            plano={plano}
            escolhas={escolhas}
            aoMudar={recalcular}
            calculando={calculando}
          />
        ))}
      </div>

      <div className="sticky bottom-20 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border-2 border-cobalto bg-papel p-3 sm:gap-x-6 sm:p-4 lg:bottom-4">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="float-left mr-1 text-sm font-semibold sm:mr-2">
            Cupom<span className="sr-only sm:not-sr-only"> na mensalidade</span>
          </legend>
          {[null, ...CUPONS_ACEITOS].map((cupom) => (
            <button
              key={cupom ?? "nenhum"}
              type="button"
              aria-pressed={escolhas.cupom_pct === cupom}
              onClick={() => recalcular({ ...escolhas, cupom_pct: cupom })}
              className="min-h-10 rounded-md border border-[#8592ab] px-3 font-semibold aria-pressed:border-cobalto aria-pressed:bg-cobalto aria-pressed:text-white"
            >
              {cupom ? `${cupom}%` : "Sem"}
            </button>
          ))}
        </fieldset>
        <p className="min-w-0 flex-1 text-sm sm:text-base" aria-live="polite">
          {escolhido ? (
            <>
              <strong>{escolhido.nome}</strong>: {emReais(escolhido.mensalidade_final_centavos)} por
              mês, adesão de {emReais(escolhido.adesao_final_centavos)}
            </>
          ) : (
            <span className="text-tinta-suave">
              Nenhum plano escolhido: a proposta mostra todos para o cliente comparar.
            </span>
          )}
        </p>
        <Botao onClick={gerar} disabled={gerando || calculando || gerada !== null}>
          {gerada ? "Cotação gerada" : gerando ? "Gerando…" : "Gerar cotação"}
        </Botao>
      </div>
    </div>
  );
}

function Dado({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div>
      <p className="text-sm text-concreto">{nome}</p>
      <p className="font-semibold">{valor}</p>
    </div>
  );
}

function CartaoPlano({
  plano,
  escolhas,
  aoMudar,
  calculando,
}: {
  plano: PlanoCotado;
  escolhas: Escolhas;
  aoMudar: (novas: Escolhas, atraso?: number) => void;
  calculando: boolean;
}) {
  const escolhido = escolhas.plano === plano.plano;
  const marcados = escolhas.adicionais[plano.plano] ?? [];
  const mudou = plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;
  const adesao = escolhas.adesoes[plano.plano];

  function alternarAdicional(id: string) {
    const novos = marcados.includes(id) ? marcados.filter((m) => m !== id) : [...marcados, id];
    aoMudar({ ...escolhas, adicionais: { ...escolhas.adicionais, [plano.plano]: novos } });
  }

  function combinarAdesao(centavos: number | null) {
    const adesoes = { ...escolhas.adesoes };
    if (centavos === null) delete adesoes[plano.plano];
    else adesoes[plano.plano] = centavos;
    aoMudar({ ...escolhas, adesoes }, 500);
  }

  return (
    <article
      aria-label={`Plano ${plano.nome}`}
      className={`@container flex flex-col rounded-lg border-2 bg-papel p-5 ${escolhido ? "border-cobalto" : "border-linha"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="titulo text-xl text-noite">{plano.nome}</h3>
          <p className="text-tinta-suave">{plano.descricao}</p>
        </div>
        <Botao
          variante={escolhido ? "primario" : "secundario"}
          pequeno
          aria-pressed={escolhido}
          onClick={() => aoMudar({ ...escolhas, plano: escolhido ? null : plano.plano })}
        >
          {escolhido ? "✓ Escolhido" : "Escolher"}
        </Botao>
      </div>

      <p className={`mt-4 transition-opacity ${calculando ? "opacity-50" : ""}`}>
        <span className="titulo text-4xl text-noite">
          {emReais(plano.mensalidade_final_centavos)}
        </span>
        <span className="text-tinta-suave"> por mês</span>
        {mudou && (
          <span className="block text-sm text-tinta-suave">
            Tabela {emReais(plano.mensalidade_original_centavos)}
            {plano.adicionais_centavos > 0 &&
              `, mais ${emReais(plano.adicionais_centavos)} de adicionais`}
            {plano.cupom_pct && `, menos ${plano.cupom_pct}%`}
          </span>
        )}
      </p>

      <div className="mt-5 grid gap-6 @md:grid-cols-2">
        <div>
          <h4 className="mb-2 font-bold">{plano.servicos.length} serviços inclusos</h4>
          <ListaServicos servicos={plano.servicos.slice(0, SERVICOS_A_VISTA)} />
          {plano.servicos.length > SERVICOS_A_VISTA && (
            <details className="mt-1.5">
              <summary className="min-h-9 py-1 font-semibold text-cobalto">
                Ver mais {plano.servicos.length - SERVICOS_A_VISTA}
              </summary>
              <ListaServicos servicos={plano.servicos.slice(SERVICOS_A_VISTA)} />
            </details>
          )}
        </div>
        <div className="flex flex-col gap-5">
          {plano.adicionais.length > 0 && (
            <fieldset>
              <legend className="mb-1 font-bold">Adicionais</legend>
              {plano.adicionais.map((a) => (
                <Marcador
                  key={a.id}
                  rotulo={a.nome}
                  checked={marcados.includes(a.id)}
                  onChange={() => alternarAdicional(a.id)}
                  complemento={
                    <span className="text-sm whitespace-nowrap text-tinta-suave">
                      {a.preco_centavos ? `+ ${emReais(a.preco_centavos)}` : "Sem custo"}
                    </span>
                  }
                />
              ))}
            </fieldset>
          )}
          <CampoReais
            rotulo="Adesão combinada (R$)"
            valor={adesao ?? plano.adesao_original_centavos}
            aoMudar={combinarAdesao}
            dica={`Na tabela: ${emReais(plano.adesao_original_centavos)}. Aceita de zero para cima.`}
          />
        </div>
      </div>
    </article>
  );
}

function ListaServicos({ servicos }: { servicos: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {servicos.map((servico) => (
        <li key={servico} className="flex gap-2 leading-snug">
          <span aria-hidden="true" className="font-bold text-verde">
            ✓
          </span>
          {servico}
        </li>
      ))}
    </ul>
  );
}
