import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrumoAnimado } from "@/componentes/animacao/prumo-animado";
import { Marca } from "@/componentes/marca/marca";
import SplitText from "@/componentes/reactbits/SplitText";
import { ProvedorAvisos } from "@/componentes/ui/avisos";
import { lerSessao } from "@/lib/sessao";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin({ searchParams }: PageProps<"/login">) {
  if (await lerSessao()) redirect("/");
  const { voltar } = await searchParams;

  return (
    <ProvedorAvisos>
      <main className="grid min-h-dvh lg:grid-cols-[1fr_minmax(26rem,38%)]">
        <div className="relative hidden overflow-hidden bg-noite text-white lg:block">
          <PrumoAnimado altura="46vh" className="absolute top-0 left-[18%] text-white" />
          <div className="absolute right-12 bottom-14 left-[18%] pl-8">
            <SplitText
              tag="p"
              text="Cotação certa, no prumo."
              splitType="words"
              textAlign="left"
              trigger="load"
              duration={0.8}
              delay={70}
              className="titulo max-w-[12ch] text-6xl xl:text-7xl"
            />
          </div>
        </div>
        <div className="flex flex-col justify-center bg-papel px-6 py-10 sm:px-12">
          <div className="mx-auto w-full max-w-sm">
            <Marca />
            <h1 className="titulo mt-10 mb-6 text-2xl text-noite">Entre para cotar</h1>
            <FormularioLogin voltar={typeof voltar === "string" ? voltar : "/"} />
            <p className="mt-6 text-sm text-tinta-suave">
              Sem acesso ou esqueceu a senha? Peça ao administrador da sua base.
            </p>
          </div>
        </div>
      </main>
    </ProvedorAvisos>
  );
}
