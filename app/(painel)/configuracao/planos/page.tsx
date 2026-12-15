import { Tabela } from "@/componentes/ui/blocos";
import { BotaoLink } from "@/componentes/ui/botao";
import { TIPOS } from "@/lib/dominio";
import { exigirAdmin } from "@/lib/sessao";
import { BotaoExcluir } from "../comuns";
import { EditorPlano, type Opcao } from "../editores";
import { exigirDados } from "../ler";

interface Linha extends Opcao {
  descricao: string;
  tipo_veiculo: string;
  ordem: number;
  planos_regionais: { regional: string }[];
}

export default async function PaginaPlanos() {
  const { banco } = await exigirAdmin();
  const [respostaPlanos, respostaRegionais] = await Promise.all([
    banco
      .from("planos")
      .select("id, nome, descricao, tipo_veiculo, ordem, planos_regionais(regional)")
      .order("ordem")
      .returns<Linha[]>(),
    banco.from("regionais").select("id, nome").order("nome").returns<Opcao[]>(),
  ]);
  const planos = exigirDados(respostaPlanos);
  const regionais = exigirDados(respostaRegionais);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          Um plano aparece na cotação quando atende a regional e tem mensalidade na faixa do
          veículo.
        </p>
        <EditorPlano regionais={regionais} />
      </div>
      <Tabela colunas={["Plano", "Veículo", "Regionais", "Ações"]}>
        {planos.map(({ planos_regionais, ...plano }) => {
          const atendidas = planos_regionais.map((r) => r.regional);
          return (
            <tr key={plano.id}>
              <td>
                <span className="font-semibold">{plano.nome}</span>
                <span className="block text-sm text-tinta-suave">{plano.descricao}</span>
              </td>
              <td>{TIPOS.find((t) => t.id === plano.tipo_veiculo)?.nome}</td>
              <td>
                {regionais
                  .filter((r) => atendidas.includes(r.id))
                  .map((r) => r.nome)
                  .join(", ") || "Nenhuma"}
              </td>
              <td>
                <span className="flex flex-wrap justify-end gap-2">
                  <BotaoLink pequeno href={`/configuracao/planos/${plano.id}`}>
                    Serviços e adicionais
                  </BotaoLink>
                  <EditorPlano item={{ ...plano, regionais: atendidas }} regionais={regionais} />
                  <BotaoExcluir recurso="planos" id={plano.id} nome={plano.nome} />
                </span>
              </td>
            </tr>
          );
        })}
      </Tabela>
    </>
  );
}
