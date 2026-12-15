"use client";

import { useState } from "react";
import { mudarEtapa } from "@/app/(painel)/negociacoes/acoes";
import { ETAPAS, type Etapa } from "@/lib/dominio";
import { useAcao } from "./ui/avisos";
import { Botao } from "./ui/botao";
import { CampoTexto } from "./ui/campo";
import { Dialogo } from "./ui/dialogo";

/** Muda a etapa pelo teclado ou pelo toque. A perda pede o motivo. */
export function SeletorEtapa({ id, etapa, rotulo }: { id: string; etapa: Etapa; rotulo: string }) {
  const { pendente, executar } = useAcao();
  const [perdendo, definirPerdendo] = useState(false);

  return (
    <>
      <select
        aria-label={rotulo}
        className="campo min-h-10! py-1! text-sm font-semibold"
        value={etapa}
        disabled={pendente}
        onChange={(evento) => {
          const nova = evento.target.value as Etapa;
          if (nova === "perdida") definirPerdendo(true);
          else executar(() => mudarEtapa({ id, etapa: nova }));
        }}
      >
        {ETAPAS.map((e) => (
          <option key={e.id} value={e.id}>
            {e.nome}
          </option>
        ))}
      </select>
      {perdendo && <DialogoPerda id={id} aoFechar={() => definirPerdendo(false)} />}
    </>
  );
}

export function DialogoPerda({ id, aoFechar }: { id: string; aoFechar: () => void }) {
  const { pendente, executar } = useAcao();
  return (
    <Dialogo titulo="Marcar como perdida" aoFechar={aoFechar}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          const motivo = String(new FormData(evento.currentTarget).get("motivo"));
          executar(() => mudarEtapa({ id, etapa: "perdida", motivo }), aoFechar);
        }}
      >
        <CampoTexto
          rotulo="Motivo (opcional)"
          name="motivo"
          maxLength={300}
          list="motivos-de-perda"
          dica="Ajuda a entender depois o que está custando vendas."
        />
        <datalist id="motivos-de-perda">
          <option value="Preço" />
          <option value="Fechou com concorrente" />
          <option value="Veículo sem cobertura" />
          <option value="Parou de responder" />
          <option value="Desistiu" />
        </datalist>
        <div className="flex flex-wrap gap-2">
          <Botao type="submit" variante="perigo" disabled={pendente}>
            Marcar como perdida
          </Botao>
          <Botao variante="sutil" onClick={aoFechar}>
            Cancelar
          </Botao>
        </div>
      </form>
    </Dialogo>
  );
}
