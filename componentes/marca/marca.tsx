/** O símbolo: o fio e o peso do prumo. Herda a cor do corpo por `currentColor`. */
export function Simbolo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 64" className={className} aria-hidden="true">
      <path d="M16 0v26" stroke="var(--color-latao)" strokeWidth="2.5" />
      <path d="M12 24h8v5h-8z" fill="var(--color-latao)" />
      <path d="M6 31h20v11L16 63 6 42z" fill="currentColor" />
      <path d="M16 31h10v11L16 63z" fill="#000" opacity=".18" />
    </svg>
  );
}

export function Marca({ clara = false }: { clara?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Simbolo className={`h-11 w-auto ${clara ? "text-white" : "text-cobalto"}`} />
      <span className="flex flex-col">
        <span className={`titulo text-2xl leading-none ${clara ? "text-white" : "text-noite"}`}>
          Prumo
        </span>
        <span className={`text-xs ${clara ? "text-concreto" : "text-tinta-suave"}`}>
          Proteção Veicular
        </span>
      </span>
    </span>
  );
}
