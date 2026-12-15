import { exigirAdmin } from "@/lib/sessao";
import { exigirDados } from "../ler";
import { Conferencia } from "./conferencia";

export default async function PaginaConferencia() {
  const { banco } = await exigirAdmin();
  const primeiro = exigirDados(
    await banco
      .from("casos_conferencia")
      .select("entrada")
      .order("id")
      .limit(1)
      .maybeSingle<{ entrada: unknown }>(),
  );
  return <Conferencia exemplo={primeiro ? JSON.stringify(primeiro.entrada, null, 2) : ""} />;
}
