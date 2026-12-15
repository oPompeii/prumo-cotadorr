import Image from "next/image";
import logo from "@/public/marca/logo-prumo.webp";

/** O símbolo: o fio e o peso do prumo. Herda a cor por `currentColor`. */
export function Simbolo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="4 0 24 32" className={className} aria-hidden="true">
      <circle cx="16" cy="4" r="2.4" fill="var(--color-latao)" />
      <path d="M16 6.4V13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 30.5 8 18.5Q16 10.5 24 18.5Z" fill="currentColor" />
    </svg>
  );
}

/** Símbolo e nome, para o menu. */
export function Marca() {
  return (
    <span className="inline-flex items-center gap-2.5 text-white">
      <Simbolo className="h-9 w-auto" />
      <span className="flex flex-col">
        <span className="titulo text-2xl leading-none">Prumo</span>
        <span className="mt-1 text-xs leading-none font-semibold text-noite-texto">
          Proteção Veicular
        </span>
      </span>
    </span>
  );
}

/** A logo completa, para o login e a proposta. Tem fundo escuro próprio. */
export function Logo({ className = "", prioridade }: { className?: string; prioridade?: boolean }) {
  return (
    <Image
      src={logo}
      alt="Prumo Proteção Veicular"
      sizes="(min-width: 64rem) 26rem, 12rem"
      className={className}
      loading={prioridade ? "eager" : undefined}
    />
  );
}
