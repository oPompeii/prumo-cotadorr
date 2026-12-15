"use client";

import { type ComponentProps, useState } from "react";
import { CampoReais, CampoSelecao, CampoTexto, Marcador } from "@/componentes/ui/campo";
import { ESTADOS, TIPOS } from "@/lib/dominio";
import { lerReais } from "@/lib/formato";
import {
  duplicarTabela,
  salvarAdicional,
  salvarBase,
  salvarPlano,
  salvarRegional,
  salvarServico,
  salvarTabela,
} from "./acoes";
import { EditorEmDialogo } from "./comuns";

export interface Opcao {
  id: string;
  nome: string;
}

const texto = (formulario: FormData, campo: string) => String(formulario.get(campo) ?? "");

/** Campo em reais que vive dentro do formulário: cancelar descarta o que foi digitado. */
function CampoReaisDoFormulario({
  inicial,
  ...campo
}: { inicial: number | null } & Omit<ComponentProps<typeof CampoReais>, "valor" | "aoMudar">) {
  const [valor, definirValor] = useState(inicial);
  return <CampoReais {...campo} valor={valor} aoMudar={definirValor} />;
}

/** Grupo de caixas com o mesmo nome; o formulário envia a lista dos marcados. */
function Marcadores({
  legenda,
  campo,
  opcoes,
  marcados,
}: {
  legenda: string;
  campo: string;
  opcoes: Opcao[];
  marcados: string[];
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{legenda}</legend>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {opcoes.map((o) => (
          <Marcador
            key={o.id}
            name={campo}
            value={o.id}
            defaultChecked={marcados.includes(o.id)}
            rotulo={o.nome}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function EditorRegional({ item }: { item?: Opcao & { ufs: string[] } }) {
  return (
    <EditorEmDialogo
      botao={item ? "Editar" : "Nova regional"}
      titulo={item ? `Editar ${item.nome}` : "Nova regional"}
      novo={!item}
      salvar={(f) =>
        salvarRegional({ id: item?.id ?? null, nome: texto(f, "nome"), ufs: f.getAll("ufs") })
      }
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            defaultValue={item?.nome}
            erro={campos.nome}
          />
          <Marcadores
            legenda="Estados. Cada um pertence a uma regional só."
            campo="ufs"
            opcoes={Object.entries(ESTADOS).map(([id, nome]) => ({ id, nome: `${nome} (${id})` }))}
            marcados={item?.ufs ?? []}
          />
        </>
      )}
    </EditorEmDialogo>
  );
}

export function EditorBase({
  item,
  regionais,
}: {
  item?: Opcao & { publico: string; regionais: string[] };
  regionais: Opcao[];
}) {
  return (
    <EditorEmDialogo
      botao={item ? "Editar" : "Nova base"}
      titulo={item ? `Editar ${item.nome}` : "Nova base"}
      novo={!item}
      salvar={(f) =>
        salvarBase({
          id: item?.id ?? null,
          nome: texto(f, "nome"),
          publico: texto(f, "publico"),
          regionais: f.getAll("regionais"),
        })
      }
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            defaultValue={item?.nome}
            erro={campos.nome}
          />
          <CampoSelecao rotulo="Público" name="publico" defaultValue={item?.publico ?? "interno"}>
            <option value="interno">Interno</option>
            <option value="externo">Externo</option>
          </CampoSelecao>
          <Marcadores
            legenda="Regionais que atende"
            campo="regionais"
            opcoes={regionais}
            marcados={item?.regionais ?? []}
          />
        </>
      )}
    </EditorEmDialogo>
  );
}

export function EditorServico({
  item,
}: {
  item?: Opcao & { tipo: string; descricao: string | null };
}) {
  return (
    <EditorEmDialogo
      botao={item ? "Editar" : "Novo serviço"}
      titulo={item ? "Editar serviço" : "Novo serviço"}
      novo={!item}
      salvar={(f) =>
        salvarServico({
          id: item?.id ?? null,
          nome: texto(f, "nome"),
          tipo: texto(f, "tipo"),
          descricao: texto(f, "descricao"),
        })
      }
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            dica="É o texto que o cliente lê na proposta."
            defaultValue={item?.nome}
            erro={campos.nome}
          />
          <CampoSelecao rotulo="Tipo" name="tipo" defaultValue={item?.tipo ?? "beneficio"}>
            <option value="beneficio">Benefício</option>
            <option value="assistencia">Assistência</option>
          </CampoSelecao>
          <CampoTexto
            rotulo="Descrição interna (opcional)"
            name="descricao"
            maxLength={500}
            defaultValue={item?.descricao ?? ""}
          />
        </>
      )}
    </EditorEmDialogo>
  );
}

export function EditorAdicional({
  item,
  outros,
}: {
  item?: Opcao & { preco_centavos: number; conflitos: string[] };
  outros: Opcao[];
}) {
  return (
    <EditorEmDialogo
      botao={item ? "Editar" : "Novo adicional"}
      titulo={item ? "Editar adicional" : "Novo adicional"}
      novo={!item}
      salvar={(f) =>
        salvarAdicional({
          id: item?.id ?? null,
          nome: texto(f, "nome"),
          preco_centavos: lerReais(texto(f, "preco")),
          conflitos: f.getAll("conflitos"),
          replicar: f.has("replicar"),
        })
      }
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            defaultValue={item?.nome}
            erro={campos.nome}
          />
          <CampoReaisDoFormulario
            rotulo="Preço padrão por mês (R$)"
            name="preco"
            required
            inicial={item?.preco_centavos ?? null}
            erro={campos.preco_centavos}
            dica="Cada plano pode ter o seu preço, por regional, em Planos."
          />
          {item && (
            <Marcador
              name="replicar"
              rotulo="Aplicar este preço em todos os planos que já oferecem este adicional"
            />
          )}
          {outros.length > 0 && (
            <Marcadores
              legenda="Não pode ir junto com"
              campo="conflitos"
              opcoes={outros}
              marcados={item?.conflitos ?? []}
            />
          )}
        </>
      )}
    </EditorEmDialogo>
  );
}

export function EditorPlano({
  item,
  regionais,
}: {
  item?: Opcao & { descricao: string; tipo_veiculo: string; ordem: number; regionais: string[] };
  regionais: Opcao[];
}) {
  return (
    <EditorEmDialogo
      botao={item ? "Editar dados" : "Novo plano"}
      titulo={item ? `Editar ${item.nome}` : "Novo plano"}
      novo={!item}
      salvar={(f) =>
        salvarPlano({
          id: item?.id ?? null,
          nome: texto(f, "nome"),
          descricao: texto(f, "descricao"),
          tipo_veiculo: texto(f, "tipo_veiculo"),
          ordem: Number(texto(f, "ordem")),
          regionais: f.getAll("regionais"),
        })
      }
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            defaultValue={item?.nome}
            erro={campos.nome}
          />
          <CampoTexto
            rotulo="Frase de apresentação"
            name="descricao"
            maxLength={300}
            defaultValue={item?.descricao}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoSelecao
              rotulo="Tipo de veículo"
              name="tipo_veiculo"
              defaultValue={item?.tipo_veiculo ?? "carro"}
            >
              {TIPOS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </CampoSelecao>
            <CampoTexto
              rotulo="Ordem de exibição"
              name="ordem"
              type="number"
              min={0}
              required
              defaultValue={item?.ordem ?? 0}
              erro={campos.ordem}
            />
          </div>
          <Marcadores
            legenda="Regionais atendidas"
            campo="regionais"
            opcoes={regionais}
            marcados={item?.regionais ?? []}
          />
        </>
      )}
    </EditorEmDialogo>
  );
}

export interface DadosTabela extends Opcao {
  regional: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
}

export function EditorTabela({ item }: { item: DadosTabela }) {
  return (
    <EditorEmDialogo
      botao="Editar vigência"
      titulo={`Editar ${item.nome}`}
      salvar={(f) =>
        salvarTabela({
          id: item.id,
          nome: texto(f, "nome"),
          vigente_de: texto(f, "vigente_de"),
          vigente_ate: texto(f, "vigente_ate") || null,
          adesao_padrao_centavos: lerReais(texto(f, "adesao")),
        })
      }
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            defaultValue={item.nome}
            erro={campos.nome}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              rotulo="Vale de"
              name="vigente_de"
              type="date"
              required
              defaultValue={item.vigente_de}
              erro={campos.vigente_de}
            />
            <CampoTexto
              rotulo="Vale até"
              name="vigente_ate"
              type="date"
              dica="Em branco, vale sem data para acabar."
              defaultValue={item.vigente_ate ?? ""}
              erro={campos.vigente_ate}
            />
          </div>
          <CampoReaisDoFormulario
            rotulo="Adesão padrão (R$)"
            name="adesao"
            required
            inicial={item.adesao_padrao_centavos}
            erro={campos.adesao_padrao_centavos}
            dica="Vale nas faixas que não têm adesão própria."
          />
        </>
      )}
    </EditorEmDialogo>
  );
}

export function NovaTabela({ tabelas, regionais }: { tabelas: DadosTabela[]; regionais: Opcao[] }) {
  return (
    <EditorEmDialogo
      botao="Nova tabela"
      titulo="Nova tabela de preços"
      novo
      salvar={(f) =>
        duplicarTabela({
          origem: texto(f, "origem"),
          regional: texto(f, "regional"),
          nome: texto(f, "nome"),
          vigente_de: texto(f, "vigente_de"),
          encerrar_origem: f.has("encerrar_origem"),
        })
      }
    >
      {(campos) => (
        <>
          <CampoSelecao
            rotulo="Copiar as faixas de"
            name="origem"
            dica="A nova nasce com os mesmos valores e a mesma lista de veículos. Depois, ajuste as faixas."
          >
            {tabelas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </CampoSelecao>
          <CampoSelecao rotulo="Para a regional" name="regional">
            {regionais.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </CampoSelecao>
          <CampoTexto rotulo="Nome" name="nome" required erro={campos.nome} />
          <CampoTexto
            rotulo="Vale de"
            name="vigente_de"
            type="date"
            required
            erro={campos.vigente_de}
          />
          <Marcador
            name="encerrar_origem"
            defaultChecked
            rotulo="Se for a mesma regional, encerrar a tabela copiada na véspera"
          />
        </>
      )}
    </EditorEmDialogo>
  );
}
