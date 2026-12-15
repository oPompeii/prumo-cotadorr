"use client";

import { Botao } from "@/componentes/ui/botao";
import { useAcao } from "@/componentes/ui/avisos";
import { Aviso } from "@/componentes/ui/blocos";
import { CampoTexto } from "@/componentes/ui/campo";
import { entrar } from "./acoes";

export function FormularioLogin({ voltar }: { voltar: string }) {
  const { pendente, campos, falha, executar } = useAcao({ silencioso: true });
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const dados = Object.fromEntries(new FormData(evento.currentTarget));
        executar(() => entrar({ ...dados, voltar }));
      }}
    >
      {falha && (
        <Aviso tom="vermelho" titulo={falha}>
          Se esqueceu a senha, fale com o administrador da sua base.
        </Aviso>
      )}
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
