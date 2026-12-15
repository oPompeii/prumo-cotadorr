import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { PrumoAnimado } from "@/componentes/animacao/prumo-animado";
import { RolagemSuave } from "@/componentes/animacao/rolagem-suave";
import { Marca } from "@/componentes/marca/marca";
import { estiloBotao } from "@/componentes/ui/botao";
import type { PlanoCotado, ResultadoOk } from "@/lib/cotacao/tipos";
import { ESTADOS } from "@/lib/dominio";
import {
  celular,
  dataCurta,
  emReais,
  hoje,
  linkWhatsapp,
  numeroDaProposta,
} from "@/lib/formato";
import type { Retrato } from "@/lib/retrato";
import { criarBanco } from "@/lib/supabase/servidor";
import { BotaoImprimir } from "./imprimir";

export const metadata: Metadata = {
  title: "Sua proposta",
  robots: { index: false, follow: false },
};

async function lerProposta(token: string): Promise<Retrato | null> {
  if (!z.uuid().safeParse(token).success) return null;
  const banco = await criarBanco();
  const { data, error } = await banco.rpc("proposta_publica", { token });
  if (error) throw new Error(error.message);
  return data as Retrato | null;
}

export default async function PaginaProposta({ params }: PageProps<"/p/[token]">) {
  const retrato = await lerProposta((await params).token);
  if (!retrato) notFound();

  const { resultado, veiculo, vendedor } = retrato;
  const numero = numeroDaProposta(retrato.numero);
  const vencida = retrato.valida_ate < hoje();
  const conversa = linkWhatsapp(
    vencida
      ? `Olá! Minha proposta nº ${numero} venceu e quero uma nova.`
      : `Olá! Estou com a proposta nº ${numero} e quero conversar.`,
    vendedor.whatsapp,
  );

  return (
    <>
      <RolagemSuave />
      <main className="mx-auto max-w-5xl sm:px-6 sm:py-10 print:max-w-none print:p-0">
        <article className="relative overflow-hidden bg-papel px-5 pb-8 sm:rounded-lg sm:border sm:border-linha sm:pr-10 sm:pl-28 print:border-0 print:px-0 print:pb-0">
          {/* O prumo corre pela margem, como num papel timbrado. */}
          <PrumoAnimado
            altura="11rem"
            className="absolute top-0 left-6 hidden text-cobalto sm:flex print:hidden"
          />

          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-noite pt-6 pb-5 sm:pt-10 print:pt-0">
            <Marca />
            <div className="sm:text-right">
              <h1 className="titulo text-xl text-noite">Proposta nº {numero}</h1>
              <p className="text-tinta-suave">
                {vencida ? "Venceu em" : "Válida até"} {dataCurta(retrato.valida_ate)}
              </p>
            </div>
          </header>

          <dl className="grid gap-x-8 gap-y-4 border-b border-linha py-6 sm:grid-cols-2 print:grid-cols-2 print:py-4">
            <Dado nome="Cliente">{retrato.cliente.nome}</Dado>
            <Dado nome="Veículo">
              {veiculo.marca} {veiculo.modelo}
              {veiculo.ano_modelo && `, ${veiculo.ano_modelo}`}
              {veiculo.placa && <span className="block font-normal">Placa {veiculo.placa}</span>}
            </Dado>
            <Dado nome="Valor FIPE">{emReais(veiculo.valor_fipe_centavos)}</Dado>
            <Dado nome="Circula em">
              {veiculo.uf ? (ESTADOS[veiculo.uf] ?? veiculo.uf) : resultado.regional_nome}
            </Dado>
          </dl>

          {vencida ? (
            <Recado titulo="Esta proposta venceu">
              Os valores valiam até {dataCurta(retrato.valida_ate)}. Fale com {vendedor.nome} para
              receber uma proposta atualizada.
            </Recado>
          ) : resultado.status === "fora_da_tabela" ? (
            <Recado titulo="Ainda não temos plano para este veículo">
              {resultado.mensagem} Fale com {vendedor.nome} se algum dado do veículo estiver
              diferente.
            </Recado>
          ) : (
            <Planos resultado={resultado} />
          )}

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-noite pt-6 print:pt-4">
            <div>
              <p className="text-sm text-tinta-suave">Quem atende você</p>
              <p className="font-bold">{vendedor.nome}</p>
              {vendedor.whatsapp && <p>WhatsApp {celular(vendedor.whatsapp)}</p>}
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              {!vencida && resultado.status === "ok" && <BotaoImprimir />}
              {vendedor.whatsapp && (
                <a
                  href={conversa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={estiloBotao("primario")}
                >
                  Falar no WhatsApp
                </a>
              )}
            </div>
          </footer>
          <p className="mt-6 text-sm text-tinta-suave print:mt-3">
            Emitida em {dataCurta(retrato.data)}.
          </p>
        </article>
      </main>
    </>
  );
}

function Dado({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-tinta-suave">{nome}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

function Recado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="py-10">
      <h2 className="titulo text-2xl text-noite">{titulo}</h2>
      <p className="mt-2 max-w-prose">{children}</p>
    </section>
  );
}

function Planos({ resultado }: { resultado: ResultadoOk }) {
  const { planos, participacao } = resultado;
  const escolhido = planos.find((p) => p.selecionado);
  // O escolhido vem primeiro: no celular, é o que o cliente precisa ver.
  const ordenados = escolhido ? [escolhido, ...planos.filter((p) => p !== escolhido)] : planos;
  const adesaoIgual = planos.every(
    (p) => p.adesao_final_centavos === planos[0].adesao_final_centavos,
  );
  const referencia = escolhido ?? planos[0];

  return (
    <>
      <section className="py-6 print:py-4">
        <h2 className="titulo mb-4 text-xl text-noite">
          {planos.length === 1
            ? "Seu plano"
            : escolhido
              ? "Seu plano e a comparação"
              : "Compare os planos"}
        </h2>
        <div
          className={`grid items-start gap-4 ${ordenados.length > 1 ? "md:grid-cols-2 print:grid-cols-2" : ""}`}
        >
          {ordenados.map((plano) => (
            <PlanoNaProposta
              key={plano.plano}
              plano={plano}
              mostrarAdesao={!adesaoIgual}
              sozinho={ordenados.length === 1}
            />
          ))}
        </div>
      </section>

      <dl className="mb-6 grid gap-5 sm:grid-cols-3 print:mb-4 print:grid-cols-3 [&_dt]:text-sm [&_dt]:text-tinta-suave">
        {(escolhido || adesaoIgual) && (
          <div>
            <dt>Adesão, paga uma vez</dt>
            <dd>
              <span className="titulo text-2xl text-noite">
                {emReais(referencia.adesao_final_centavos)}
              </span>
              {referencia.adesao_final_centavos < referencia.adesao_original_centavos && (
                <span className="block text-sm">
                  De {emReais(referencia.adesao_original_centavos)}
                </span>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>Participação, só se houver evento</dt>
          <dd>
            <span className="titulo text-2xl text-noite">
              {emReais(participacao.valor_centavos)}
            </span>
            {participacao.bps !== null && (
              <span className="block text-sm">
                {(participacao.bps / 100).toLocaleString("pt-BR")}% do valor FIPE
              </span>
            )}
          </dd>
        </div>
        {resultado.cobra_rastreador && (
          <div>
            <dt>Rastreador</dt>
            <dd className="font-semibold">Obrigatório para este veículo</dd>
          </div>
        )}
      </dl>
    </>
  );
}

function PlanoNaProposta({
  plano,
  mostrarAdesao,
  sozinho,
}: {
  plano: PlanoCotado;
  mostrarAdesao: boolean;
  sozinho: boolean;
}) {
  const marcados = plano.adicionais.filter((a) => a.marcado);
  const semCupom = plano.mensalidade_original_centavos + plano.adicionais_centavos;

  return (
    <section
      aria-label={`Plano ${plano.nome}`}
      className={`rounded-lg border-2 p-5 print:p-3 ${plano.selecionado ? "border-cobalto" : "border-linha"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="titulo text-lg text-noite">{plano.nome}</h3>
        {plano.selecionado && (
          <span className="rounded bg-cobalto px-2 py-0.5 text-sm font-semibold text-white">
            Escolhido
          </span>
        )}
      </div>
      <p className="text-tinta-suave">{plano.descricao}</p>
      <p className="mt-3">
        <span className="titulo text-4xl text-noite print:text-2xl">
          {emReais(plano.mensalidade_final_centavos)}
        </span>
        <span className="text-tinta-suave"> por mês</span>
        {plano.cupom_pct && (
          <span className="block font-semibold text-verde">
            De {emReais(semCupom)}, com {plano.cupom_pct}% de desconto
          </span>
        )}
      </p>
      {mostrarAdesao && (
        <p className="mt-1">Adesão, paga uma vez: {emReais(plano.adesao_final_centavos)}</p>
      )}
      {marcados.length > 0 && (
        <div className="mt-4 rounded-md bg-cobalto-claro p-3">
          <h4 className="font-bold">Adicionais incluídos</h4>
          <ul>
            {marcados.map((a) => (
              <li key={a.id} className="flex justify-between gap-3">
                {a.nome}
                <span className="whitespace-nowrap">
                  {a.preco_centavos ? emReais(a.preco_centavos) : "Sem custo"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul
        className={`mt-4 print:text-xs ${sozinho ? "sm:columns-2 sm:gap-8 print:columns-2" : ""}`}
      >
        {plano.servicos.map((servico) => (
          <li
            key={servico}
            className="mb-1.5 flex break-inside-avoid gap-2 leading-snug print:mb-0.5"
          >
            <span aria-hidden="true" className="font-bold text-verde">
              ✓
            </span>
            {servico}
          </li>
        ))}
      </ul>
    </section>
  );
}
