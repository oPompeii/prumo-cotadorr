import Link from "next/link";
import type { ComponentProps } from "react";

const VARIANTES = {
  primario: "bg-cobalto text-white hover:bg-cobalto-forte",
  secundario: "border border-cobalto bg-papel text-cobalto hover:bg-cobalto-claro",
  sutil: "text-cobalto hover:bg-cobalto-claro",
  perigo: "border border-vermelho bg-papel text-vermelho hover:bg-vermelho-claro",
  latao: "bg-latao text-noite hover:brightness-105",
} as const;

type Variante = keyof typeof VARIANTES;

export function estiloBotao(variante: Variante = "primario", pequeno = false): string {
  const tamanho = pequeno ? "min-h-9 px-3 text-sm" : "min-h-11 px-4";
  return `inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${tamanho} ${VARIANTES[variante]}`;
}

interface Aparencia {
  variante?: Variante;
  pequeno?: boolean;
}

export function Botao({
  variante,
  pequeno,
  className = "",
  type = "button",
  ...resto
}: ComponentProps<"button"> & Aparencia) {
  return (
    <button type={type} className={`${estiloBotao(variante, pequeno)} ${className}`} {...resto} />
  );
}

export function BotaoLink({
  variante,
  pequeno,
  className = "",
  ...resto
}: ComponentProps<typeof Link> & Aparencia) {
  return <Link className={`${estiloBotao(variante, pequeno)} ${className}`} {...resto} />;
}
