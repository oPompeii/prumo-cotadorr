const DESENHOS = {
  inicio: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  funil: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v6h-4z",
  cotacoes: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8",
  configuracao: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  mais: "M12 5v14M5 12h14",
  certo: "M5 12l5 5 9-10",
  alerta: "M12 3 2 21h20zM12 10v5M12 18h.01",
  informacao: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 8h.01",
  voltar: "M15 5l-7 7 7 7",
  avancar: "M9 5l7 7-7 7",
  abrir: "M6 9l6 6 6-6",
  relogio: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  imprimir: "M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z",
  alca: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
} as const;

export type NomeDoIcone = keyof typeof DESENHOS;

export function Icone({ nome, className = "size-5" }: { nome: NomeDoIcone; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={nome === "alca" ? 3 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={DESENHOS[nome]} />
    </svg>
  );
}
