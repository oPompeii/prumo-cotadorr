import type { z } from "zod";

/** Resposta de toda server action. */
export type Resposta<T = undefined> =
  | { ok: true; mensagem?: string; dados: T }
  | { ok: false; mensagem: string; campos?: Record<string, string> };

export function certo<T = undefined>(mensagem?: string, dados?: T): Resposta<T> {
  return { ok: true, mensagem, dados: dados as T };
}

export function errado(mensagem: string, campos?: Record<string, string>): Resposta<never> {
  return { ok: false, mensagem, campos };
}

/** Transforma os erros do zod em uma mensagem por campo. */
export function entradaInvalida(erro: z.ZodError): Resposta<never> {
  const campos: Record<string, string> = {};
  for (const item of erro.issues) campos[item.path.join(".")] ??= item.message;
  return errado(erro.issues[0]?.message ?? "Confira os campos.", campos);
}

/** Traduz erros do Postgres para quem está usando a tela. */
export function erroDoBanco(erro: { code?: string; message: string }): Resposta<never> {
  if (erro.message.includes("faixas_sem_sobreposicao"))
    return errado("Há faixas sobrepostas: um mesmo valor FIPE cairia em duas faixas.");
  switch (erro.code) {
    case "23503":
      return errado("Não dá para excluir: este item está em uso em outro cadastro.");
    case "23505":
      return errado("Já existe um item com esses dados.");
    case "42501":
      return errado("Você não tem permissão para fazer isso.");
    case "23514":
      // Mensagens dos nossos gatilhos já vêm em português.
      return errado(
        erro.message.startsWith("O estado") ? erro.message : "Algum valor está fora do permitido.",
      );
    default:
      console.error("Erro do banco:", erro.code, erro.message);
      return errado("Não deu para salvar agora. Tente de novo.");
  }
}
