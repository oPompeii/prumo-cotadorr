import { Tabela } from "@/componentes/ui/blocos";
import { emReais } from "@/lib/formato";
import { exigirAdmin } from "@/lib/sessao";
import { BotaoExcluir } from "../comuns";
import { EditorAdicional, type Opcao } from "../editores";
import { exigirDados } from "../ler";

export default async function PaginaAdicionais() {
  const { banco } = await exigirAdmin();
  const [respostaAdicionais, respostaConflitos] = await Promise.all([
    banco
      .from("adicionais")
      .select("id, nome, preco_centavos")
      .order("nome")
      .returns<(Opcao & { preco_centavos: number })[]>(),
    banco.from("adicionais_conflitos").select("a, b").returns<{ a: string; b: string }[]>(),
  ]);
  const adicionais = exigirDados(respostaAdicionais);
  const pares = exigirDados(respostaConflitos);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          Extras que somam na mensalidade. O preço daqui é o padrão; cada plano pode ter o seu.
        </p>
        <EditorAdicional outros={adicionais} />
      </div>
      <Tabela colunas={["Adicional", "Preço padrão", "Não vai junto com", "Ações"]}>
        {adicionais.map((a) => {
          const conflitos = pares.flatMap((p) => (p.a === a.id ? [p.b] : p.b === a.id ? [p.a] : []));
          const outros = adicionais.filter((o) => o.id !== a.id);
          return (
            <tr key={a.id}>
              <td className="font-semibold">{a.nome}</td>
              <td className="whitespace-nowrap">{emReais(a.preco_centavos)}</td>
              <td>
                {outros
                  .filter((o) => conflitos.includes(o.id))
                  .map((o) => o.nome)
                  .join(", ") || "Sem restrição"}
              </td>
              <td>
                <span className="flex justify-end gap-2">
                  <EditorAdicional item={{ ...a, conflitos }} outros={outros} />
                  <BotaoExcluir recurso="adicionais" id={a.id} nome={a.nome} />
                </span>
              </td>
            </tr>
          );
        })}
      </Tabela>
    </>
  );
}
