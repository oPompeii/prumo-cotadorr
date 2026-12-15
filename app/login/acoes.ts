"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { errado, entradaInvalida, type Resposta } from "@/lib/resposta";
import { criarBanco } from "@/lib/supabase/servidor";

const formato = z.object({
  email: z.email("Digite um e-mail válido.").max(200),
  senha: z.string().min(1, "Digite a senha.").max(200),
  // Só caminho interno: "//site" e "https://site" levariam para fora.
  voltar: z.string().regex(/^\/(?![/\\])/).max(300).catch("/"),
});

export async function entrar(dados: unknown): Promise<Resposta> {
  const lido = formato.safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const { email, senha, voltar } = lido.data;

  const banco = await criarBanco();
  const { data, error } = await banco.auth.signInWithPassword({ email, password: senha });
  if (error) {
    if (error.code === "user_banned") return errado("Este acesso foi desativado.");
    if (error.status === 429) return errado("Muitas tentativas. Espere um minuto e tente de novo.");
    if (error.code === "invalid_credentials") return errado("E-mail ou senha não conferem.");
    console.error("Falha no login:", error.code, error.message);
    return errado("Não deu para entrar agora. Tente de novo em instantes.");
  }

  const { data: perfil } = await banco
    .from("perfis")
    .select("ativo")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!perfil?.ativo) {
    await banco.auth.signOut({ scope: "local" });
    return errado("Este acesso foi desativado. Fale com o administrador.");
  }
  redirect(voltar);
}

export async function sair() {
  const banco = await criarBanco();
  await banco.auth.signOut({ scope: "local" });
  redirect("/login");
}
