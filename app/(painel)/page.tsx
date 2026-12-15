import Link from "next/link";
import { CabecalhoPagina, Etiqueta, Painel, TOM_DA_ETAPA, Vazio } from "@/componentes/ui/blocos";
import { BotaoLink } from "@/componentes/ui/botao";
import { nomeDaEtapa } from "@/lib/dominio";
import { hoje } from "@/lib/formato";
import { exigirUsuario } from "@/lib/sessao";

interface Parada {
  id: string;
  cliente_nome: string;
  marca: string;
  modelo: string;
  etapa: string;
  etapa_em: string;
}

const ABERTAS = ["novo_lead", "cotacao", "em_negociacao"];

function haQuantosDias(instante: string): string {
  const dias = Math.floor((new Date().getTime() - Date.parse(instante)) / 86_400_000);
  if (dias <= 0) return "há menos de um dia";
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

export default async function PaginaInicio() {
  const { banco, perfil } = await exigirUsuario();
  // São Paulo está em UTC-3 o ano todo desde 2019.
  const inicioDoDia = `${hoje()}T00:00:00-03:00`;
  const inicioDoMes = `${hoje().slice(0, 7)}-01T00:00:00-03:00`;

  const contarVendas = (desde: string) =>
    banco
      .from("negociacoes")
      .select("id", { count: "exact", head: true })
      .eq("etapa", "venda")
      .gte("etapa_em", desde);

  const [paradas, cotacoes, envios, vendasHoje, vendasMes] = await Promise.all([
    banco
      .from("negociacoes")
      .select("id, cliente_nome, marca, modelo, etapa, etapa_em", { count: "exact" })
      .in("etapa", ABERTAS)
      .order("etapa_em")
      .limit(8)
      .returns<Parada[]>(),
    banco
      .from("cotacoes")
      .select("numero", { count: "exact", head: true })
      .gte("created_at", inicioDoDia),
    banco.from("propostas_envios").select("cotacao_numero").gte("created_at", inicioDoDia),
    contarVendas(inicioDoDia),
    contarVendas(inicioDoMes),
  ]);
  for (const { error } of [paradas, cotacoes, envios, vendasHoje, vendasMes])
    if (error) throw new Error(error.message);

  const numeros = [
    { nome: "Negociações abertas", valor: paradas.count ?? 0, href: "/negociacoes" },
    { nome: "Cotações geradas hoje", valor: cotacoes.count ?? 0, href: "/cotacoes" },
    {
      nome: "Propostas enviadas hoje",
      // Reenviar a mesma proposta não conta de novo.
      valor: new Set(envios.data?.map((e) => e.cotacao_numero)).size,
      href: "/cotacoes",
    },
    {
      nome: "Vendas hoje",
      valor: vendasHoje.count ?? 0,
      href: "/negociacoes",
      detalhe: `${vendasMes.count ?? 0} no mês`,
    },
  ];

  return (
    <>
      <CabecalhoPagina
        titulo={`Olá, ${perfil.nome.split(" ")[0]}`}
        descricao={perfil.papel === "admin" ? "O dia de toda a equipe." : "O seu dia até agora."}
      >
        <BotaoLink href="/negociacoes/nova">Nova negociação</BotaoLink>
      </CabecalhoPagina>

      <ul className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-linha bg-linha lg:grid-cols-4">
        {numeros.map((n) => (
          <li key={n.nome} className="bg-papel">
            <Link href={n.href} className="block h-full p-5 hover:bg-cobalto-claro">
              <span className="titulo block text-4xl text-noite">{n.valor}</span>
              <span className="text-tinta-suave">{n.nome}</span>
              {n.detalhe && <span className="block text-sm text-tinta-suave">{n.detalhe}</span>}
            </Link>
          </li>
        ))}
      </ul>

      {paradas.data?.length ? (
        <Painel titulo="Esperando há mais tempo">
          <ul className="divide-y divide-linha">
            {paradas.data.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/negociacoes/${p.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-concreto-claro"
                >
                  <span>
                    <span className="block font-semibold text-cobalto">{p.cliente_nome}</span>
                    <span className="text-sm text-tinta-suave">
                      {p.marca} {p.modelo}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 text-sm text-tinta-suave">
                    Nesta etapa {haQuantosDias(p.etapa_em)}
                    <Etiqueta tom={TOM_DA_ETAPA[p.etapa]}>{nomeDaEtapa(p.etapa)}</Etiqueta>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Painel>
      ) : (
        <Vazio titulo="Nenhuma negociação aberta">Comece por uma nova negociação.</Vazio>
      )}
    </>
  );
}
