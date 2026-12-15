import Link from "next/link";
import { Entrada } from "@/componentes/animacao/entrada";
import { RolagemSuave } from "@/componentes/animacao/rolagem-suave";
import { CabecalhoPagina, Painel, Situacao } from "@/componentes/ui/blocos";
import { BotaoLink } from "@/componentes/ui/botao";
import { Icone } from "@/componentes/ui/icone";
import type { Etapa } from "@/lib/dominio";
import { hoje } from "@/lib/formato";
import { type Aberta, type Cotada, listarPendencias } from "@/lib/pendencias";
import { exigirUsuario } from "@/lib/sessao";

const ABERTAS = ["novo_lead", "cotacao", "em_negociacao"];

interface Recente {
  id: string;
  cliente_nome: string;
  marca: string;
  modelo: string;
  etapa: Etapa;
}

export default async function PaginaInicio() {
  const { banco, perfil } = await exigirUsuario();
  // São Paulo está em UTC-3 o ano todo desde 2019.
  const inicioDoDia = `${hoje()}T00:00:00-03:00`;
  const inicioDoMes = `${hoje().slice(0, 7)}-01T00:00:00-03:00`;

  const contar = (etapa: Etapa, desde?: string) => {
    const consulta = banco
      .from("negociacoes")
      .select("id", { count: "exact", head: true })
      .eq("etapa", etapa);
    return desde ? consulta.gte("etapa_em", desde) : consulta;
  };

  const respostas = await Promise.all([
    contar("novo_lead"),
    contar("cotacao"),
    contar("em_negociacao"),
    contar("venda", inicioDoDia),
    contar("venda", inicioDoMes),
    banco
      .from("cotacoes")
      .select("numero", { count: "exact", head: true })
      .gte("created_at", inicioDoDia),
    banco.from("propostas_envios").select("cotacao_numero").gte("created_at", inicioDoDia),
    banco
      .from("cotacoes")
      .select(
        "numero, negociacao_id, valida_ate:snapshot->>valida_ate, situacao:snapshot->resultado->>status, negociacoes!inner(cliente_nome)",
      )
      .in("negociacoes.etapa", ABERTAS)
      .order("numero", { ascending: false })
      .limit(200)
      .returns<Cotada[]>(),
    banco
      .from("negociacoes")
      .select("id, cliente_nome, etapa, etapa_em")
      .in("etapa", ABERTAS)
      .order("etapa_em")
      .limit(50)
      .returns<Aberta[]>(),
    banco
      .from("negociacoes")
      .select("id, cliente_nome, marca, modelo, etapa")
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<Recente[]>(),
  ]);
  for (const { error } of respostas) if (error) throw new Error(error.message);
  const [novas, emCotacao, emNegociacao, vendasHoje, vendasMes, geradas, envios] = respostas;
  const pendencias = listarPendencias(respostas[7].data ?? [], respostas[8].data ?? []);
  const recentes = respostas[9].data ?? [];
  const total = (resposta: { count: number | null }) => resposta.count ?? 0;

  const numeros = [
    {
      nome: "Negociações abertas",
      valor: total(novas) + total(emCotacao) + total(emNegociacao),
      detalhe: `${total(emCotacao)} em cotação, ${total(emNegociacao)} em negociação`,
      href: "/negociacoes",
    },
    {
      nome: "Propostas enviadas hoje",
      // Reenviar a mesma proposta não conta de novo.
      valor: new Set(envios.data?.map((e) => e.cotacao_numero)).size,
      detalhe: `${total(geradas)} ${total(geradas) === 1 ? "gerada" : "geradas"} hoje`,
      href: "/cotacoes",
    },
    {
      nome: "Vendas no mês",
      valor: total(vendasMes),
      detalhe: `${total(vendasHoje)} hoje`,
      href: "/negociacoes",
    },
  ];
  const dataDeHoje = new Date().toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <>
      <RolagemSuave />
      <CabecalhoPagina
        titulo={`Olá, ${perfil.nome.split(" ")[0]}`}
        descricao={`Hoje é ${dataDeHoje}. ${perfil.papel === "admin" ? "Números de toda a equipe." : "Seus números."}`}
      >
        <BotaoLink href="/negociacoes/nova">
          <Icone nome="mais" />
          Nova negociação
        </BotaoLink>
      </CabecalhoPagina>

      <Entrada className="mb-5 grid grid-cols-3 gap-2 sm:gap-4">
        {numeros.map((n) => (
          <Link
            key={n.nome}
            href={n.href}
            className="flex flex-col justify-between rounded-lg border border-linha bg-papel p-3 shadow-sm hover:border-cobalto sm:p-5"
          >
            <span className="text-xs font-bold text-tinta-suave sm:text-sm">{n.nome}</span>
            <span className="titulo my-1 text-4xl text-cobalto sm:text-5xl">{n.valor}</span>
            <span className="text-xs text-tinta-suave sm:text-sm">{n.detalhe}</span>
          </Link>
        ))}
      </Entrada>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Painel titulo="Precisa de atenção">
          {pendencias.length ? (
            <ul className="divide-y divide-linha border-t border-linha">
              {pendencias.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3.5 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-bold">{p.titulo}</p>
                    <p className="text-sm text-tinta-suave">{p.detalhe}</p>
                  </div>
                  <BotaoLink variante="secundario" pequeno href={`/negociacoes/${p.id}`}>
                    {p.acao}
                  </BotaoLink>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-tinta-suave">
              Tudo em dia: nenhuma proposta vencendo nem negociação parada.
            </p>
          )}
        </Painel>
        <Painel titulo="Últimas negociações">
          {recentes.length ? (
            <ul className="divide-y divide-linha border-t border-linha">
              {recentes.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/negociacoes/${n.id}`}
                    className="flex items-center justify-between gap-3 py-3 hover:text-cobalto"
                  >
                    <span className="min-w-0">
                      <span className="block font-bold">{n.cliente_nome}</span>
                      <span className="block truncate text-sm text-tinta-suave">
                        {n.marca} {n.modelo}
                      </span>
                    </span>
                    <Situacao de={n.etapa} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-tinta-suave">Comece por uma nova negociação.</p>
          )}
        </Painel>
      </div>
    </>
  );
}
