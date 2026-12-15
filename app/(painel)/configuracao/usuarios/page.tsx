import { Etiqueta, Tabela } from "@/componentes/ui/blocos";
import { celular } from "@/lib/formato";
import { exigirAdmin, type Perfil } from "@/lib/sessao";
import type { Opcao } from "../editores";
import { exigirDados } from "../ler";
import { EditorUsuario, TrocarSenha } from "./editores";

export default async function PaginaUsuarios() {
  const { banco, perfil } = await exigirAdmin();
  const [respostaPerfis, respostaBases] = await Promise.all([
    banco
      .from("perfis")
      .select("user_id, nome, email, whatsapp, papel, base, ativo")
      .order("ativo", { ascending: false })
      .order("nome")
      .returns<Perfil[]>(),
    banco.from("bases").select("id, nome").order("nome").returns<Opcao[]>(),
  ]);
  const bases = exigirDados(respostaBases);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          O nome e o WhatsApp aparecem na proposta do cliente. Quem é desativado perde o acesso na
          hora.
        </p>
        <EditorUsuario bases={bases} />
      </div>
      <Tabela colunas={["Nome", "WhatsApp", "Papel", "Base", "Situação", "Ações"]}>
        {exigirDados(respostaPerfis).map((p) => (
          <tr key={p.user_id}>
            <td>
              <span className="font-semibold">{p.nome}</span>
              <span className="block text-sm text-tinta-suave">{p.email}</span>
            </td>
            <td className="whitespace-nowrap">{celular(p.whatsapp)}</td>
            <td>{p.papel === "admin" ? "Administrador" : "Vendedor"}</td>
            <td>{bases.find((b) => b.id === p.base)?.nome ?? "Sem base"}</td>
            <td>
              {p.ativo ? (
                <Etiqueta tom="verde">Ativo</Etiqueta>
              ) : (
                <Etiqueta tom="vermelho">Desativado</Etiqueta>
              )}
            </td>
            <td>
              <span className="flex justify-end gap-2">
                <EditorUsuario item={p} bases={bases} euMesmo={p.user_id === perfil.user_id} />
                <TrocarSenha usuario={p.user_id} nome={p.nome} />
              </span>
            </td>
          </tr>
        ))}
      </Tabela>
    </>
  );
}
