import type { ReactNode } from "react";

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
        <h1 className="titulo text-2xl text-noite sm:text-3xl">{titulo}</h1>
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
    <section className={`rounded-lg border border-linha bg-papel p-4 sm:p-6 ${className}`}>
      {(titulo || acoes) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="titulo text-lg text-noite">{titulo}</h2>}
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

export const TOM_DA_ETAPA: Record<string, Tom> = {
  novo_lead: "neutro",
  cotacao: "cobalto",
  em_negociacao: "latao",
  venda: "verde",
  perdida: "vermelho",
};

export function Etiqueta({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${TONS[tom]}`}
    >
      {children}
    </span>
  );
}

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
    <div role="status" className={`rounded-md p-4 ${TONS[tom]}`}>
      {titulo && <p className="font-bold">{titulo}</p>}
      {children && <div className={titulo ? "mt-1" : ""}>{children}</div>}
    </div>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-[#8592ab] px-6 py-10 text-center">
      <p className="font-bold">{titulo}</p>
      {children && <div className="mt-2 text-tinta-suave">{children}</div>}
    </div>
  );
}

/** Tabela que vira rolagem horizontal quando não cabe. */
export function Tabela({ colunas, children }: { colunas: string[]; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-lg border border-linha bg-papel">
      <table className="w-full text-left">
        <thead className="border-b border-linha bg-concreto-claro text-sm text-tinta-suave">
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
