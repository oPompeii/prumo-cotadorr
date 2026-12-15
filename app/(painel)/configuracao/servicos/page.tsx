import { Tabela } from "@/componentes/ui/blocos";
import { exigirAdmin } from "@/lib/sessao";
import { BotaoExcluir } from "../comuns";
import { EditorServico, type Opcao } from "../editores";
import { exigirDados } from "../ler";

export default async function PaginaServicos() {
  const { banco } = await exigirAdmin();
  const servicos = exigirDados(
    await banco
      .from("servicos")
      .select("id, nome, tipo, descricao")
      .order("nome")
      .returns<(Opcao & { tipo: string; descricao: string | null })[]>(),
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          Serviços que podem entrar nos planos. Quais entram em cada um, você define em Planos.
        </p>
        <EditorServico />
      </div>
      <Tabela colunas={["Serviço", "Tipo", "Ações"]}>
        {servicos.map((s) => (
          <tr key={s.id}>
            <td>
              <span className="font-semibold">{s.nome}</span>
              {s.descricao && (
                <span className="block text-sm text-tinta-suave">{s.descricao}</span>
              )}
            </td>
            <td>{s.tipo === "assistencia" ? "Assistência" : "Benefício"}</td>
            <td>
              <span className="flex justify-end gap-2">
                <EditorServico item={s} />
                <BotaoExcluir recurso="servicos" id={s.id} nome={s.nome} />
              </span>
            </td>
          </tr>
        ))}
      </Tabela>
    </>
  );
}
