import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { criarBanco } from "./supabase/servidor";

export interface Perfil {
  user_id: string;
  nome: string;
  email: string;
  whatsapp: string;
  papel: "admin" | "vendedor";
  base: string | null;
  ativo: boolean;
}

/**
 * Perfil de quem está logado, ou null sem login, sem perfil ou desativado.
 * Supabase fora do ar não é "sem login": vira erro, para ninguém perder o que digitou.
 */
export const lerSessao = cache(async () => {
  const banco = await criarBanco();
  const { data: sessao, error: falha } = await banco.auth.getUser();
  if (falha && (isAuthRetryableFetchError(falha) || falha.status === 429 || falha.status! >= 500))
    throw new Error(`Não deu para conferir a sessão: ${falha.message}`);
  if (!sessao.user) return null;
  const { data: perfil, error } = await banco
    .from("perfis")
    .select("user_id, nome, email, whatsapp, papel, base, ativo")
    .eq("user_id", sessao.user.id)
    .maybeSingle<Perfil>();
  if (error) throw new Error(`Não deu para ler o perfil: ${error.message}`);
  return perfil?.ativo ? { banco, perfil } : null;
});

/** Use no começo de toda página e server action do painel. */
export async function exigirUsuario() {
  return (await lerSessao()) ?? redirect("/login");
}

export async function exigirAdmin() {
  const sessao = await exigirUsuario();
  if (sessao.perfil.papel !== "admin") redirect("/");
  return sessao;
}
