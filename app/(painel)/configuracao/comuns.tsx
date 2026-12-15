"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { useAcao } from "@/componentes/ui/avisos";
import { Botao } from "@/componentes/ui/botao";
import { Dialogo } from "@/componentes/ui/dialogo";
import type { Resposta } from "@/lib/resposta";
import { excluirItem } from "./acoes";

const SECOES = [
  ["regionais", "Regionais"],
  ["bases", "Bases"],
  ["servicos", "Serviços"],
  ["adicionais", "Adicionais"],
  ["planos", "Planos"],
  ["tabelas", "Tabelas de preços"],
  ["usuarios", "Usuários"],
  ["conferencia", "Conferência"],
];

export function AbasConfiguracao() {
  const atual = usePathname().split("/")[2];
  return (
    <nav aria-label="Configuração" className="-mx-4 mb-8 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-linha">
        {SECOES.map(([rota, nome]) => (
          <li key={rota}>
            <Link
              href={`/configuracao/${rota}`}
              aria-current={atual === rota ? "page" : undefined}
              className={`-mb-px block border-b-3 px-3 py-2.5 font-semibold ${
                atual === rota
                  ? "border-cobalto text-cobalto"
                  : "border-transparent text-tinta-suave hover:text-tinta"
              }`}
            >
              {nome}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Botão que abre uma janela com formulário. Fecha sozinha quando salva. */
export function EditorEmDialogo({
  botao,
  titulo,
  novo = false,
  largo,
  salvar,
  children,
}: {
  botao: string;
  titulo: string;
  novo?: boolean;
  largo?: boolean;
  salvar: (formulario: FormData) => Promise<Resposta>;
  children: (campos: Record<string, string>) => ReactNode;
}) {
  const [aberto, definirAberto] = useState(false);
  return (
    <>
      <Botao
        variante={novo ? "primario" : "secundario"}
        pequeno={!novo}
        onClick={() => definirAberto(true)}
      >
        {botao}
      </Botao>
      {aberto && (
        <Dialogo titulo={titulo} largo={largo} aoFechar={() => definirAberto(false)}>
          <Formulario salvar={salvar} aoFechar={() => definirAberto(false)}>
            {children}
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}

function Formulario({
  salvar,
  aoFechar,
  children,
}: {
  salvar: (formulario: FormData) => Promise<Resposta>;
  aoFechar: () => void;
  children: (campos: Record<string, string>) => ReactNode;
}) {
  const { pendente, campos, executar } = useAcao();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const formulario = new FormData(evento.currentTarget);
        executar(() => salvar(formulario), aoFechar);
      }}
    >
      {children(campos)}
      {Object.keys(campos).length > 0 && (
        <p role="alert" className="font-semibold text-vermelho">
          {Object.values(campos)[0]}
        </p>
      )}
      <div className="flex gap-2">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : "Salvar"}
        </Botao>
        <Botao variante="sutil" onClick={aoFechar}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}

export function BotaoExcluir({
  recurso,
  id,
  nome,
  detalhe,
}: {
  recurso: string;
  id: string;
  nome: string;
  detalhe?: string;
}) {
  const [aberto, definirAberto] = useState(false);
  const { pendente, executar } = useAcao();
  return (
    <>
      <Botao variante="perigoLeve" pequeno onClick={() => definirAberto(true)}>
        Excluir
      </Botao>
      {aberto && (
        <Dialogo titulo={`Excluir "${nome}"?`} aoFechar={() => definirAberto(false)}>
          <p className="mb-5">
            {detalhe} Cotações já geradas continuam como estão. Esta exclusão não pode ser desfeita.
          </p>
          <div className="flex gap-2">
            <Botao
              variante="perigo"
              disabled={pendente}
              onClick={() => executar(() => excluirItem(recurso, id), () => definirAberto(false))}
            >
              {pendente ? "Excluindo…" : "Excluir"}
            </Botao>
            <Botao variante="sutil" onClick={() => definirAberto(false)}>
              Cancelar
            </Botao>
          </div>
        </Dialogo>
      )}
    </>
  );
}
