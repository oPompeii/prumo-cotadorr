"use client";

import { Botao } from "@/componentes/ui/botao";
import { useAcao } from "@/componentes/ui/avisos";
import { CampoTexto } from "@/componentes/ui/campo";
import { entrar } from "./acoes";

export function FormularioLogin({ voltar }: { voltar: string }) {
  const { pendente, campos, executar } = useAcao();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const dados = Object.fromEntries(new FormData(evento.currentTarget));
        executar(() => entrar({ ...dados, voltar }));
      }}
    >
      <CampoTexto
        rotulo="E-mail"
        name="email"
        type="email"
        autoComplete="username"
        required
        erro={campos.email}
      />
      <CampoTexto
        rotulo="Senha"
        name="senha"
        type="password"
        autoComplete="current-password"
        required
        erro={campos.senha}
      />
      <Botao type="submit" disabled={pendente} className="mt-2">
        {pendente ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
