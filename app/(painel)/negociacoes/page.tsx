import type { Metadata } from "next";
import { CabecalhoPagina, Vazio } from "@/componentes/ui/blocos";
import { BotaoLink } from "@/componentes/ui/botao";
import { Icone } from "@/componentes/ui/icone";
import type { Etapa } from "@/lib/dominio";
import { exigirUsuario } from "@/lib/sessao";
import { Funil } from "./funil";

export const metadata: Metadata = { title: "Funil" };

/** Vendas e perdas antigas saem do funil para ele não crescer sem fim. */
const DIAS_DE_FECHADAS = 30;

export interface CartaoFunil {
  id: string;
  cliente_nome: string;
  marca: string;
  modelo: string;
  valor_fipe_centavos: number;
  etapa: Etapa;
  etapa_em: string;
  motivo_perda: string | null;
  perfis: { nome: string } | null;
}

export default async function PaginaFunil() {
  const { banco, perfil } = await exigirUsuario();
  const limite = new Date();
  limite.setDate(limite.getDate() - DIAS_DE_FECHADAS);

  const { data, error } = await banco
    .from("negociacoes")
    .select(
      "id, cliente_nome, marca, modelo, valor_fipe_centavos, etapa, etapa_em, motivo_perda, perfis(nome)",
    )
    .or(`etapa.in.(novo_lead,cotacao,em_negociacao),etapa_em.gte.${limite.toISOString()}`)
    .order("etapa_em", { ascending: false })
    .returns<CartaoFunil[]>();
  if (error) throw new Error(error.message);

  return (
    <>
      <CabecalhoPagina
        titulo="Funil"
        descricao={`Mude a etapa no próprio cartão ou, no computador, arraste. Vendas e perdas ficam aqui por ${DIAS_DE_FECHADAS} dias.`}
      >
        <BotaoLink href="/negociacoes/nova">
          <Icone nome="mais" />
          Nova negociação
        </BotaoLink>
      </CabecalhoPagina>
      {data.length ? (
        <Funil cartoes={data} mostrarVendedor={perfil.papel === "admin"} />
      ) : (
        <Vazio titulo="Nenhuma negociação ainda">
          Cadastre o cliente e o veículo para ver os planos e o preço.
        </Vazio>
      )}
    </>
  );
}
