import Link from "next/link";
import { Logo } from "@/componentes/marca/marca";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 py-12">
      <Logo className="w-40 rounded-md" />
      <h1 className="titulo mt-8 text-3xl text-noite">Não encontramos esta página</h1>
      <p className="mt-3">
        Se você abriu o link de uma proposta, confira se ele veio inteiro ou peça outro ao vendedor.
      </p>
      <Link href="/" className="mt-6 font-semibold text-cobalto underline">
        Ir para o início
      </Link>
    </main>
  );
}
