import { Tabela } from "@/componentes/ui/blocos";
import { exigirAdmin } from "@/lib/sessao";
import { BotaoExcluir } from "../comuns";
import { EditorBase, type Opcao } from "../editores";
import { exigirDados } from "../ler";

interface Linha extends Opcao {
  publico: string;
  bases_regionais: { regional: string }[];
}

export default async function PaginaBases() {
  const { banco } = await exigirAdmin();
  const [respostaBases, respostaRegionais] = await Promise.all([
    banco
      .from("bases")
      .select("id, nome, publico, bases_regionais(regional)")
      .order("nome")
      .returns<Linha[]>(),
    banco.from("regionais").select("id, nome").order("nome").returns<Opcao[]>(),
  ]);
  const bases = exigirDados(respostaBases);
  const regionais = exigirDados(respostaRegionais);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          Base é a equipe de vendas. Ela só cota veículos das regionais que atende.
        </p>
        <EditorBase regionais={regionais} />
      </div>
      <Tabela colunas={["Base", "Público", "Regionais que atende", "Ações"]}>
        {bases.map(({ bases_regionais, ...base }) => {
          const atendidas = bases_regionais.map((r) => r.regional);
          return (
            <tr key={base.id}>
              <td className="font-semibold">{base.nome}</td>
              <td>{base.publico === "interno" ? "Interno" : "Externo"}</td>
              <td>
                {regionais
                  .filter((r) => atendidas.includes(r.id))
                  .map((r) => r.nome)
                  .join(", ")}
              </td>
              <td>
                <span className="flex justify-end gap-2">
                  <EditorBase item={{ ...base, regionais: atendidas }} regionais={regionais} />
                  <BotaoExcluir recurso="bases" id={base.id} nome={base.nome} />
                </span>
              </td>
            </tr>
          );
        })}
      </Tabela>
    </>
  );
}
