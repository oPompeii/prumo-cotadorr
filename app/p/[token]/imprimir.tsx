"use client";

import { Botao } from "@/componentes/ui/botao";

export function BotaoImprimir() {
  return (
    <Botao variante="secundario" onClick={() => window.print()}>
      Imprimir ou salvar em PDF
    </Botao>
  );
}
