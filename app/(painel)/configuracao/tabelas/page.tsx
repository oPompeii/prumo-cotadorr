import { Etiqueta, Tabela } from "@/componentes/ui/blocos";
import { BotaoLink } from "@/componentes/ui/botao";
import { escolherTabela } from "@/lib/cotacao/motor";
import { dataCurta, emReais, hoje } from "@/lib/formato";
import { exigirAdmin } from "@/lib/sessao";
import { BotaoExcluir } from "../comuns";
import { type DadosTabela, EditorTabela, NovaTabela, type Opcao } from "../editores";
import { exigirDados } from "../ler";

type Linha = DadosTabela & { lista_id: string; regionais: { nome: string } };

export default async function PaginaTabelas() {
  const { banco } = await exigirAdmin();
  const [respostaTabelas, respostaRegionais] = await Promise.all([
    banco
      .from("tabelas")
      .select(
        "id, nome, regional, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id, regionais(nome)",
      )
      .order("regional")
      .order("vigente_de", { ascending: false })
      .returns<Linha[]>(),
    banco.from("regionais").select("id, nome").order("nome").returns<Opcao[]>(),
  ]);
  const tabelas = exigirDados(respostaTabelas);
  const dia = hoje();

  // A mesma escolha que o motor faz (R4), para a tela nunca discordar da cotação.
  const situacao = (t: Linha) => {
    const doMesmoLugar = tabelas.filter((o) => o.regional === t.regional);
    if (escolherTabela(doMesmoLugar, dia)?.id === t.id) return <Etiqueta tom="verde">Em uso</Etiqueta>;
    if (t.vigente_de > dia) return <Etiqueta tom="cobalto">Futura</Etiqueta>;
    return <Etiqueta>Encerrada</Etiqueta>;
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-tinta-suave">
          Vale a tabela vigente no dia da cotação. Se duas servirem, vale a que começou por último.
        </p>
        <NovaTabela tabelas={tabelas} regionais={exigirDados(respostaRegionais)} />
      </div>
      <Tabela colunas={["Tabela", "Regional", "Vigência", "Adesão padrão", "Situação", "Ações"]}>
        {tabelas.map((t) => (
          <tr key={t.id}>
            <td className="font-semibold">{t.nome}</td>
            <td>{t.regionais.nome}</td>
            <td className="whitespace-nowrap">
              {dataCurta(t.vigente_de)} {t.vigente_ate ? `a ${dataCurta(t.vigente_ate)}` : "em diante"}
            </td>
            <td>{emReais(t.adesao_padrao_centavos)}</td>
            <td>{situacao(t)}</td>
            <td>
              <span className="flex flex-wrap justify-end gap-2">
                <BotaoLink pequeno href={`/configuracao/tabelas/${t.id}`}>
                  Faixas e preços
                </BotaoLink>
                <EditorTabela item={t} />
                <BotaoExcluir
                  recurso="tabelas"
                  id={t.id}
                  nome={t.nome}
                  detalhe="As faixas e os preços dela também são excluídos."
                />
              </span>
            </td>
          </tr>
        ))}
      </Tabela>
    </>
  );
}
