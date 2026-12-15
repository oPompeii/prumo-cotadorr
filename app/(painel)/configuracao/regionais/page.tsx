import { Etiqueta, Tabela } from "@/componentes/ui/blocos";
import { ESTADOS } from "@/lib/dominio";
import { exigirAdmin } from "@/lib/sessao";
import { BotaoExcluir } from "../comuns";
import { EditorRegional } from "../editores";
import { exigirDados } from "../ler";

export default async function PaginaRegionais() {
  const { banco } = await exigirAdmin();
  const regionais = exigirDados(
    await banco
      .from("regionais")
      .select("id, nome, ufs")
      .order("nome")
      .returns<{ id: string; nome: string; ufs: string[] }[]>(),
  );
  const cobertos = new Set(regionais.flatMap((r) => r.ufs));
  const semRegional = Object.keys(ESTADOS).filter((uf) => !cobertos.has(uf));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          O estado onde o veículo circula define a regional, e ela define a tabela de preços.
          {semRegional.length > 0 && ` Sem regional: ${semRegional.join(", ")}.`}
        </p>
        <EditorRegional />
      </div>
      <Tabela colunas={["Regional", "Estados", "Ações"]}>
        {regionais.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{r.nome}</td>
            <td>
              <span className="flex flex-wrap gap-1">
                {r.ufs.map((uf) => (
                  <Etiqueta key={uf}>{uf}</Etiqueta>
                ))}
              </span>
            </td>
            <td>
              <span className="flex justify-end gap-2">
                <EditorRegional item={r} />
                <BotaoExcluir recurso="regionais" id={r.id} nome={r.nome} />
              </span>
            </td>
          </tr>
        ))}
      </Tabela>
    </>
  );
}
