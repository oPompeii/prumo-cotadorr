"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** Janela modal nativa: o navegador cuida do foco, do Esc e do fundo inerte. */
export function Dialogo({
  titulo,
  aoFechar,
  children,
  largo = false,
}: {
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
  largo?: boolean;
}) {
  const janela = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const atual = janela.current;
    atual?.showModal();
    return () => atual?.close();
  }, []);

  return (
    <dialog
      ref={janela}
      aria-label={titulo}
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg bg-papel p-5 text-tinta shadow-md sm:p-6 ${largo ? "max-w-3xl" : "max-w-lg"}`}
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="titulo text-xl text-noite">{titulo}</h2>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar"
          className="-mt-1 -mr-1 grid size-11 place-items-center rounded-md text-2xl leading-none hover:bg-concreto"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
