import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/componentes/ui/blocos";
import { lerNegociacao } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";
import { FormularioNegociacao } from "../../formulario";

export const metadata: Metadata = { title: "Editar negociação" };

export default async function PaginaEditar({ params }: PageProps<"/negociacoes/[id]/editar">) {
  const { banco } = await exigirUsuario();
  const negociacao = await lerNegociacao(banco, (await params).id);
  if (!negociacao) notFound();
  return (
    <>
      <CabecalhoPagina
        titulo="Editar cliente e veículo"
        descricao="As cotações já geradas não mudam. Para valer o dado novo, gere outra cotação."
      />
      <FormularioNegociacao inicial={negociacao} />
    </>
  );
}
