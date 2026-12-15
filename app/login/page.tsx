import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PrumoAnimado } from "@/componentes/animacao/prumo-animado";
import { RolagemSuave } from "@/componentes/animacao/rolagem-suave";
import { Logo } from "@/componentes/marca/marca";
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
      <RolagemSuave />
      <main className="min-h-dvh bg-noite lg:grid lg:grid-cols-2">
        <section className="relative flex flex-col gap-5 overflow-hidden px-6 pt-6 pb-8 text-white lg:justify-between lg:p-14">
          {/* O fundo preto da logo some no azul da tela. */}
          <Logo prioridade className="-ml-1 w-44 mix-blend-screen lg:-ml-4 lg:w-96" />
          <PrumoAnimado className="absolute top-0 right-8 h-32 lg:right-16 lg:h-[62%]" />
          <div>
            <SplitText
              tag="p"
              text="Cotação no prumo."
              splitType="words"
              textAlign="left"
              trigger="load"
              duration={0.3}
              delay={70}
              className="titulo max-w-[8ch] text-[2.6rem] lg:text-6xl"
            />
            <p className="mt-4 hidden max-w-sm text-lg text-noite-texto lg:block">
              Do primeiro contato à proposta, com preço claro e na mão do cliente.
            </p>
          </div>
        </section>
        <section className="flex min-h-[60dvh] flex-col justify-center rounded-t-3xl bg-concreto-claro px-6 py-8 max-lg:justify-start lg:rounded-none">
          <div className="mx-auto w-full max-w-100">
            <h1 className="titulo text-[2rem]">Entrar</h1>
            <p className="mt-1 mb-6 text-tinta-suave">Use o e-mail e a senha da sua conta.</p>
            <FormularioLogin voltar={typeof voltar === "string" ? voltar : "/"} />
            <p className="mt-6 text-sm text-tinta-suave">
              Sem acesso ou esqueceu a senha? Peça ao administrador da sua base.
            </p>
          </div>
        </section>
      </main>
    </ProvedorAvisos>
  );
}
