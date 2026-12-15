"use client";

import { useState } from "react";
import { useAcao } from "@/componentes/ui/avisos";
import { Etiqueta, Painel } from "@/componentes/ui/blocos";
import { Botao } from "@/componentes/ui/botao";
import { Campo } from "@/componentes/ui/campo";
import { type CasoRodado, rodarGravados, rodarTexto } from "./acoes";

export function Conferencia({ exemplo }: { exemplo: string }) {
  const { pendente, executar } = useAcao();
  const [casos, definirCasos] = useState<CasoRodado[] | null>(null);
  const [texto, definirTexto] = useState(exemplo);

  const comparados = casos?.filter((c) => c.diferencas) ?? [];
  const batem = comparados.filter((c) => !c.diferencas!.length).length;

  return (
    <div className="flex flex-col gap-6">
      <Painel titulo="Casos de conferência">
        <p className="mb-4 max-w-prose">
          Roda os casos gravados com as tabelas como estão agora. Depois de mudar preço, vigência ou
          composição, é normal que algum deixe de bater: a diferença mostra o efeito da mudança.
        </p>
        <Botao disabled={pendente} onClick={() => executar(rodarGravados, definirCasos)}>
          {pendente ? "Rodando…" : "Rodar os casos"}
        </Botao>
      </Painel>

      <Painel titulo="Rodar outra entrada">
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            executar(() => rodarTexto(texto), definirCasos);
          }}
        >
          <Campo
            rotulo="Entrada em JSON"
            dica="Os campos da seção 7 do playbook. Aceita data passada, um caso com “entrada” e “esperado”, ou uma lista."
          >
            {(props) => (
              <textarea
                {...props}
                className="campo min-h-72 font-mono text-sm"
                spellCheck={false}
                value={texto}
                onChange={(evento) => definirTexto(evento.target.value)}
              />
            )}
          </Campo>
          <Botao type="submit" variante="secundario" className="mt-3" disabled={pendente}>
            Calcular
          </Botao>
        </form>
      </Painel>

      {casos && (
        <section aria-live="polite">
          <h2 className="titulo mb-4 text-xl text-noite">
            {comparados.length
              ? `${batem} de ${comparados.length} ${comparados.length === 1 ? "bate" : "batem"} ao centavo`
              : "Resultado"}
          </h2>
          <ul className="divide-y divide-linha rounded-lg border border-linha bg-papel">
            {casos.map((c) => (
              <li key={c.id} className="p-4">
                <details open={!c.diferencas || c.diferencas.length > 0}>
                  <summary>
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <strong>{c.id}</strong> {c.titulo}
                      {c.diferencas && (
                        <Etiqueta tom={c.diferencas.length ? "vermelho" : "verde"}>
                          {c.diferencas.length ? "Não bate" : "Bate"}
                        </Etiqueta>
                      )}
                    </span>
                  </summary>
                  {c.diferencas && c.diferencas.length > 0 && (
                    <ul className="mt-3 list-disc pl-5 text-vermelho">
                      {c.diferencas.map((d) => (
                        <li key={d.campo}>
                          {d.campo}: esperado {JSON.stringify(d.esperado) ?? "ausente"}, obtido{" "}
                          {JSON.stringify(d.obtido) ?? "ausente"}
                        </li>
                      ))}
                    </ul>
                  )}
                  <pre className="mt-3 max-h-96 overflow-auto rounded-md bg-concreto p-3 text-sm">
                    {JSON.stringify(c.obtido, null, 2)}
                  </pre>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
