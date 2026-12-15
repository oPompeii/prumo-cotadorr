import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

const ROTAS_PUBLICAS = ["/login", "/p/"];

function politicaDeConteudo(nonce: string): string {
  const desenvolvimento = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desenvolvimento ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    // O navegador só fala com o nosso servidor. Supabase e FIPE são chamados de lá.
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * Renova a sessão, manda para o login quem não entrou e aplica a CSP.
 * É a primeira barreira: páginas, server actions e a RLS conferem de novo.
 */
export async function proxy(pedido: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const politica = politicaDeConteudo(nonce);

  const montarResposta = () => {
    const cabecalhos = new Headers(pedido.headers);
    cabecalhos.set("Content-Security-Policy", politica);
    cabecalhos.set("x-nonce", nonce);
    return NextResponse.next({ request: { headers: cabecalhos } });
  };
  let resposta = montarResposta();

  const caminho = pedido.nextUrl.pathname;
  const publica = ROTAS_PUBLICAS.some((rota) => caminho.startsWith(rota));

  if (!caminho.startsWith("/p/")) {
    const banco = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => pedido.cookies.getAll(),
          setAll: (novos) => {
            for (const { name, value } of novos) pedido.cookies.set(name, value);
            resposta = montarResposta();
            for (const { name, value, options } of novos)
              resposta.cookies.set(name, value, options);
          },
        },
      },
    );
    const { data } = await banco.auth.getClaims();
    if (!data && !publica) {
      const login = new URL("/login", pedido.url);
      if (caminho !== "/") login.searchParams.set("voltar", caminho);
      return NextResponse.redirect(login);
    }
  }

  resposta.headers.set("Content-Security-Policy", politica);
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|marca/).*)"],
};
