"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { somenteDigitos } from "@/lib/formato";
import { certo, entradaInvalida, errado, erroDoBanco, type Resposta } from "@/lib/resposta";
import { exigirAdmin } from "@/lib/sessao";
import { criarBancoAdministrador } from "@/lib/supabase/administrador";

const perfil = z.object({
  nome: z.string().trim().min(2, "Digite o nome.").max(120),
  whatsapp: z
    .string()
    .transform(somenteDigitos)
    .pipe(z.string().regex(/^\d{10,11}$/, "Digite o WhatsApp com DDD.")),
  papel: z.enum(["admin", "vendedor"]),
  base: z.string().min(1, "Escolha a base.").max(80),
});
const senha = z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72);

const FALHA = "Não deu para falar com o serviço de login. Tente de novo.";
/** O Supabase não tem bloqueio sem prazo: cem anos cumprem o papel. */
const BLOQUEIO = "876000h";

export async function criarUsuario(dados: unknown): Promise<Resposta> {
  await exigirAdmin();
  const lido = perfil
    .extend({ email: z.email("Digite um e-mail válido.").max(200), senha })
    .safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const { senha: password, email, ...resto } = lido.data;

  const banco = criarBancoAdministrador();
  const { data, error } = await banco.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error?.code === "email_exists")
    return errado("Já existe um usuário com esse e-mail.", { email: "E-mail já usado." });
  if (error?.code === "weak_password")
    return errado("Escolha uma senha mais forte.", { senha: "Senha fraca." });
  if (error) {
    console.error("Falha ao criar usuário:", error.code, error.message);
    return errado(FALHA);
  }

  const { error: falha } = await banco
    .from("perfis")
    .insert({ user_id: data.user.id, email, ...resto });
  if (falha) {
    // Sem perfil, o login não serve para nada e prenderia o e-mail.
    await banco.auth.admin.deleteUser(data.user.id);
    return erroDoBanco(falha);
  }
  revalidatePath("/configuracao/usuarios");
  return certo("Usuário criado. Passe o e-mail e a senha para a pessoa.");
}

export async function atualizarUsuario(dados: unknown): Promise<Resposta> {
  const sessao = await exigirAdmin();
  const lido = perfil.extend({ user_id: z.uuid(), ativo: z.boolean() }).safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const { user_id, ...resto } = lido.data;

  // Evita que o sistema fique sem administrador por engano.
  if (user_id === sessao.perfil.user_id && (resto.papel !== "admin" || !resto.ativo))
    return errado("Você não pode tirar o próprio acesso de administrador.");

  const { error } = await sessao.banco.from("perfis").update(resto).eq("user_id", user_id);
  if (error) return erroDoBanco(error);
  const { error: falha } = await criarBancoAdministrador().auth.admin.updateUserById(user_id, {
    ban_duration: resto.ativo ? "none" : BLOQUEIO,
  });
  revalidatePath("/configuracao/usuarios");
  if (falha) {
    console.error("Falha ao mudar o bloqueio do login:", falha.code, falha.message);
    return errado("O perfil foi salvo, mas o login não foi atualizado. Salve de novo.");
  }
  return certo("Salvo.");
}

export async function trocarSenha(dados: unknown): Promise<Resposta> {
  await exigirAdmin();
  const lido = z.object({ user_id: z.uuid(), senha }).safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const { error } = await criarBancoAdministrador().auth.admin.updateUserById(lido.data.user_id, {
    password: lido.data.senha,
  });
  if (error?.code === "weak_password")
    return errado("Escolha uma senha mais forte.", { senha: "Senha fraca." });
  if (error) {
    console.error("Falha ao trocar a senha:", error.code, error.message);
    return errado(FALHA);
  }
  return certo("Senha trocada.");
}
