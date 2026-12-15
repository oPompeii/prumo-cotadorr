import type { Metadata } from "next";
import { Aviso, CabecalhoPagina, Passos } from "@/componentes/ui/blocos";
import { exigirUsuario } from "@/lib/sessao";
import { FormularioNegociacao } from "../formulario";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function PaginaNova() {
  const { perfil } = await exigirUsuario();
  return (
    <>
      <CabecalhoPagina titulo="Nova negociação" descricao="Cliente e veículo. Os planos vêm em seguida." />
      <div className="max-w-4xl">
        <Passos atual={1} />
      </div>
      {perfil.base ? (
        <FormularioNegociacao />
      ) : (
        <Aviso tom="vermelho" titulo="Seu usuário está sem base">
          A base define em quais estados você pode cotar. Peça ao administrador para definir a sua em
          Configuração, Usuários.
        </Aviso>
      )}
    </>
  );
}
