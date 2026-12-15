"use client";

import { unstable_rethrow } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
  useTransition,
} from "react";
import type { Resposta } from "@/lib/resposta";

interface Mensagem {
  id: number;
  texto: string;
  erro: boolean;
}

const ContextoAvisos = createContext<(texto: string, erro?: boolean) => void>(() => {});

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [mensagens, definirMensagens] = useState<Mensagem[]>([]);
  const proximo = useRef(0);

  const avisar = useCallback((texto: string, erro = false) => {
    const id = proximo.current++;
    definirMensagens((atuais) => [...atuais.slice(-2), { id, texto, erro }]);
    setTimeout(
      () => definirMensagens((atuais) => atuais.filter((m) => m.id !== id)),
      erro ? 8000 : 4500,
    );
  }, []);

  return (
    <ContextoAvisos value={avisar}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-20 z-50 flex flex-col items-center gap-2 lg:top-4 lg:items-end print:hidden"
      >
        {mensagens.map((m) => (
          <p
            key={m.id}
            className={`max-w-lg rounded-md shadow-md px-4 py-3 font-semibold text-white ${m.erro ? "bg-vermelho" : "bg-noite"}`}
          >
            {m.texto}
          </p>
        ))}
      </div>
    </ContextoAvisos>
  );
}

export const useAviso = () => useContext(ContextoAvisos);

/** Executa uma server action cuidando de espera, aviso e erros por campo. */
export function useAcao({ silencioso = false }: { silencioso?: boolean } = {}) {
  const [pendente, iniciar] = useTransition();
  const [campos, definirCampos] = useState<Record<string, string>>({});
  // Para telas que mostram a falha no próprio formulário.
  const [falha, definirFalha] = useState<string>();
  const avisar = useAviso();

  function contar(mensagem: string, erro: boolean) {
    if (silencioso) definirFalha(erro ? mensagem : undefined);
    else avisar(mensagem, erro);
  }

  function executar<T>(acao: () => Promise<Resposta<T>>, aoDarCerto?: (dados: T) => void) {
    iniciar(async () => {
      try {
        const resposta = await acao();
        definirCampos(resposta.ok ? {} : (resposta.campos ?? {}));
        if (resposta.mensagem) contar(resposta.mensagem, !resposta.ok);
        if (resposta.ok) aoDarCerto?.(resposta.dados);
      } catch (erro) {
        // Redirecionamentos do Next passam por aqui e precisam seguir.
        unstable_rethrow(erro);
        contar("Sem conexão com o servidor. Confira a internet e tente de novo.", true);
      }
    });
  }

  return { pendente, campos, falha, executar };
}
