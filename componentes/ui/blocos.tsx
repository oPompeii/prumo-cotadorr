import type { ReactNode } from "react";
import { Simbolo } from "@/componentes/marca/marca";
import { Icone, type NomeDoIcone } from "./icone";

export function CabecalhoPagina({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="titulo text-[1.75rem] text-tinta sm:text-[2rem]">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-prose text-tinta-suave">{descricao}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Painel({
  titulo,
  acoes,
  children,
  className = "",
}: {
  titulo?: string;
  acoes?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-linha bg-papel p-5 shadow-sm sm:p-6 ${className}`}>
      {(titulo || acoes) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="titulo text-xl text-tinta">{titulo}</h2>}
          {acoes}
        </div>
      )}
      {children}
    </section>
  );
}

const TONS = {
  neutro: "bg-concreto text-tinta",
  cobalto: "bg-cobalto-claro text-cobalto-forte",
  latao: "bg-latao-claro text-latao-escuro",
  verde: "bg-verde-claro text-verde",
  vermelho: "bg-vermelho-claro text-vermelho",
} as const;

export type Tom = keyof typeof TONS;

/** Cada situação tem cor e símbolo: a cor nunca é o único sinal. */
const SITUACOES = {
  novo_lead: { tom: "neutro", simbolo: "●", nome: "Novo lead" },
  cotacao: { tom: "cobalto", simbolo: "◆", nome: "Cotação" },
  em_negociacao: { tom: "latao", simbolo: "▲", nome: "Em negociação" },
  venda: { tom: "verde", simbolo: "✓", nome: "Venda" },
  perdida: { tom: "vermelho", simbolo: "✕", nome: "Perdida" },
  valida: { tom: "verde", simbolo: "✓", nome: "Válida" },
  vencida: { tom: "neutro", simbolo: "◷", nome: "Vencida" },
  fora: { tom: "vermelho", simbolo: "!", nome: "Fora da tabela" },
} as const satisfies Record<string, { tom: Tom; simbolo: string; nome: string }>;

export function Situacao({
  de,
  children,
}: {
  de: keyof typeof SITUACOES;
  /** Troca o nome padrão, por exemplo pelo motivo. */
  children?: ReactNode;
}) {
  const { tom, simbolo, nome } = SITUACOES[de];
  return (
    <Etiqueta tom={tom}>
      <span aria-hidden="true" className="text-xs">
        {simbolo}
      </span>
      {children ?? nome}
    </Etiqueta>
  );
}

export function Etiqueta({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] leading-tight font-bold whitespace-nowrap ${TONS[tom]}`}
    >
      {children}
    </span>
  );
}

const ICONE_DO_TOM: Record<Tom, NomeDoIcone> = {
  neutro: "informacao",
  cobalto: "informacao",
  latao: "alerta",
  verde: "certo",
  vermelho: "alerta",
};

export function Aviso({
  tom = "cobalto",
  titulo,
  children,
}: {
  tom?: Tom;
  titulo?: string;
  children?: ReactNode;
}) {
  return (
    <div role="status" className={`flex gap-3 rounded-md px-4 py-3 ${TONS[tom]}`}>
      <Icone nome={ICONE_DO_TOM[tom]} className="mt-0.5 size-5" />
      <div className="min-w-0">
        {titulo && <p className="font-bold">{titulo}</p>}
        {children && <div className="text-tinta">{children}</div>}
      </div>
    </div>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-linha bg-papel px-6 py-10 text-center shadow-sm">
      <Simbolo className="mx-auto mb-3 h-10 text-borda-campo" />
      <p className="titulo text-xl">{titulo}</p>
      {children && <div className="mt-2 text-tinta-suave">{children}</div>}
    </div>
  );
}

const PASSOS = ["Cliente", "Veículo", "Cotação", "Proposta"];

/** Onde a pessoa está no caminho do cliente à proposta. */
export function Passos({ atual }: { atual: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Passos da negociação" className="mb-6 flex items-center gap-2 text-sm">
      {PASSOS.map((nome, indice) => {
        const passo = indice + 1;
        const feito = passo < atual;
        return (
          <li
            key={nome}
            aria-current={passo === atual ? "step" : undefined}
            className={`flex items-center gap-2 ${indice ? "grow" : ""}`}
          >
            {indice > 0 && (
              <span
                aria-hidden="true"
                className={`h-0.5 min-w-3 grow ${passo <= atual ? "bg-verde" : "bg-linha"}`}
              />
            )}
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full font-extrabold ${
                feito
                  ? "bg-verde text-white"
                  : passo === atual
                    ? "bg-cobalto text-white"
                    : "border-2 border-borda-campo bg-papel text-tinta-suave"
              }`}
            >
              {feito ? <Icone nome="certo" className="size-4" /> : passo}
            </span>
            <span
              className={
                passo === atual ? "font-extrabold" : "font-semibold text-tinta-suave max-sm:sr-only"
              }
            >
              {nome}
              {feito && <span className="sr-only"> (concluído)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Tabela que vira rolagem horizontal quando não cabe. */
export function Tabela({ colunas, children }: { colunas: string[]; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-lg border border-linha bg-papel shadow-sm">
      <table className="w-full text-left">
        <thead className="border-b border-linha bg-concreto text-sm text-tinta-suave">
          <tr>
            {colunas.map((coluna) => (
              <th key={coluna} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                {coluna === "Ações" ? <span className="sr-only">Ações</span> : coluna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-linha [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  );
}
