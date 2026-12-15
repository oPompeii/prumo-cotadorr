import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { AcoesProposta } from "@/componentes/acoes-proposta";
import { CabecalhoPagina, Situacao, Vazio } from "@/componentes/ui/blocos";
import { Botao, BotaoLink } from "@/componentes/ui/botao";
import { CampoSelecao, CampoTexto } from "@/componentes/ui/campo";
import { NOME_DO_MOTIVO } from "@/lib/dominio";
import { dataHora, emReais, hoje, numeroDaProposta } from "@/lib/formato";
import { enderecoDoSite } from "@/lib/negociacoes";
import type { Retrato } from "@/lib/retrato";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Cotações" };

const POR_PAGINA = 25;
const dia = z.iso.date().optional().catch(undefined);
const formatoFiltros = z.object({
  busca: z.string().trim().max(80).catch(""),
  situacao: z.enum(["", "valida", "vencida", "fora"]).catch(""),
  plano: z.string().max(80).catch(""),
  de: dia,
  ate: dia,
  pagina: z.coerce.number().int().min(1).max(10_000).catch(1),
});

interface Linha {
  numero: number;
  token: string;
  created_at: string;
  negociacao_id: string;
  snapshot: Retrato;
  negociacoes: { cliente_celular: string };
}

export default async function PaginaCotacoes({ searchParams }: PageProps<"/cotacoes">) {
  const { banco, perfil } = await exigirUsuario();
  const filtros = formatoFiltros.parse(await searchParams);
  const { busca, situacao, plano, de, ate, pagina } = filtros;

  let consulta = banco
    .from("cotacoes")
    .select("numero, token, created_at, negociacao_id, snapshot, negociacoes(cliente_celular)", {
      count: "exact",
    })
    .order("numero", { ascending: false });

  if (/^\d{1,15}$/.test(busca)) consulta = consulta.eq("numero", Number(busca));
  // % e _ são curingas do LIKE; aqui a pessoa está digitando um nome.
  else if (busca)
    consulta = consulta.ilike("snapshot->cliente->>nome", `%${busca.replace(/[%_\\]/g, "\\$&")}%`);
  if (situacao === "fora")
    consulta = consulta.eq("snapshot->resultado->>status", "fora_da_tabela");
  else if (situacao) {
    consulta = consulta.eq("snapshot->resultado->>status", "ok");
    consulta =
      situacao === "valida"
        ? consulta.gte("snapshot->>valida_ate", hoje())
        : consulta.lt("snapshot->>valida_ate", hoje());
  }
  if (plano)
    consulta = consulta.contains("snapshot", {
      resultado: { planos: [{ plano, selecionado: true }] },
    });
  if (de) consulta = consulta.gte("snapshot->>data", de);
  if (ate) consulta = consulta.lte("snapshot->>data", ate);

  const [{ data, count, error }, planos, site] = await Promise.all([
    consulta.range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1).returns<Linha[]>(),
    banco.from("planos").select("id, nome").order("ordem"),
    enderecoDoSite(),
  ]);
  // PGRST103: página além do fim, por exemplo num endereço antigo. Mostra vazio.
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const linhas = data ?? [];
  const total = count ?? 0;

  const filtrando = Boolean(busca || situacao || plano || de || ate);
  const paraPagina = (nova: number) => {
    const parametros = new URLSearchParams();
    for (const [nome, valor] of Object.entries({ ...filtros, pagina: nova }))
      if (valor) parametros.set(nome, String(valor));
    return `/cotacoes?${parametros}`;
  };

  return (
    <>
      <CabecalhoPagina
        titulo="Cotações"
        descricao="Cada cotação é um retrato: não muda depois de gerada, mesmo que a tabela mude."
      />
      <form className="mb-6 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        <CampoTexto rotulo="Cliente ou número" name="busca" type="search" defaultValue={busca} />
        <CampoSelecao rotulo="Situação" name="situacao" defaultValue={situacao}>
          <option value="">Todas</option>
          <option value="valida">Válidas</option>
          <option value="vencida">Vencidas</option>
          <option value="fora">Fora da tabela</option>
        </CampoSelecao>
        <CampoSelecao rotulo="Plano escolhido" name="plano" defaultValue={plano}>
          <option value="">Todos</option>
          {planos.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </CampoSelecao>
        <CampoTexto rotulo="De" name="de" type="date" defaultValue={de} />
        <CampoTexto rotulo="Até" name="ate" type="date" defaultValue={ate} />
        <div className="flex gap-2">
          <Botao type="submit" variante="secundario">
            Filtrar
          </Botao>
          {filtrando && (
            <BotaoLink variante="sutil" href="/cotacoes">
              Limpar
            </BotaoLink>
          )}
        </div>
      </form>

      {linhas.length ? (
        <div className="lg:relative lg:overflow-x-auto lg:rounded-lg lg:border lg:border-linha lg:bg-papel lg:shadow-sm">
          {/* No celular cada linha vira um cartão. */}
          <table className="w-full text-left max-lg:block">
            <thead className="border-b border-linha bg-concreto text-sm text-tinta-suave max-lg:sr-only">
              <tr className="[&_th]:px-4 [&_th]:py-3 [&_th]:whitespace-nowrap">
                <th scope="col">Nº</th>
                <th scope="col">Cliente e veículo</th>
                <th scope="col" className="text-right">
                  Mensalidade
                </th>
                <th scope="col">Situação</th>
                {perfil.papel === "admin" && <th scope="col">Vendedor</th>}
                <th scope="col">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="max-lg:flex max-lg:flex-col max-lg:gap-3 lg:divide-y lg:divide-linha lg:[&_td]:px-4 lg:[&_td]:py-3">
              {linhas.map(({ snapshot: s, ...linha }) => {
                const r = s.resultado;
                const vencida = s.valida_ate < hoje();
                const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : undefined;
                return (
                  <tr
                    key={linha.numero}
                    className="max-lg:flex max-lg:flex-wrap max-lg:items-start max-lg:justify-between max-lg:gap-x-4 max-lg:gap-y-2 max-lg:rounded-lg max-lg:border max-lg:border-linha max-lg:bg-papel max-lg:p-4 max-lg:shadow-sm"
                  >
                    <td className="whitespace-nowrap">
                      <span className="font-semibold">{numeroDaProposta(linha.numero)}</span>
                      <span className="block text-sm text-tinta-suave">
                        {dataHora(linha.created_at)}
                      </span>
                    </td>
                    <td className="max-lg:order-first max-lg:w-full lg:min-w-56">
                      <Link
                        href={`/negociacoes/${linha.negociacao_id}`}
                        className="font-bold hover:text-cobalto hover:underline"
                      >
                        {s.cliente.nome}
                      </Link>
                      <span className="block text-sm text-tinta-suave">
                        {s.veiculo.marca} {s.veiculo.modelo}
                      </span>
                    </td>
                    <td className="whitespace-nowrap lg:text-right">
                      {escolhido ? (
                        <>
                          <span className="text-lg font-extrabold">
                            {emReais(escolhido.mensalidade_final_centavos)}
                          </span>
                          <span className="block text-sm text-tinta-suave">{escolhido.nome}</span>
                        </>
                      ) : r.status === "ok" ? (
                        `A partir de ${emReais(Math.min(...r.planos.map((p) => p.mensalidade_final_centavos)))}`
                      ) : (
                        "Sem preço"
                      )}
                    </td>
                    <td>
                      {r.status === "fora_da_tabela" ? (
                        <Situacao de="fora">{NOME_DO_MOTIVO[r.motivo]}</Situacao>
                      ) : vencida ? (
                        <Situacao de="vencida" />
                      ) : (
                        <Situacao de="valida" />
                      )}
                    </td>
                    {perfil.papel === "admin" && <td>{s.vendedor.nome}</td>}
                    <td className="max-lg:w-full lg:min-w-64">
                      <AcoesProposta
                        numero={linha.numero}
                        link={`${site}/p/${linha.token}`}
                        celular={linha.negociacoes.cliente_celular}
                        clienteNome={s.cliente.nome}
                        vencida={vencida}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Vazio titulo={filtrando ? "Nada com esses filtros" : "Nenhuma cotação ainda"}>
          {filtrando
            ? "Mude a busca ou limpe os filtros."
            : "Abra uma negociação e gere a primeira cotação."}
        </Vazio>
      )}

      {total > POR_PAGINA && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-4">
          {pagina > 1 ? (
            <BotaoLink variante="secundario" pequeno href={paraPagina(pagina - 1)}>
              Mais novas
            </BotaoLink>
          ) : (
            <span />
          )}
          <p className="text-sm text-tinta-suave">
            Página {pagina} de {Math.ceil(total / POR_PAGINA)}
          </p>
          {pagina * POR_PAGINA < total ? (
            <BotaoLink variante="secundario" pequeno href={paraPagina(pagina + 1)}>
              Mais antigas
            </BotaoLink>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
