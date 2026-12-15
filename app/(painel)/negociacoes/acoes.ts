"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { normalizar } from "@/lib/cotacao/motor";
import type { ResultadoCotacao } from "@/lib/cotacao/tipos";
import { ESTADOS, IDS_ETAPAS, nomeDaEtapa } from "@/lib/dominio";
import { anosFipe, FalhaFipe, type ItemFipe, marcasFipe, modelosFipe, valorFipe } from "@/lib/fipe";
import { hoje, numeroDaProposta, somenteDigitos } from "@/lib/formato";
import {
  cotarNegociacao,
  type Escolhas,
  formatoEscolhas,
  lerNegociacao,
} from "@/lib/negociacoes";
import { certo, entradaInvalida, errado, erroDoBanco, type Resposta } from "@/lib/resposta";
import type { RetratoParaGravar } from "@/lib/retrato";
import { exigirUsuario } from "@/lib/sessao";

const tipoVeiculo = z.enum(["carro", "moto", "caminhao"]);
const vazioViraNulo = (valor: string) => valor || null;

const formatoNegociacao = z.object({
  cliente_nome: z.string().trim().min(2, "Digite o nome do cliente.").max(120),
  cliente_celular: z
    .string()
    .transform(somenteDigitos)
    .pipe(z.string().regex(/^\d{10,11}$/, "Digite o celular com DDD.")),
  cliente_email: z
    .union([z.literal(""), z.email("Digite um e-mail válido ou deixe em branco.").max(200)])
    .transform(vazioViraNulo),
  placa: z
    .string()
    .transform((p) => p.toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^([A-Z]{3}\d[A-Z0-9]\d{2})?$/, "A placa tem 3 letras, 1 número, 1 letra ou número e 2 números."),
    )
    .transform(vazioViraNulo),
  tipo: tipoVeiculo,
  marca: z.string().trim().min(1, "Informe a marca.").max(80),
  modelo: z.string().trim().min(1, "Informe o modelo.").max(160),
  ano_modelo: z
    .number("Informe o ano do modelo.")
    .int()
    .min(1900, "Confira o ano do modelo.")
    .refine((ano) => ano <= Number(hoje().slice(0, 4)) + 1, "Confira o ano do modelo."),
  valor_fipe_centavos: z
    .number("Informe o valor FIPE.")
    .int()
    .positive("O valor FIPE deve ser maior que zero.")
    .max(10_000_000_000, "Confira o valor FIPE."),
  uf: z
    .string()
    .refine((uf) => uf === "" || uf in ESTADOS, "Escolha o estado.")
    .transform(vazioViraNulo),
});

export async function salvarNegociacao(id: string | null, dados: unknown): Promise<Resposta> {
  const { banco, perfil } = await exigirUsuario();
  const lido = formatoNegociacao.safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);

  let destino = id;
  if (id) {
    if (!(await lerNegociacao(banco, id))) return errado("Negociação não encontrada.");
    const { error } = await banco.from("negociacoes").update(lido.data).eq("id", id);
    if (error) return erroDoBanco(error);
  } else {
    if (!perfil.base)
      return errado("Seu usuário está sem base. Peça ao administrador para definir uma.");
    const { data, error } = await banco
      .from("negociacoes")
      .insert({ ...lido.data, base: perfil.base })
      .select("id")
      .single();
    if (error) return erroDoBanco(error);
    destino = data.id;
  }
  revalidatePath("/", "layout");
  redirect(`/negociacoes/${destino}`);
}

const formatoMudanca = z
  .object({
    id: z.uuid(),
    etapa: z.enum(IDS_ETAPAS),
    motivo: z.string().trim().max(300).optional(),
  })
  .transform(({ motivo, ...resto }) => ({
    ...resto,
    motivo_perda: resto.etapa === "perdida" && motivo ? motivo : null,
  }));

export async function mudarEtapa(dados: unknown): Promise<Resposta> {
  const { banco } = await exigirUsuario();
  const lido = formatoMudanca.safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const { id, ...mudanca } = lido.data;
  const { data, error } = await banco
    .from("negociacoes")
    .update(mudanca)
    .eq("id", id)
    .select("id");
  if (error) return erroDoBanco(error);
  if (!data.length) return errado("Negociação não encontrada.");
  revalidatePath("/", "layout");
  return certo(`Movida para ${nomeDaEtapa(mudanca.etapa)}.`);
}

export async function calcular(id: string, dados: unknown): Promise<Resposta<ResultadoCotacao>> {
  const { banco } = await exigirUsuario();
  const escolhas = formatoEscolhas.safeParse(dados);
  if (!escolhas.success) return entradaInvalida(escolhas.error);
  const negociacao = await lerNegociacao(banco, id);
  if (!negociacao) return errado("Negociação não encontrada.");
  return certo(undefined, await cotarNegociacao(banco, negociacao, escolhas.data));
}

export interface CotacaoGerada {
  numero: number;
  token: string;
}

/**
 * Grava o retrato (R26). Recalcula tudo aqui: o navegador só manda as escolhas, então
 * ninguém grava um preço que o motor não deu.
 */
export async function gerarCotacao(
  id: string,
  dados: unknown,
): Promise<Resposta<CotacaoGerada>> {
  const { banco } = await exigirUsuario();
  const lido = formatoEscolhas.safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const escolhas: Escolhas = lido.data;

  const negociacao = await lerNegociacao(banco, id);
  if (!negociacao) return errado("Negociação não encontrada.");
  const [resultado, { data: base }] = await Promise.all([
    cotarNegociacao(banco, negociacao, escolhas),
    banco.from("bases").select("id, nome").eq("id", negociacao.base).single(),
  ]);
  if (resultado.status === "erro") return errado(resultado.mensagem);

  const retrato: RetratoParaGravar = {
    formato: 1,
    cliente: { nome: negociacao.cliente_nome },
    veiculo: {
      placa: negociacao.placa,
      tipo: negociacao.tipo,
      marca: negociacao.marca,
      modelo: negociacao.modelo,
      ano_modelo: negociacao.ano_modelo,
      valor_fipe_centavos: negociacao.valor_fipe_centavos,
      uf: negociacao.uf,
    },
    base: base ?? { id: negociacao.base, nome: negociacao.base },
    resultado,
  };

  const { data, error } = await banco
    .from("cotacoes")
    .insert({ negociacao_id: id, snapshot: retrato })
    .select("numero, token")
    .single<CotacaoGerada>();
  if (error) return erroDoBanco(error);
  revalidatePath("/", "layout");
  return certo(`Cotação nº ${numeroDaProposta(data.numero)} gerada.`, data);
}

/** Registra que a proposta foi enviada. O banco avança a etapa do funil. */
export async function registrarEnvio(numero: unknown): Promise<Resposta> {
  const { banco } = await exigirUsuario();
  const lido = z.number().int().positive().safeParse(numero);
  if (!lido.success) return entradaInvalida(lido.error);
  const { error } = await banco
    .from("propostas_envios")
    .insert({ cotacao_numero: lido.data, canal: "whatsapp" });
  if (error) return erroDoBanco(error);
  revalidatePath("/", "layout");
  return certo("Envio registrado no funil.");
}

// Consulta de veículos: FIPE primeiro, lista importada se a API falhar ----------

export interface Opcoes {
  itens: ItemFipe[];
  /** Preenchido quando a FIPE falhou e os itens vieram da nossa lista. */
  aviso?: string;
}

const codigo = z.string().regex(/^[\w-]{1,12}$/);

function avisoDaFalha(falha: unknown): string {
  if (falha instanceof FalhaFipe) return falha.message;
  throw falha;
}

export async function listarMarcas(tipo: unknown): Promise<Opcoes> {
  const { banco } = await exigirUsuario();
  const lido = tipoVeiculo.parse(tipo);
  try {
    return { itens: await marcasFipe(lido) };
  } catch (falha) {
    const aviso = avisoDaFalha(falha);
    const { data } = await banco.rpc("marcas_conhecidas", { p_tipo: lido });
    return { aviso, itens: ((data as string[]) ?? []).map((nome) => ({ codigo: "", nome })) };
  }
}

export async function listarModelos(tipo: unknown, marca: unknown): Promise<Opcoes> {
  const { banco } = await exigirUsuario();
  const tipoLido = tipoVeiculo.parse(tipo);
  const lida = z.object({ codigo: codigo.or(z.literal("")), nome: z.string().max(80) }).parse(marca);
  let aviso: string | undefined;
  if (lida.codigo) {
    try {
      return { itens: await modelosFipe(tipoLido, lida.codigo) };
    } catch (falha) {
      aviso = avisoDaFalha(falha);
    }
  }
  const { data } = await banco.rpc("modelos_conhecidos", {
    p_tipo: tipoLido,
    p_marca_norm: normalizar(lida.nome),
  });
  return { aviso, itens: ((data as string[]) ?? []).map((nome) => ({ codigo: "", nome })) };
}

export async function listarAnos(tipo: unknown, marca: unknown, modelo: unknown): Promise<Opcoes> {
  await exigirUsuario();
  try {
    return { itens: await anosFipe(tipoVeiculo.parse(tipo), codigo.parse(marca), codigo.parse(modelo)) };
  } catch (falha) {
    return { itens: [], aviso: avisoDaFalha(falha) };
  }
}

export async function buscarValor(tipo: unknown, marca: unknown, modelo: unknown, ano: unknown) {
  await exigirUsuario();
  try {
    return certo(
      undefined,
      await valorFipe(tipoVeiculo.parse(tipo), codigo.parse(marca), codigo.parse(modelo), codigo.parse(ano)),
    );
  } catch (falha) {
    return errado(avisoDaFalha(falha));
  }
}
