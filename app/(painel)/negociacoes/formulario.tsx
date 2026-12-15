"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useAcao } from "@/componentes/ui/avisos";
import { Aviso, Painel } from "@/componentes/ui/blocos";
import { Botao, BotaoLink } from "@/componentes/ui/botao";
import { Campo, CampoReais, CampoSelecao, CampoTexto } from "@/componentes/ui/campo";
import type { TipoVeiculo } from "@/lib/cotacao/tipos";
import { ESTADOS, TIPOS } from "@/lib/dominio";
import type { ItemFipe } from "@/lib/fipe";
import { celular, emReais } from "@/lib/formato";
import type { Negociacao } from "@/lib/negociacoes";
import { buscarValor, listarAnos, listarMarcas, listarModelos, salvarNegociacao } from "./acoes";

/** Campo de texto com sugestões: escolhe da lista ou digita livremente. */
function CampoSugestoes({
  rotulo,
  valor,
  aoMudar,
  itens,
  dica,
  erro,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (texto: string) => void;
  itens: ItemFipe[];
  dica?: string;
  erro?: string;
}) {
  const lista = useId();
  return (
    <Campo rotulo={rotulo} dica={dica} erro={erro}>
      {(props) => (
        <>
          <input
            {...props}
            className="campo"
            list={lista}
            autoComplete="off"
            required
            value={valor}
            onChange={(evento) => aoMudar(evento.target.value)}
          />
          <datalist id={lista}>
            {itens.map((item) => (
              <option key={item.codigo + item.nome} value={item.nome} />
            ))}
          </datalist>
        </>
      )}
    </Campo>
  );
}

const achar = (itens: ItemFipe[], nome: string) =>
  itens.find((item) => item.nome.toLowerCase() === nome.trim().toLowerCase());

export function FormularioNegociacao({ inicial }: { inicial?: Negociacao }) {
  const { pendente, campos, executar } = useAcao();
  const [buscando, buscar] = useTransition();
  const [aviso, definirAviso] = useState<string>();

  const [tipo, definirTipo] = useState<TipoVeiculo>(inicial?.tipo ?? "carro");
  const [marca, definirMarca] = useState(inicial?.marca ?? "");
  const [modelo, definirModelo] = useState(inicial?.modelo ?? "");
  const [ano, definirAno] = useState(inicial?.ano_modelo ? String(inicial.ano_modelo) : "");
  const [valor, definirValor] = useState<number | null>(inicial?.valor_fipe_centavos ?? null);

  const [marcas, definirMarcas] = useState<ItemFipe[]>([]);
  const [modelos, definirModelos] = useState<ItemFipe[]>([]);
  const [anos, definirAnos] = useState<ItemFipe[]>([]);
  // Cada consulta leva um número; a resposta de uma consulta antiga é descartada.
  const consulta = useRef(0);

  function consultar<T>(pedir: () => Promise<T>, receber: (resposta: T) => void) {
    const minha = ++consulta.current;
    buscar(async () => {
      try {
        const resposta = await pedir();
        if (minha === consulta.current) receber(resposta);
      } catch {
        definirAviso("Não deu para consultar a FIPE. Digite os dados à mão.");
      }
    });
  }

  function carregarMarcas(novoTipo: TipoVeiculo) {
    consultar(
      () => listarMarcas(novoTipo),
      (resposta) => {
        definirMarcas(resposta.itens);
        definirAviso(resposta.aviso);
      },
    );
  }

  const jaCarregou = useRef(false);
  useEffect(() => {
    if (jaCarregou.current) return;
    jaCarregou.current = true;
    carregarMarcas(tipo);
  });

  function mudarTipo(novo: TipoVeiculo) {
    definirTipo(novo);
    definirMarca("");
    definirMarcas([]);
    limparModelo();
    carregarMarcas(novo);
  }

  function limparModelo() {
    definirModelo("");
    definirModelos([]);
    limparAno();
  }

  function limparAno() {
    definirAnos([]);
    definirAno("");
    definirValor(null);
  }

  function mudarMarca(nome: string) {
    definirMarca(nome);
    const item = achar(marcas, nome);
    if (!item) return definirModelos([]);
    limparModelo();
    consultar(
      () => listarModelos(tipo, item),
      (resposta) => {
        definirModelos(resposta.itens);
        definirAviso(resposta.aviso);
      },
    );
  }

  function mudarModelo(nome: string) {
    definirModelo(nome);
    const itemMarca = achar(marcas, marca);
    const item = achar(modelos, nome);
    if (!item?.codigo || !itemMarca?.codigo) return definirAnos([]);
    limparAno();
    consultar(
      () => listarAnos(tipo, itemMarca.codigo, item.codigo),
      (resposta) => {
        definirAnos(resposta.itens);
        definirAviso(resposta.aviso);
      },
    );
  }

  function escolherAno(codigoAno: string) {
    const codigoMarca = achar(marcas, marca)?.codigo;
    const codigoModelo = achar(modelos, modelo)?.codigo;
    if (!codigoAno || !codigoMarca || !codigoModelo) return;
    consultar(
      () => buscarValor(tipo, codigoMarca, codigoModelo, codigoAno),
      (resposta) => {
        if (!resposta.ok) return definirAviso(resposta.mensagem);
        definirAviso(undefined);
        definirAno(String(resposta.dados.ano_modelo));
        definirValor(resposta.dados.valor_fipe_centavos);
      },
    );
  }

  return (
    <form
      className="flex max-w-4xl flex-col gap-5"
      onSubmit={(evento) => {
        evento.preventDefault();
        const cliente = Object.fromEntries(new FormData(evento.currentTarget));
        executar(() =>
          salvarNegociacao(inicial?.id ?? null, {
            ...cliente,
            tipo,
            marca,
            modelo,
            ano_modelo: ano ? Number(ano) : null,
            valor_fipe_centavos: valor,
          }),
        );
      }}
    >
      <Painel titulo="Cliente">
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            rotulo="Nome"
            name="cliente_nome"
            autoComplete="off"
            required
            defaultValue={inicial?.cliente_nome}
            erro={campos.cliente_nome}
          />
          <CampoTexto
            rotulo="Celular com DDD"
            name="cliente_celular"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            required
            placeholder="(11) 91234-5678"
            defaultValue={inicial && celular(inicial.cliente_celular)}
            erro={campos.cliente_celular}
          />
          <CampoTexto
            rotulo="E-mail (opcional)"
            name="cliente_email"
            type="email"
            autoComplete="off"
            defaultValue={inicial?.cliente_email ?? ""}
            erro={campos.cliente_email}
          />
          <CampoSelecao
            rotulo="Estado onde o veículo circula"
            dica="Define a regional e a tabela de preços."
            name="uf"
            defaultValue={inicial?.uf ?? ""}
            erro={campos.uf}
          >
            <option value="">Escolha o estado</option>
            {Object.entries(ESTADOS).map(([sigla, nome]) => (
              <option key={sigla} value={sigla}>
                {nome}
              </option>
            ))}
          </CampoSelecao>
        </div>
      </Painel>

      <Painel
        titulo="Veículo"
        acoes={
          <span aria-live="polite" className="text-sm text-tinta-suave">
            {buscando ? "Consultando a FIPE…" : ""}
          </span>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-sm font-semibold">Tipo</legend>
            <div className="flex gap-2">
              {TIPOS.map((opcao) => (
                <label
                  key={opcao.id}
                  className="flex min-h-12 grow cursor-pointer items-center justify-center rounded-md border border-borda-campo font-bold has-checked:border-cobalto has-checked:bg-cobalto has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-latao"
                >
                  <input
                    type="radio"
                    name="tipo"
                    value={opcao.id}
                    checked={tipo === opcao.id}
                    onChange={() => mudarTipo(opcao.id)}
                    className="sr-only"
                  />
                  {opcao.nome}
                </label>
              ))}
            </div>
          </fieldset>

          {aviso && (
            <div className="sm:col-span-2">
              <Aviso tom="latao">{aviso}</Aviso>
            </div>
          )}

          <CampoSugestoes
            rotulo="Marca"
            valor={marca}
            aoMudar={mudarMarca}
            itens={marcas}
            dica="Escolha da lista ou digite."
            erro={campos.marca}
          />
          <CampoSugestoes
            rotulo="Modelo"
            valor={modelo}
            aoMudar={mudarModelo}
            itens={modelos}
            dica="Escreva como na tabela FIPE."
            erro={campos.modelo}
          />

          {anos.length > 0 && (
            <CampoSelecao
              rotulo="Ano e combustível na FIPE"
              className="sm:col-span-2"
              defaultValue=""
              key={modelo}
              onChange={(evento) => escolherAno(evento.target.value)}
              dica="Preenche o ano e o valor abaixo. Você pode ajustar à mão."
            >
              <option value="">Escolha para buscar o valor</option>
              {anos.map((item) => (
                <option key={item.codigo} value={item.codigo}>
                  {item.nome}
                </option>
              ))}
            </CampoSelecao>
          )}

          {valor !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-cobalto-claro px-5 py-3 sm:col-span-2">
              <p className="font-bold text-cobalto-forte">Valor FIPE{ano && ` do modelo ${ano}`}</p>
              <p className="titulo text-3xl text-cobalto" aria-live="polite">
                {emReais(valor)}
              </p>
            </div>
          )}
          <CampoTexto
            rotulo="Ano do modelo"
            inputMode="numeric"
            maxLength={4}
            required
            value={ano}
            onChange={(evento) => definirAno(evento.target.value.replace(/\D/g, ""))}
            erro={campos.ano_modelo}
          />
          <CampoReais
            rotulo="Valor FIPE (R$)"
            required
            valor={valor}
            aoMudar={definirValor}
            erro={campos.valor_fipe_centavos}
          />
          <CampoTexto
            rotulo="Placa (opcional)"
            name="placa"
            autoComplete="off"
            maxLength={8}
            className="[&_input]:uppercase"
            defaultValue={inicial?.placa ?? ""}
            erro={campos.placa}
          />
        </div>
      </Painel>

      <div className="flex flex-wrap gap-3 sm:flex-row-reverse">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : inicial ? "Salvar e cotar de novo" : "Salvar e cotar"}
        </Botao>
        <BotaoLink variante="secundario" href={inicial ? `/negociacoes/${inicial.id}` : "/negociacoes"}>
          Cancelar
        </BotaoLink>
      </div>
    </form>
  );
}
