"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sair } from "@/app/login/acoes";
import { Marca } from "./marca/marca";

interface Destino {
  href: string;
  nome: string;
  icone: keyof typeof ICONES;
  /** Nome curto para a barra do celular. */
  curto?: string;
}

const ICONES = {
  inicio: "M3 11 12 4l9 7M6 9.5V20h12V9.5",
  funil: "M4 5h4v14H4zM10 5h4v10h-4zM16 5h4v6h-4z",
  nova: "M12 5v14M5 12h14",
  cotacoes: "M6 3h9l4 4v14H6zM9 11h7M9 15h7",
  configuracao: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
};

const PRINCIPAL: Destino[] = [
  { href: "/", nome: "Início", icone: "inicio" },
  { href: "/negociacoes", nome: "Funil", icone: "funil" },
  { href: "/negociacoes/nova", nome: "Nova negociação", curto: "Nova", icone: "nova" },
  { href: "/cotacoes", nome: "Cotações", icone: "cotacoes" },
];
const CONFIGURACAO: Destino = {
  href: "/configuracao",
  nome: "Configuração",
  curto: "Ajustes",
  icone: "configuracao",
};

function Icone({ nome }: { nome: keyof typeof ICONES }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONES[nome]} />
    </svg>
  );
}

/** O destino atual é o de endereço mais longo que combina com a página. */
function acharAtual(destinos: Destino[], caminho: string): string | undefined {
  return destinos
    .filter((d) => d.href === caminho || (d.href !== "/" && caminho.startsWith(`${d.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

export function Navegacao({ nome, admin }: { nome: string; admin: boolean }) {
  const caminho = usePathname();
  const destinos = admin ? [...PRINCIPAL, CONFIGURACAO] : PRINCIPAL;
  const atual = acharAtual(destinos, caminho);
  const posicao = destinos.findIndex((d) => d.href === atual);

  return (
    <>
      {/* Computador: o peso do prumo desce pelo fio até a seção atual. */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-noite text-white lg:flex">
        <Link href="/" className="px-5 pt-5 pb-8">
          <Marca clara />
        </Link>
        <nav aria-label="Principal" className="relative pl-5">
          <span className="absolute top-0 left-[1.45rem] h-full w-px bg-latao/50" />
          {posicao >= 0 && (
            <svg
              viewBox="4 24 24 40"
              aria-hidden="true"
              className="absolute top-2 left-[0.95rem] h-7 text-white transition-transform duration-500 ease-out"
              style={{ transform: `translateY(${posicao * 3}rem)` }}
            >
              <path d="M12 24h8v5h-8z" fill="var(--color-latao)" />
              <path d="M6 31h20v11L16 63 6 42z" fill="var(--color-latao)" />
            </svg>
          )}
          <ul>
            {destinos.map((d) => (
              <li key={d.href} className="h-12">
                <Link
                  href={d.href}
                  aria-current={d.href === atual ? "page" : undefined}
                  className={`ml-5 flex h-11 items-center rounded-l-md px-4 transition-colors ${
                    d.href === atual
                      ? "bg-noite-clara font-semibold text-white"
                      : "text-concreto hover:bg-noite-clara"
                  }`}
                >
                  {d.nome}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto border-t border-noite-clara p-5">
          <p className="truncate font-semibold">{nome}</p>
          <p className="text-sm text-concreto">{admin ? "Administrador" : "Vendedor"}</p>
          <form action={sair}>
            <button type="submit" className="mt-2 min-h-9 text-sm underline hover:text-latao">
              Sair
            </button>
          </form>
        </div>
      </aside>

      {/* Celular: marca em cima, navegação ao alcance do polegar. */}
      <header className="flex items-center justify-between bg-noite px-4 py-2 text-white lg:hidden">
        <Link href="/" aria-label="Prumo, ir para o início">
          <Marca clara />
        </Link>
        <form action={sair}>
          <button type="submit" className="min-h-11 px-2 text-sm underline">
            Sair
          </button>
        </form>
      </header>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-linha bg-papel pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="flex">
          {destinos.map((d) => (
            <li key={d.href} className="flex-1">
              <Link
                href={d.href}
                aria-current={d.href === atual ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 border-t-3 py-2 text-xs font-semibold ${
                  d.href === atual ? "border-latao text-cobalto" : "border-transparent text-tinta-suave"
                }`}
              >
                <Icone nome={d.icone} />
                {d.curto ?? d.nome}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
