"use client";

import { useRef, useState, useTransition } from "react";
import { useAcao, useAviso } from "@/componentes/ui/avisos";
import { Aviso, Painel } from "@/componentes/ui/blocos";
import { Botao, BotaoLink } from "@/componentes/ui/botao";
import { CampoReais, Marcador } from "@/componentes/ui/campo";
import { Icone } from "@/componentes/ui/icone";
import { CUPONS_ACEITOS } from "@/lib/cotacao/motor";
import type { PlanoCotado, ResultadoCotacao, ResultadoOk } from "@/lib/cotacao/tipos";
import { NOME_DO_MOTIVO } from "@/lib/dominio";
import { emReais } from "@/lib/formato";
import type { Escolhas } from "@/lib/negociacoes";
import { type CotacaoGerada, calcular, gerarCotacao } from "../acoes";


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
  // Plano que os ajustes editam e que o celular mostra.
  const [foco, definirFoco] = useState<string>();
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
  const ajustado =
    resultado.planos.find((p) => p.plano === (foco ?? escolhas.plano)) ?? resultado.planos[0];
  const marcados = escolhas.adicionais[ajustado.plano] ?? [];

  function escolher(plano: string) {
    definirFoco(plano);
    recalcular({ ...escolhas, plano: escolhas.plano === plano ? null : plano });
  }

  function alternarAdicional(id: string) {
    const novos = marcados.includes(id) ? marcados.filter((m) => m !== id) : [...marcados, id];
    recalcular({
      ...escolhas,
      adicionais: { ...escolhas.adicionais, [ajustado.plano]: novos },
    });
  }

  function combinarAdesao(centavos: number | null) {
    const adesoes = { ...escolhas.adesoes };
    if (centavos === null) delete adesoes[ajustado.plano];
    else adesoes[ajustado.plano] = centavos;
    recalcular({ ...escolhas, adesoes }, 500);
  }

  const quantos = escolhido?.adicionais.filter((a) => a.marcado).length ?? 0;

  return (
    <div className="pb-36 lg:pb-24">
      <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-2 text-sm [&_dd]:font-bold [&_dt]:text-tinta-suave">
        <Dado nome="Categoria" valor={resultado.categoria_nome} />
        <Dado nome="Regional" valor={resultado.regional_nome} />
        <Dado nome="Rastreador" valor={resultado.cobra_rastreador ? "Obrigatório" : "Não exigido"} />
      </dl>

      {resultado.planos.length > 1 && (
        <SeletorDePlano
          rotulo="Plano mostrado"
          planos={resultado.planos}
          atual={ajustado.plano}
          aoMudar={definirFoco}
          className="mb-4 md:hidden"
        />
      )}

      <div className="mb-4 grid items-start gap-4 md:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        {resultado.planos.map((plano) => (
          <CartaoPlano
            key={plano.plano}
            plano={plano}
            participacao={resultado.participacao}
            escolhido={plano.plano === escolhas.plano}
            aoEscolher={() => escolher(plano.plano)}
            calculando={calculando}
            className={plano.plano === ajustado.plano ? "" : "max-md:hidden"}
          />
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Painel titulo={resultado.planos.length > 1 ? `Ajustes do ${ajustado.nome}` : "Ajustes"}>
          {resultado.planos.length > 1 && (
            <SeletorDePlano
              rotulo="Plano a ajustar"
              planos={resultado.planos}
              atual={ajustado.plano}
              aoMudar={definirFoco}
              className="mb-4 max-md:hidden"
            />
          )}
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {ajustado.adicionais.length > 0 && (
              <fieldset>
                <legend className="mb-1 font-bold">Adicionais</legend>
                {ajustado.adicionais.map((a) => (
                  <Marcador
                    key={a.id}
                    rotulo={a.nome}
                    checked={marcados.includes(a.id)}
                    onChange={() => alternarAdicional(a.id)}
                    complemento={
                      <span className="text-sm font-bold whitespace-nowrap">
                        {a.preco_centavos ? `+ ${emReais(a.preco_centavos)}` : "Sem custo"}
                      </span>
                    }
                  />
                ))}
              </fieldset>
            )}
            {/* A chave separa o que foi digitado em cada plano. */}
            <CampoReais
              key={ajustado.plano}
              rotulo="Adesão combinada (R$)"
              valor={escolhas.adesoes[ajustado.plano] ?? ajustado.adesao_original_centavos}
              aoMudar={combinarAdesao}
              dica={`Na tabela: ${emReais(ajustado.adesao_original_centavos)}. Aceita de zero para cima.`}
            />
          </div>
        </Painel>

        <Painel titulo="Cupom na mensalidade">
          <div role="group" aria-label="Cupom na mensalidade" className="grid grid-cols-4 gap-2">
            {[null, ...CUPONS_ACEITOS].map((cupom) => (
              <button
                key={cupom ?? "nenhum"}
                type="button"
                aria-pressed={escolhas.cupom_pct === cupom}
                onClick={() => recalcular({ ...escolhas, cupom_pct: cupom })}
                className="min-h-12 rounded-md border border-borda-campo font-bold aria-pressed:border-cobalto aria-pressed:bg-cobalto aria-pressed:text-white"
              >
                {cupom ? `${cupom}%` : "Sem"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-tinta-suave">Vale para todos os planos desta cotação.</p>
        </Painel>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-x-6 gap-y-2 bg-papel px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-barra max-sm:flex-col max-sm:items-stretch lg:left-60 lg:px-10">
        <div aria-live="polite" className="min-w-0">
          {escolhido ? (
            <>
              <p className="text-sm font-semibold text-tinta-suave">
                {escolhido.nome}
                {quantos > 0 && `, ${quantos} ${quantos === 1 ? "adicional" : "adicionais"}`}
                {escolhido.cupom_pct && `, cupom de ${escolhido.cupom_pct}%`}
              </p>
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span>
                  <span className="titulo text-[1.75rem]">
                    {emReais(escolhido.mensalidade_final_centavos)}
                  </span>
                  <span className="text-sm text-tinta-suave"> por mês</span>
                </span>
                <span className="text-sm text-tinta-suave">
                  Adesão de {emReais(escolhido.adesao_final_centavos)}
                </span>
              </p>
            </>
          ) : (
            <p className="text-sm text-tinta-suave">
              Nenhum plano escolhido: a proposta mostra todos para o cliente comparar.
            </p>
          )}
        </div>
        <Botao
          variante="latao"
          onClick={gerar}
          disabled={gerando || calculando || gerada !== null}
        >
          {gerada ? "Cotação gerada" : gerando ? "Gerando…" : "Gerar cotação"}
        </Botao>
      </div>
    </div>
  );
}

function Dado({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div className="flex gap-1.5">
      <dt>{nome}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function SeletorDePlano({
  rotulo,
  planos,
  atual,
  aoMudar,
  className,
}: {
  rotulo: string;
  planos: PlanoCotado[];
  atual: string;
  aoMudar: (plano: string) => void;
  className: string;
}) {
  return (
    <div role="group" aria-label={rotulo} className={`flex gap-1 rounded-md bg-concreto p-1 ${className}`}>
      {planos.map((p) => (
        <button
          key={p.plano}
          type="button"
          aria-pressed={p.plano === atual}
          onClick={() => aoMudar(p.plano)}
          className="min-h-11 flex-1 rounded-md px-2 font-bold aria-pressed:bg-cobalto aria-pressed:text-white"
        >
          {p.nome}
        </button>
      ))}
    </div>
  );
}

function CartaoPlano({
  plano,
  participacao,
  escolhido,
  aoEscolher,
  calculando,
  className,
}: {
  plano: PlanoCotado;
  participacao: ResultadoOk["participacao"];
  escolhido: boolean;
  aoEscolher: () => void;
  calculando: boolean;
  className: string;
}) {
  const mudou = plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;
  return (
    <article
      aria-label={`Plano ${plano.nome}`}
      className={`flex flex-col gap-3 rounded-lg border-2 bg-papel p-5 shadow-sm ${escolhido ? "border-cobalto" : "border-linha"} ${className}`}
    >
      <div>
        <h3 className="titulo text-xl">{plano.nome}</h3>
        <p className="text-sm text-tinta-suave">{plano.descricao}</p>
      </div>
      <div className={`transition-opacity ${calculando ? "opacity-50" : ""}`}>
        <p className="text-sm font-semibold text-tinta-suave">Mensalidade</p>
        <p>
          <span className="titulo text-[2.5rem] text-cobalto">
            {emReais(plano.mensalidade_final_centavos)}
          </span>
          <span className="font-semibold text-tinta-suave"> por mês</span>
        </p>
        {mudou && (
          <p className="text-sm text-tinta-suave">
            Tabela {emReais(plano.mensalidade_original_centavos)}
            {plano.adicionais_centavos > 0 &&
              `, mais ${emReais(plano.adicionais_centavos)} de adicionais`}
            {plano.cupom_pct && `, menos ${plano.cupom_pct}%`}
          </p>
        )}
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 [&_dd]:font-bold [&_dt]:text-sm [&_dt]:font-semibold [&_dt]:text-tinta-suave">
        <div>
          <dt>Adesão</dt>
          <dd>{emReais(plano.adesao_final_centavos)}</dd>
        </div>
        <div>
          <dt>Participação</dt>
          <dd>
            {emReais(participacao.valor_centavos)}
            {participacao.bps !== null &&
              ` (${(participacao.bps / 100).toLocaleString("pt-BR")}% da FIPE)`}
          </dd>
        </div>
      </dl>
      <details className="group border-t border-linha pt-1">
        <summary className="flex min-h-11 list-none items-center justify-between font-bold text-cobalto [&::-webkit-details-marker]:hidden">
          Serviços incluídos ({plano.servicos.length})
          <Icone nome="abrir" className="size-5 group-open:rotate-180" />
        </summary>
        <ListaServicos servicos={plano.servicos} />
      </details>
      <Botao
        variante={escolhido ? "secundario" : "primario"}
        aria-pressed={escolhido}
        onClick={aoEscolher}
      >
        {escolhido && <Icone nome="certo" />}
        {escolhido ? "Plano escolhido" : "Escolher este plano"}
      </Botao>
    </article>
  );
}

function ListaServicos({ servicos }: { servicos: string[] }) {
  return (
    <ul className="flex flex-col gap-2 pb-1 text-sm">
      {servicos.map((servico) => (
        <li key={servico} className="flex gap-2 leading-snug">
          <Icone nome="certo" className="mt-0.5 size-4 text-verde" />
          {servico}
        </li>
      ))}
    </ul>
  );
}
