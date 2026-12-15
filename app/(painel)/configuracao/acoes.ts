"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ESTADOS } from "@/lib/dominio";
import { apelido } from "@/lib/formato";
import { certo, entradaInvalida, errado, erroDoBanco, type Resposta } from "@/lib/resposta";
import { exigirAdmin } from "@/lib/sessao";

const id = z.string().min(1).max(80);
const nome = z.string().trim().min(2, "Digite um nome.").max(200);
const centavos = z
  .number("Informe um valor em reais.")
  .int()
  .min(0, "O valor deve ser de zero para cima.")
  .max(100_000_000_000);
const data = z.iso.date("Informe uma data válida.");
const tipoVeiculo = z.enum(["carro", "moto", "caminhao"]);

const RECURSOS = ["regionais", "bases", "servicos", "adicionais", "planos", "tabelas"] as const;
type Recurso = (typeof RECURSOS)[number];

/** Id legível a partir do nome, com número no fim se já existir. */
async function novoId(banco: SupabaseClient, recurso: Recurso, texto: string): Promise<string> {
  const raiz = apelido(texto) || "item";
  const { data: usados, error } = await banco.from(recurso).select("id").like("id", `${raiz}%`);
  if (error) throw new Error(error.message);
  const existentes = new Set(usados.map((linha) => linha.id));
  let candidato = raiz;
  for (let n = 2; existentes.has(candidato); n++) candidato = `${raiz}-${n}`;
  return candidato;
}

/** Confere o papel, valida, grava e atualiza as telas. O `gravar` devolve o erro do banco. */
async function salvar<T>(
  formato: z.ZodType<T>,
  dados: unknown,
  gravar: (
    banco: SupabaseClient,
    lido: T,
  ) => Promise<{ error: { code?: string; message: string } | null }>,
): Promise<Resposta> {
  const { banco } = await exigirAdmin();
  const lido = formato.safeParse(dados);
  if (!lido.success) return entradaInvalida(lido.error);
  const { error } = await gravar(banco, lido.data);
  if (error) return erroDoBanco(error);
  revalidatePath("/", "layout");
  return certo("Salvo.");
}

export async function salvarRegional(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    id: id.nullable(),
    nome,
    ufs: z.array(z.string().refine((uf) => uf in ESTADOS)).max(27),
  });
  return salvar(formato, dados, async (banco, lido) =>
    lido.id
      ? banco.from("regionais").update({ nome: lido.nome, ufs: lido.ufs }).eq("id", lido.id)
      : banco.from("regionais").insert({ ...lido, id: await novoId(banco, "regionais", lido.nome) }),
  );
}

export async function salvarBase(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    id: id.nullable(),
    nome,
    publico: z.enum(["interno", "externo"]),
    regionais: z.array(id).min(1, "Marque ao menos uma regional.").max(100),
  });
  return salvar(formato, dados, async (banco, lido) =>
    banco.rpc("salvar_base", {
      p_id: lido.id ?? (await novoId(banco, "bases", lido.nome)),
      p_nome: lido.nome,
      p_publico: lido.publico,
      p_regionais: lido.regionais,
    }),
  );
}

export async function salvarServico(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    id: id.nullable(),
    nome,
    tipo: z.enum(["assistencia", "beneficio"]),
    descricao: z
      .string()
      .trim()
      .max(500)
      .transform((texto) => texto || null),
  });
  return salvar(formato, dados, async (banco, { id: existente, ...resto }) =>
    existente
      ? banco.from("servicos").update(resto).eq("id", existente)
      : banco
          .from("servicos")
          .insert({ ...resto, id: await novoId(banco, "servicos", resto.nome) }),
  );
}

export async function salvarAdicional(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    id: id.nullable(),
    nome,
    preco_centavos: centavos,
    conflitos: z.array(id).max(100),
    replicar: z.boolean(),
  });
  return salvar(formato, dados, async (banco, lido) =>
    banco.rpc("salvar_adicional", {
      p_id: lido.id ?? (await novoId(banco, "adicionais", lido.nome)),
      p_nome: lido.nome,
      p_preco_centavos: lido.preco_centavos,
      p_conflitos: lido.conflitos,
      p_replicar: lido.replicar,
    }),
  );
}

export async function salvarPlano(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    id: id.nullable(),
    nome,
    descricao: z.string().trim().max(300),
    tipo_veiculo: tipoVeiculo,
    ordem: z.number("Informe a ordem.").int().min(0).max(10_000),
    regionais: z.array(id).max(100),
  });
  return salvar(formato, dados, async (banco, lido) =>
    banco.rpc("salvar_plano", {
      p_id: lido.id ?? (await novoId(banco, "planos", lido.nome)),
      p_nome: lido.nome,
      p_descricao: lido.descricao,
      p_tipo_veiculo: lido.tipo_veiculo,
      p_ordem: lido.ordem,
      p_regionais: lido.regionais,
    }),
  );
}

export async function salvarComposicao(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    plano: id,
    regional: id,
    servicos: z.array(z.object({ servico: id, detalhe: z.string().trim().max(200) })).max(200),
    adicionais: z.array(z.object({ adicional: id, preco_centavos: centavos })).max(100),
  });
  return salvar(formato, dados, async (banco, lido) =>
    banco.rpc("salvar_composicao", {
      p_plano: lido.plano,
      p_regional: lido.regional,
      p_servicos: lido.servicos,
      p_adicionais: lido.adicionais,
    }),
  );
}

const vigenciaEmOrdem = (t: { vigente_de: string; vigente_ate: string | null }) =>
  !t.vigente_ate || t.vigente_ate >= t.vigente_de;

export async function salvarTabela(dados: unknown): Promise<Resposta> {
  const formato = z
    .object({
      id,
      nome,
      vigente_de: data,
      vigente_ate: data.nullable(),
      adesao_padrao_centavos: centavos,
    })
    .refine(vigenciaEmOrdem, {
      path: ["vigente_ate"],
      message: "O fim da vigência não pode ser antes do início.",
    });
  return salvar(formato, dados, async (banco, { id: tabela, ...resto }) =>
    banco.from("tabelas").update(resto).eq("id", tabela),
  );
}

export async function duplicarTabela(dados: unknown): Promise<Resposta> {
  const formato = z.object({
    origem: id,
    regional: id,
    nome,
    vigente_de: data,
    encerrar_origem: z.boolean(),
  });
  return salvar(formato, dados, async (banco, lido) =>
    banco.rpc("duplicar_tabela", {
      p_origem: lido.origem,
      p_id: await novoId(banco, "tabelas", `${lido.regional}-${lido.vigente_de}`),
      p_regional: lido.regional,
      p_nome: lido.nome,
      p_vigente_de: lido.vigente_de,
      p_encerrar_origem: lido.encerrar_origem,
    }),
  );
}

export async function salvarFaixas(dados: unknown): Promise<Resposta> {
  const faixa = z
    .object({
      fipe_de_centavos: centavos,
      fipe_ate_centavos: centavos,
      adesao_centavos: centavos.nullable(),
      part_tipo: z.enum(["fixa", "percentual"]),
      part_centavos: centavos.nullable(),
      part_bps: z.number().int().min(0).max(10_000).nullable(),
      cobra_rastreador: z.boolean(),
      mensalidades: z.record(id, centavos),
    })
    .refine((f) => f.fipe_ate_centavos >= f.fipe_de_centavos, {
      message: "Cada faixa deve terminar depois da anterior.",
    })
    .refine((f) => (f.part_tipo === "fixa" ? f.part_centavos : f.part_bps) !== null, {
      message: "Informe a participação de todas as faixas.",
    })
    // Guarda só o campo do tipo escolhido.
    .transform((f) => ({
      ...f,
      part_centavos: f.part_tipo === "fixa" ? f.part_centavos : null,
      part_bps: f.part_tipo === "percentual" ? f.part_bps : null,
    }));
  const formato = z.object({ tabela: id, categoria: id, faixas: z.array(faixa).max(300) });
  return salvar(formato, dados, async (banco, lido) =>
    banco.rpc("salvar_faixas", {
      p_tabela: lido.tabela,
      p_categoria: lido.categoria,
      p_faixas: lido.faixas,
    }),
  );
}

export async function excluirItem(recurso: unknown, item: unknown): Promise<Resposta> {
  const { banco } = await exigirAdmin();
  const lido = z.object({ recurso: z.enum(RECURSOS), item: id }).safeParse({ recurso, item });
  if (!lido.success) return entradaInvalida(lido.error);
  const { data: apagados, error } = await banco
    .from(lido.data.recurso)
    .delete()
    .eq("id", lido.data.item)
    .select("id");
  if (error) return erroDoBanco(error);
  if (!apagados.length) return errado("Este item já não existe.");
  revalidatePath("/", "layout");
  return certo("Excluído.");
}
