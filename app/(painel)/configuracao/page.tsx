import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/sessao";

export default async function PaginaConfiguracao() {
  await exigirAdmin();
  redirect("/configuracao/regionais");
}
