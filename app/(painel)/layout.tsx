import { Navegacao } from "@/componentes/navegacao";
import { ProvedorAvisos } from "@/componentes/ui/avisos";
import { exigirUsuario } from "@/lib/sessao";

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const { perfil } = await exigirUsuario();
  return (
    <ProvedorAvisos>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-papel focus:p-3"
      >
        Ir para o conteúdo
      </a>
      <div className="lg:flex">
        <Navegacao nome={perfil.nome} admin={perfil.papel === "admin"} />
        <main
          id="conteudo"
          className="min-w-0 grow px-4 pt-6 pb-28 sm:px-8 lg:px-10 lg:pt-8 lg:pb-12"
        >
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </ProvedorAvisos>
  );
}
