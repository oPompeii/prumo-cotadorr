"use client";

import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { lerReais, paraCampo } from "@/lib/formato";
import { Icone } from "./icone";

interface PropsCampo {
  rotulo: string;
  dica?: ReactNode;
  erro?: string;
  className?: string;
}

type PropsDoControle = {
  id: string;
  "aria-invalid": boolean | undefined;
  "aria-describedby": string | undefined;
};

/** Rótulo, dica e erro ligados ao controle para leitor de tela. */
export function Campo({
  rotulo,
  dica,
  erro,
  className = "",
  children,
}: PropsCampo & { children: (props: PropsDoControle) => ReactNode }) {
  const id = useId();
  const descricao = erro || dica ? `${id}-ajuda` : undefined;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-bold">
        {rotulo}
      </label>
      {children({ id, "aria-invalid": erro ? true : undefined, "aria-describedby": descricao })}
      {descricao && (
        <p
          id={descricao}
          className={`flex gap-1.5 text-sm ${erro ? "font-semibold text-vermelho" : "text-tinta-suave"}`}
        >
          {erro && <Icone nome="alerta" className="size-4.5" />}
          {erro ?? dica}
        </p>
      )}
    </div>
  );
}

export function CampoTexto({
  rotulo,
  dica,
  erro,
  className,
  ...entrada
}: PropsCampo & ComponentProps<"input">) {
  return (
    <Campo rotulo={rotulo} dica={dica} erro={erro} className={className}>
      {(props) => <input className="campo" {...entrada} {...props} />}
    </Campo>
  );
}

export function CampoSelecao({
  rotulo,
  dica,
  erro,
  className,
  children,
  ...selecao
}: PropsCampo & ComponentProps<"select">) {
  return (
    <Campo rotulo={rotulo} dica={dica} erro={erro} className={className}>
      {(props) => (
        <select className="campo" {...selecao} {...props}>
          {children}
        </select>
      )}
    </Campo>
  );
}

interface PropsReais {
  valor: number | null;
  aoMudar: (centavos: number | null) => void;
}

/**
 * Entrada em reais que guarda centavos inteiros. Enquanto a pessoa digita, o texto é dela;
 * ao sair, volta formatado. Texto que não é valor fica marcado e não é enviado.
 */
export function EntradaReais({
  valor,
  aoMudar,
  className = "",
  ...entrada
}: PropsReais & Omit<ComponentProps<"input">, "value" | "onChange">) {
  const [rascunho, definirRascunho] = useState<string | null>(null);
  const invalido = Boolean(rascunho?.trim()) && lerReais(rascunho!) === null;
  return (
    <input
      {...entrada}
      className={`campo text-right ${className}`}
      inputMode="decimal"
      value={rascunho ?? paraCampo(valor)}
      aria-invalid={invalido || entrada["aria-invalid"]}
      onChange={(evento) => {
        definirRascunho(evento.target.value);
        aoMudar(lerReais(evento.target.value));
      }}
      onBlur={() => {
        if (!invalido) definirRascunho(null);
      }}
    />
  );
}

export function CampoReais({
  rotulo,
  dica,
  erro,
  className,
  ...entrada
}: PropsCampo & ComponentProps<typeof EntradaReais>) {
  return (
    <Campo rotulo={rotulo} dica={dica} erro={erro} className={className}>
      {(props) => <EntradaReais {...entrada} {...props} />}
    </Campo>
  );
}

export function Marcador({
  rotulo,
  complemento,
  className = "",
  ...entrada
}: { rotulo: ReactNode; complemento?: ReactNode } & ComponentProps<"input">) {
  return (
    <label
      className={`flex min-h-11 items-center gap-3 ${entrada.disabled ? "text-tinta-suave" : "cursor-pointer"} ${className}`}
    >
      <input type="checkbox" className="size-5.5 shrink-0 accent-cobalto" {...entrada} />
      <span className="grow">{rotulo}</span>
      {complemento}
    </label>
  );
}
