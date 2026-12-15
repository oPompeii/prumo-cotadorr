import "server-only";

/** Devolve os dados ou interrompe a página, que mostra a tela de erro. */
export function exigirDados<T>(resposta: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (resposta.error) throw new Error(resposta.error.message);
  return resposta.data as T;
}
