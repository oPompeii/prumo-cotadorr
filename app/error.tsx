"use client";

import { Botao } from "@/componentes/ui/botao";

export default function Falha({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <h1 className="titulo text-2xl text-noite">Esta tela não carregou</h1>
      <p className="mt-2 mb-6">
        O servidor não respondeu como devia. O que já estava salvo continua salvo.
      </p>
      <Botao onClick={reset}>Tentar de novo</Botao>
    </main>
  );
}
