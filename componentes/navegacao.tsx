"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sair } from "@/app/login/acoes";
import { Marca, Simbolo } from "./marca/marca";
import { Icone, type NomeDoIcone } from "./ui/icone";

interface Destino {
  href: string;
  nome: string;
  icone: NomeDoIcone;
  /** Nome curto para a barra do celular. */
  curto?: string;
}

const PRINCIPAL: Destino[] = [
  { href: "/", nome: "Início", icone: "inicio" },
  { href: "/negociacoes", nome: "Funil", icone: "funil" },
  { href: "/cotacoes", nome: "Cotações", icone: "cotacoes" },
];
const CONFIGURACAO: Destino = {
  href: "/configuracao",
  nome: "Configuração",
  curto: "Config.",
  icone: "configuracao",
};

const ehAtual = (href: string, caminho: string) =>
  href === caminho || (href !== "/" && caminho.startsWith(`${href}/`));

export function Navegacao({ nome, admin }: { nome: string; admin: boolean }) {
  const caminho = usePathname();
  const destinos = admin ? [...PRINCIPAL, CONFIGURACAO] : PRINCIPAL;
  // Dentro de uma negociação, o celular troca as abas pela barra do cotador.
  const dentroDaNegociacao = caminho.startsWith("/negociacoes/");

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-7 bg-noite px-4 py-6 text-white lg:flex">
        <Link href="/" className="px-1">
          <Marca />
        </Link>
        <nav aria-label="Principal">
          <ul className="flex flex-col gap-1">
            {destinos.map((d) => {
              const atual = ehAtual(d.href, caminho);
              return (
                <li key={d.href}>
                  <Link
                    href={d.href}
                    aria-current={atual ? "page" : undefined}
                    className={`flex min-h-12 items-center gap-3 rounded-md px-3.5 transition-colors ${
                      atual
                        ? "bg-noite-clara font-extrabold"
                        : "font-semibold text-noite-texto hover:bg-noite-clara/50"
                    }`}
                  >
                    <Icone nome={d.icone} className="size-5.5" />
                    {d.nome}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-auto border-t border-noite-clara pt-4">
          <p className="truncate font-bold">{nome}</p>
          <p className="text-sm text-noite-texto">{admin ? "Administrador" : "Vendedor"}</p>
          <form action={sair}>
            <button
              type="submit"
              className="min-h-11 text-sm font-semibold text-noite-texto underline hover:text-white"
            >
              Sair da conta
            </button>
          </form>
        </div>
      </aside>

      <header className="flex min-h-14 items-center justify-between border-b border-linha bg-papel px-4 lg:hidden">
        {dentroDaNegociacao ? (
          <Link href="/negociacoes" className="-ml-2 flex min-h-11 items-center gap-2 px-2 font-bold">
            <Icone nome="voltar" className="size-5.5 text-cobalto" />
            Funil
          </Link>
        ) : (
          <Link href="/" className="titulo flex min-h-11 items-center gap-3 text-xl">
            <Simbolo className="h-7 w-auto text-cobalto" />
            Prumo
          </Link>
        )}
        <form action={sair}>
          <button type="submit" className="min-h-11 px-2 text-sm font-semibold text-tinta-suave underline">
            Sair
          </button>
        </form>
      </header>
      {!dentroDaNegociacao && (
        <nav
          aria-label="Principal"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-linha bg-papel pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="flex">
            {destinos.map((d) => {
              const atual = ehAtual(d.href, caminho);
              return (
                <li key={d.href} className="flex-1">
                  <Link
                    href={d.href}
                    aria-current={atual ? "page" : undefined}
                    className={`flex min-h-16 flex-col items-center justify-center text-xs ${
                      atual ? "font-extrabold text-cobalto" : "font-semibold text-tinta-suave"
                    }`}
                  >
                    <span className={`rounded-full px-4.5 py-1 ${atual ? "bg-cobalto-claro" : ""}`}>
                      <Icone nome={d.icone} className="size-5.5" />
                    </span>
                    {d.curto ?? d.nome}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}
