import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirAdmin } from "@/lib/sessao";
import type { Opcao } from "../../editores";
import { exigirDados } from "../../ler";
import { EditorFaixas, type FaixaEditavel } from "./faixas";

type LinhaFaixa = Omit<FaixaEditavel, "chave" | "mensalidades"> & {
  id: string;
  faixas_mensalidades: { plano: string; centavos: number }[];
};

export default async function PaginaTabela({
  params,
  searchParams,
}: PageProps<"/configuracao/tabelas/[id]">) {
  const { banco } = await exigirAdmin();
  const { id } = await params;
  const pedida = (await searchParams).categoria;

  const [respostaTabela, respostaCategorias, respostaPlanos] = await Promise.all([
    banco.from("tabelas").select("id, nome").eq("id", id).maybeSingle<Opcao>(),
    banco
      .from("categorias")
      .select("id, nome, tipo_veiculo")
      .order("tipo_veiculo")
      .order("desempate", { ascending: false })
      .returns<(Opcao & { tipo_veiculo: string })[]>(),
    banco
      .from("planos")
      .select("id, nome, tipo_veiculo")
      .order("ordem")
      .returns<(Opcao & { tipo_veiculo: string })[]>(),
  ]);
  const tabela = exigirDados(respostaTabela);
  if (!tabela) notFound();
  const categorias = exigirDados(respostaCategorias);
  const categoria =
    categorias.find((c) => c.id === pedida) ??
    categorias.find((c) => c.id === "carro") ??
    categorias[0];

  const faixas = exigirDados(
    await banco
      .from("faixas")
      .select(
        "id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, part_tipo, part_centavos, part_bps, cobra_rastreador, faixas_mensalidades(plano, centavos)",
      )
      .eq("tabela_id", id)
      .eq("categoria", categoria.id)
      .order("fipe_de_centavos")
      .returns<LinhaFaixa[]>(),
  );

  return (
    <>
      <p className="mb-2">
        <Link href="/configuracao/tabelas" className="text-cobalto underline">
          Voltar para Tabelas de preços
        </Link>
      </p>
      <h2 className="titulo mb-4 text-xl text-noite">{tabela.nome}</h2>
      <nav aria-label="Categoria" className="mb-6 flex flex-wrap gap-2">
        {categorias.map((c) => (
          <Link
            key={c.id}
            href={`/configuracao/tabelas/${id}?categoria=${c.id}`}
            aria-current={c.id === categoria.id ? "page" : undefined}
            className="rounded-md border border-borda-campo bg-papel px-3 py-2 font-semibold aria-[current=page]:border-cobalto aria-[current=page]:bg-cobalto aria-[current=page]:text-white"
          >
            {c.nome}
          </Link>
        ))}
      </nav>
      <EditorFaixas
        key={categoria.id}
        tabela={id}
        categoria={categoria}
        planos={exigirDados(respostaPlanos).filter(
          (p) => p.tipo_veiculo === categoria.tipo_veiculo,
        )}
        iniciais={faixas.map(({ id: chave, faixas_mensalidades, ...faixa }) => ({
          ...faixa,
          chave,
          mensalidades: Object.fromEntries(faixas_mensalidades.map((m) => [m.plano, m.centavos])),
        }))}
      />
    </>
  );
}
