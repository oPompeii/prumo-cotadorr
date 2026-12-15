import type { Metadata } from "next";
import { CabecalhoPagina } from "@/componentes/ui/blocos";
import { exigirAdmin } from "@/lib/sessao";
import { AbasConfiguracao } from "./comuns";

export const metadata: Metadata = { title: "Configuração" };

// Cada página também chama exigirAdmin: o layout não roda de novo ao trocar de aba.
export default async function LayoutConfiguracao({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return (
    <>
      <CabecalhoPagina
        titulo="Configuração"
        descricao="O que mudar aqui vale para as próximas cotações. As já geradas não mudam."
      />
      <AbasConfiguracao />
      {children}
    </>
  );
}
