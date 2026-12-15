/**
 * Cria (ou redefine) os dois usuários de teste: administrador e vendedor.
 * Uso: npm run banco:usuarios
 *
 * As senhas vêm de SENHA_ADMIN_TESTE e SENHA_VENDEDOR_TESTE. Sem elas, o script sorteia
 * e mostra uma única vez no terminal. Nada é gravado em arquivo.
 */
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.");
  process.exit(1);
}
const banco = createClient(url, chave, { auth: { persistSession: false } });

const usuarios = [
  {
    nome: "Ana Administradora",
    email: "admin@prumo.example.com",
    papel: "admin",
    senha: process.env.SENHA_ADMIN_TESTE,
  },
  {
    nome: "Vitor Vendedor",
    email: "vendedor@prumo.example.com",
    papel: "vendedor",
    senha: process.env.SENHA_VENDEDOR_TESTE,
  },
];

async function criar() {
  const { data: base } = await banco
    .from("bases")
    .select("id")
    .eq("publico", "interno")
    .order("id")
    .limit(1)
    .single();
  if (!base) throw new Error("Rode a carga antes: ainda não há bases.");

  const { data: lista, error } = await banco.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;

  for (const usuario of usuarios) {
    const password = usuario.senha ?? randomBytes(9).toString("base64url");
    const existente = lista.users.find((u) => u.email === usuario.email);
    const resposta = existente
      ? await banco.auth.admin.updateUserById(existente.id, { password, ban_duration: "none" })
      : await banco.auth.admin.createUser({ email: usuario.email, password, email_confirm: true });
    if (resposta.error) throw resposta.error;

    const { error: falha } = await banco.from("perfis").upsert({
      user_id: resposta.data.user.id,
      nome: usuario.nome,
      email: usuario.email,
      // Número fictício: troque em Configuração > Usuários antes de usar de verdade.
      whatsapp: "11900000000",
      papel: usuario.papel,
      base: base.id,
      ativo: true,
    });
    if (falha) throw falha;
    console.log(`${usuario.papel}: ${usuario.email} / ${password}`);
  }
}

criar().catch((falha) => {
  console.error("Não deu para criar os usuários:", falha.message);
  process.exit(1);
});
