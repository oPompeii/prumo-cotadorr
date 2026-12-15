import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcoesProposta } from "@/componentes/acoes-proposta";
import { SeletorEtapa } from "@/componentes/seletor-etapa";
import { CabecalhoPagina, Painel, Passos, Situacao } from "@/componentes/ui/blocos";
import { BotaoLink } from "@/componentes/ui/botao";
import { ESTADOS, NOME_DO_MOTIVO } from "@/lib/dominio";
import { celular, dataCurta, dataHora, emReais, hoje, numeroDaProposta } from "@/lib/formato";
import {
  cotarNegociacao,
  enderecoDoSite,
  lerNegociacao,
  SEM_ESCOLHAS,
} from "@/lib/negociacoes";
import type { Retrato } from "@/lib/retrato";
import { exigirUsuario } from "@/lib/sessao";
import { Cotador } from "./cotador";

export const metadata: Metadata = { title: "Negociação" };

interface LinhaCotacao {
  numero: number;
  token: string;
  created_at: string;
  snapshot: Retrato;
}

export default async function PaginaNegociacao({ params }: PageProps<"/negociacoes/[id]">) {
  const { banco } = await exigirUsuario();
  const n = await lerNegociacao(banco, (await params).id);
  if (!n) notFound();

  const [resultado, cotacoes, site] = await Promise.all([
    cotarNegociacao(banco, n, SEM_ESCOLHAS),
    banco
      .from("cotacoes")
      .select("numero, token, created_at, snapshot")
      .eq("negociacao_id", n.id)
      .order("numero", { ascending: false })
      .returns<LinhaCotacao[]>(),
    enderecoDoSite(),
  ]);
  if (cotacoes.error) throw new Error(cotacoes.error.message);

  return (
    <>
      <CabecalhoPagina
        titulo={n.cliente_nome}
        descricao={`${n.marca} ${n.modelo}, ${n.ano_modelo ?? "ano não informado"}`}
      >
        <div className="w-44">
          <SeletorEtapa id={n.id} etapa={n.etapa} rotulo="Etapa no funil" />
        </div>
        <BotaoLink variante="secundario" pequeno href={`/negociacoes/${n.id}/editar`}>
          Editar dados
        </BotaoLink>
        <BotaoLink variante="sutil" pequeno href="/negociacoes" className="max-lg:hidden">
          Voltar ao funil
        </BotaoLink>
      </CabecalhoPagina>

      <Passos atual={cotacoes.data.length ? 4 : 3} />

      <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-3 rounded-lg border border-linha bg-papel px-5 py-4 shadow-sm [&_dd]:font-semibold [&_dt]:text-sm [&_dt]:text-tinta-suave">
        <div>
          <dt>Valor FIPE</dt>
          <dd>{emReais(n.valor_fipe_centavos)}</dd>
        </div>
        <div>
          <dt>Circula em</dt>
          <dd>{n.uf ? ESTADOS[n.uf] : "Não informado"}</dd>
        </div>
        {n.placa && (
          <div>
            <dt>Placa</dt>
            <dd>{n.placa}</dd>
          </div>
        )}
        <div>
          <dt>Celular</dt>
          <dd>{celular(n.cliente_celular)}</dd>
        </div>
        {n.cliente_email && (
          <div>
            <dt>E-mail</dt>
            <dd>{n.cliente_email}</dd>
          </div>
        )}
        {n.motivo_perda && (
          <div>
            <dt>Motivo da perda</dt>
            <dd>{n.motivo_perda}</dd>
          </div>
        )}
      </dl>

      {cotacoes.data.length > 0 && (
        <Painel titulo="Cotações geradas" className="mb-6">
          <ul className="divide-y divide-linha">
            {cotacoes.data.map(({ numero, token, created_at, snapshot }) => {
              const r = snapshot.resultado;
              const vencida = snapshot.valida_ate < hoje();
              const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : undefined;
              return (
                <li
                  key={numero}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      Nº {numeroDaProposta(numero)}
                      {r.status === "fora_da_tabela" ? (
                        <Situacao de="fora">{NOME_DO_MOTIVO[r.motivo]}</Situacao>
                      ) : vencida ? (
                        <Situacao de="vencida" />
                      ) : (
                        <Situacao de="valida">Válida até {dataCurta(snapshot.valida_ate)}</Situacao>
                      )}
                    </p>
                    <p className="text-sm text-tinta-suave">
                      {dataHora(created_at)}
                      {escolhido
                        ? `. ${escolhido.nome}, ${emReais(escolhido.mensalidade_final_centavos)} por mês`
                        : r.status === "ok" && ". Sem plano escolhido"}
                    </p>
                  </div>
                  <AcoesProposta
                    numero={numero}
                    link={`${site}/p/${token}`}
                    celular={n.cliente_celular}
                    clienteNome={n.cliente_nome}
                    vencida={vencida}
                  />
                </li>
              );
            })}
          </ul>
        </Painel>
      )}

      <h2 className="titulo mb-3 text-2xl">
        {cotacoes.data.length ? "Nova cotação" : "Planos para este veículo"}
      </h2>
      <Cotador negociacao={n.id} inicial={resultado} escolhasIniciais={SEM_ESCOLHAS} />
    </>
  );
}
