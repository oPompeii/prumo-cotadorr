import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { Retrato } from "@/lib/retrato";
import { criarBanco } from "@/lib/supabase/servidor";
import { DocumentoProposta } from "./documento";

export const metadata: Metadata = {
  title: "Sua proposta",
  robots: { index: false, follow: false },
};

async function lerProposta(token: string): Promise<Retrato | null> {
  if (!z.uuid().safeParse(token).success) return null;
  const banco = await criarBanco();
  const { data, error } = await banco.rpc("proposta_publica", { token });
  if (error) throw new Error(error.message);
  return data as Retrato | null;
}

export default async function PaginaProposta({ params }: PageProps<"/p/[token]">) {
  const retrato = await lerProposta((await params).token);
  if (!retrato) notFound();
  return <DocumentoProposta retrato={retrato} />;
}
