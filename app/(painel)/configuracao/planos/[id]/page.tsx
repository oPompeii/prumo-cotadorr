import Link from "next/link";
import { notFound } from "next/navigation";
import { Vazio } from "@/componentes/ui/blocos";
import { exigirAdmin } from "@/lib/sessao";
import type { Opcao } from "../../editores";
import { exigirDados } from "../../ler";
import { EditorComposicao } from "./composicao";

export default async function PaginaPlano({
  params,
  searchParams,
}: PageProps<"/configuracao/planos/[id]">) {
  const { banco } = await exigirAdmin();
  const { id } = await params;
  const pedida = (await searchParams).regional;

  const plano = exigirDados(
    await banco
      .from("planos")
      .select("id, nome, planos_regionais(regionais(id, nome))")
      .eq("id", id)
      .maybeSingle<{ id: string; nome: string; planos_regionais: { regionais: Opcao }[] }>(),
  );
  if (!plano) notFound();
  const regionais = plano.planos_regionais
    .map((r) => r.regionais)
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const regional = regionais.find((r) => r.id === pedida) ?? regionais[0];

  const [servicos, adicionais, composicao, oferecidos] = await Promise.all([
    banco.from("servicos").select("id, nome").order("nome").returns<Opcao[]>(),
    banco
      .from("adicionais")
      .select("id, nome, preco_centavos")
      .order("id")
      .returns<(Opcao & { preco_centavos: number })[]>(),
    banco
      .from("planos_composicao")
      .select("servico, detalhe")
      .eq("plano", id)
      .eq("regional", regional?.id ?? "")
      .order("pos")
      .returns<{ servico: string; detalhe: string | null }[]>(),
    banco
      .from("planos_adicionais")
      .select("adicional, preco_centavos")
      .eq("plano", id)
      .eq("regional", regional?.id ?? "")
      .returns<{ adicional: string; preco_centavos: number }[]>(),
  ]);

  return (
    <>
      <p className="mb-2">
        <Link href="/configuracao/planos" className="text-cobalto underline">
          Voltar para Planos
        </Link>
      </p>
      <h2 className="titulo mb-4 text-xl text-noite">
        O que o {plano.nome} inclui em cada regional
      </h2>
      {regional ? (
        <>
          <nav aria-label="Regional" className="mb-6 flex flex-wrap gap-2">
            {regionais.map((r) => (
              <Link
                key={r.id}
                href={`/configuracao/planos/${id}?regional=${r.id}`}
                aria-current={r.id === regional.id ? "page" : undefined}
                className="rounded-md border border-borda-campo bg-papel px-3 py-2 font-semibold aria-[current=page]:border-cobalto aria-[current=page]:bg-cobalto aria-[current=page]:text-white"
              >
                {r.nome}
              </Link>
            ))}
          </nav>
          <EditorComposicao
            key={regional.id}
            plano={id}
            regional={regional.id}
            servicos={exigirDados(servicos)}
            adicionais={exigirDados(adicionais)}
            servicosIniciais={exigirDados(composicao).map((s) => ({
              servico: s.servico,
              detalhe: s.detalhe ?? "",
            }))}
            precosIniciais={Object.fromEntries(
              exigirDados(oferecidos).map((a) => [a.adicional, a.preco_centavos]),
            )}
          />
        </>
      ) : (
        <Vazio titulo="Este plano não atende nenhuma regional">
          Volte para Planos e marque as regionais em Editar dados.
        </Vazio>
      )}
    </>
  );
}
