/**
 * Roda as migrações e a carga num Postgres em memória (PGlite) e confere o que protege o
 * negócio: RLS, imutabilidade da cotação e proposta pública. Não precisa de rede.
 */
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { beforeAll, describe, expect, it } from "vitest";
import { montarCarga } from "@/scripts/montar-carga";
import { lerDados } from "./dados";

const ADMIN = "00000000-0000-4000-8000-000000000001";
const VITOR = "00000000-0000-4000-8000-000000000002";
const VERA = "00000000-0000-4000-8000-000000000003";
const INATIVO = "00000000-0000-4000-8000-000000000004";
const SEM_PERFIL = "00000000-0000-4000-8000-000000000005";

let banco: PGlite;

/** Executa como um usuário logado (ou anônimo), do jeito que o Supabase faz. */
async function como<T = Record<string, unknown>>(
  usuario: string | null,
  sql: string,
  valores: unknown[] = [],
): Promise<T[]> {
  return banco.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(usuario ? { sub: usuario } : {}),
    ]);
    await tx.exec(`set local role ${usuario ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, valores)).rows;
  });
}

async function novaNegociacao(vendedor: string): Promise<string> {
  const [linha] = await como<{ id: string }>(
    vendedor,
    `insert into negociacoes
       (cliente_nome, cliente_celular, tipo, marca, modelo, valor_fipe_centavos, uf, base)
     values ('Cliente', '11999999999', 'carro', 'Fiat', 'Uno', 1500000, 'SP', 'ligados-internos')
     returning id`,
  );
  return linha.id;
}

async function novaCotacao(vendedor: string, negociacao: string, snapshot: object = {}) {
  const [linha] = await como<{ numero: number; token: string; snapshot: Record<string, unknown> }>(
    vendedor,
    "insert into cotacoes (negociacao_id, snapshot) values ($1, $2) returning *",
    [negociacao, JSON.stringify(snapshot)],
  );
  return linha;
}

beforeAll(async () => {
  banco = await PGlite.create({ extensions: { btree_gist } });
  await banco.exec(readFileSync("testes/imitar-supabase.sql", "utf8"));
  for (const arquivo of readdirSync("supabase/migrations").sort())
    await banco.exec(readFileSync(`supabase/migrations/${arquivo}`, "utf8"));

  for (const { tabela, linhas } of montarCarga(lerDados()))
    await banco.query(
      `insert into public.${tabela} select * from jsonb_populate_recordset(null::public.${tabela}, $1)`,
      [JSON.stringify(linhas)],
    );

  for (const [id, papel, ativo] of [
    [ADMIN, "admin", true],
    [VITOR, "vendedor", true],
    [VERA, "vendedor", true],
    [INATIVO, "admin", false],
  ]) {
    await banco.query("insert into auth.users (id) values ($1)", [id]);
    await banco.query(
      `insert into perfis (user_id, nome, email, whatsapp, papel, base, ativo)
       values ($1, 'Nome ' || $2, 'a@example.com', '11900000000', $2, 'ligados-internos', $3)`,
      [id, papel, ativo],
    );
  }
  await banco.query("insert into auth.users (id) values ($1)", [SEM_PERFIL]);
});

describe("carga", () => {
  it("traz todas as tabelas do dados.json", async () => {
    const contar = async (tabela: string) =>
      (await banco.query<{ total: number }>(`select count(*)::int as total from ${tabela}`)).rows[0]
        .total;
    expect(await contar("regionais")).toBe(5);
    expect(await contar("bases")).toBe(8);
    expect(await contar("servicos")).toBe(26);
    expect(await contar("planos")).toBe(3);
    expect(await contar("tabelas")).toBe(6);
    expect(await contar("faixas")).toBe(298);
    expect(await contar("veiculos_marcas")).toBe(472);
    expect(await contar("casos_conferencia")).toBe(10);
  });
});

describe("acesso às tabelas", () => {
  it("toda tabela tem RLS ligada", async () => {
    const { rows } = await banco.query(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
    );
    expect(rows).toEqual([]);
  });

  it("sem login não lê nenhuma tabela", async () => {
    for (const tabela of ["regionais", "faixas", "perfis", "negociacoes", "cotacoes"])
      await expect(como(null, `select * from ${tabela}`)).rejects.toThrow(/permission denied/);
  });

  it("sem perfil ou desativado não vê nada", async () => {
    for (const usuario of [SEM_PERFIL, INATIVO]) {
      expect(await como(usuario, "select * from regionais")).toEqual([]);
      await expect(novaNegociacao(usuario)).rejects.toThrow(/row-level security/);
    }
  });

  it("vendedor lê a configuração mas não altera", async () => {
    expect(await como(VITOR, "select * from regionais")).toHaveLength(5);
    expect(await como(VITOR, "update adicionais set preco_centavos = 0 returning id")).toEqual([]);
    expect(await como(VITOR, "delete from faixas returning id")).toEqual([]);
    await expect(
      como(VITOR, "insert into regionais (id, nome) values ('x', 'X')"),
    ).rejects.toThrow(/row-level security/);
    await expect(
      como(VITOR, "select salvar_base('x', 'X', 'interno', '{sul}')"),
    ).rejects.toThrow(/row-level security/);
  });

  it("vendedor não se promove a administrador", async () => {
    expect(await como(VITOR, "update perfis set papel = 'admin' returning user_id")).toEqual([]);
    expect(await como(VITOR, "select * from perfis")).toHaveLength(1);
  });

  it("cada vendedor só vê as próprias negociações e cotações; o administrador vê todas", async () => {
    const negociacao = await novaNegociacao(VITOR);
    const { numero } = await novaCotacao(VITOR, negociacao);
    const ver = (quem: string) =>
      como(quem, "select numero from cotacoes where numero = $1", [numero]);
    expect(await ver(VITOR)).toHaveLength(1);
    expect(await ver(ADMIN)).toHaveLength(1);
    expect(await ver(VERA)).toHaveLength(0);
    expect(
      await como(VERA, "update negociacoes set etapa = 'venda' where id = $1 returning id", [
        negociacao,
      ]),
    ).toEqual([]);
    await expect(novaCotacao(VERA, negociacao)).rejects.toThrow(/row-level security/);
  });
});

describe("cotação gravada (R26)", () => {
  it("não aceita alteração nem exclusão, nem do dono do banco", async () => {
    const { numero } = await novaCotacao(VITOR, await novaNegociacao(VITOR));
    await expect(
      banco.query("update cotacoes set snapshot = '{}' where numero = $1", [numero]),
    ).rejects.toThrow(/retrato/);
    await expect(banco.query("delete from cotacoes where numero = $1", [numero])).rejects.toThrow(
      /retrato/,
    );
    await expect(banco.exec("truncate cotacoes cascade")).rejects.toThrow(/retrato/);
  });

  it("carimba número, data, validade e autor, ignorando o que o app mandar", async () => {
    const cotacao = await novaCotacao(VITOR, await novaNegociacao(VITOR), {
      numero: 999,
      valida_ate: "2099-01-01",
      vendedor: { nome: "Outro" },
    });
    expect(cotacao.snapshot).toMatchObject({
      numero: cotacao.numero,
      vendedor: { nome: "Nome vendedor", whatsapp: "11900000000" },
    });
    const { data, valida_ate } = cotacao.snapshot as { data: string; valida_ate: string };
    expect(Date.parse(valida_ate) - Date.parse(data)).toBe(7 * 24 * 3600 * 1000);
  });

  it("numera em sequência", async () => {
    const negociacao = await novaNegociacao(VITOR);
    const primeira = await novaCotacao(VITOR, negociacao);
    const segunda = await novaCotacao(VITOR, negociacao);
    expect(segunda.numero).toBe(primeira.numero + 1);
  });
});

describe("funil", () => {
  it("cotar e enviar avançam a etapa; a perda guarda o motivo só enquanto perdida", async () => {
    const id = await novaNegociacao(VITOR);
    const etapa = async () =>
      (await como(VITOR, "select etapa, motivo_perda from negociacoes where id = $1", [id]))[0];
    expect(await etapa()).toMatchObject({ etapa: "novo_lead" });

    const { numero } = await novaCotacao(VITOR, id);
    expect(await etapa()).toMatchObject({ etapa: "cotacao" });

    await como(VITOR, "insert into propostas_envios (cotacao_numero, canal) values ($1, 'whatsapp')", [
      numero,
    ]);
    expect(await etapa()).toMatchObject({ etapa: "em_negociacao" });

    await como(
      VITOR,
      "update negociacoes set etapa = 'perdida', motivo_perda = 'Preço' where id = $1",
      [id],
    );
    expect(await etapa()).toEqual({ etapa: "perdida", motivo_perda: "Preço" });
    await como(VITOR, "update negociacoes set etapa = 'cotacao' where id = $1", [id]);
    expect(await etapa()).toEqual({ etapa: "cotacao", motivo_perda: null });
  });
});

describe("proposta pública", () => {
  it("devolve o retrato só com o token certo, sem login", async () => {
    const { token } = await novaCotacao(VITOR, await novaNegociacao(VITOR), { teste: 1 });
    const abrir = (valor: string) =>
      como<{ p: unknown }>(null, "select proposta_publica($1) as p", [valor]);
    expect((await abrir(token))[0].p).toMatchObject({ teste: 1 });
    expect((await abrir(crypto.randomUUID()))[0].p).toBeNull();
  });

  it("é a única função que o anônimo pode chamar", async () => {
    const { rows } = await banco.query<{ proname: string }>(
      `select proname from pg_proc
       where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
         and not exists (select 1 from pg_depend where objid = pg_proc.oid and deptype = 'e')`,
    );
    expect(rows.map((r) => r.proname)).toEqual(["proposta_publica"]);
  });
});

describe("configuração", () => {
  it("recusa estado repetido em duas regionais", async () => {
    await expect(
      como(ADMIN, "update regionais set ufs = ufs || '{SP}' where id = 'sul'"),
    ).rejects.toThrow(/SP já pertence/);
  });

  it("recusa faixas sobrepostas e desfaz tudo", async () => {
    const faixa = (de: number, ate: number) => ({
      fipe_de_centavos: de,
      fipe_ate_centavos: ate,
      adesao_centavos: null,
      part_tipo: "fixa",
      part_centavos: 100,
      part_bps: null,
      mensalidades: { essencial: 100, principal: null },
    });
    const salvar = (faixas: object[]) =>
      como(ADMIN, "select salvar_faixas('sul-2026-09-30', 'carro', $1)", [JSON.stringify(faixas)]);
    const contar = async () =>
      (
        await como<{ total: number }>(
          ADMIN,
          "select count(*)::int as total from faixas where tabela_id = 'sul-2026-09-30' and categoria = 'carro'",
        )
      )[0].total;
    const antes = await contar();
    await expect(salvar([faixa(0, 100), faixa(100, 200)])).rejects.toThrow(/faixas_sem_sobreposicao/);
    expect(await contar()).toBe(antes);
    await salvar([faixa(0, 100), faixa(101, 200)]);
    expect(await contar()).toBe(2);
  });

  it("duplica a tabela com as faixas e encerra a anterior na véspera", async () => {
    await como(
      ADMIN,
      "select duplicar_tabela('sudeste-2026-09-30', 'sudeste-2027', 'sudeste', 'Sudeste 2027', '2027-01-01', true)",
    );
    const [resumo] = await como(
      ADMIN,
      `select
         (select vigente_ate::text from tabelas where id = 'sudeste-2026-09-30') as fim,
         (select count(*)::int from faixas where tabela_id = 'sudeste-2027') as faixas,
         (select count(*)::int from faixas f join faixas_mensalidades m on m.faixa_id = f.id
           where tabela_id = 'sudeste-2027') as novas,
         (select count(*)::int from faixas f join faixas_mensalidades m on m.faixa_id = f.id
           where tabela_id = 'sudeste-2026-09-30') as antigas`,
    );
    expect(resumo).toMatchObject({ fim: "2026-12-31", faixas: 50 });
    expect(resumo.novas).toBe(resumo.antigas);
  });

  it("replica o preço do adicional nos planos só quando pedido", async () => {
    const precos = async () =>
      (
        await como<{ preco_centavos: number }>(
          ADMIN,
          "select distinct preco_centavos from planos_adicionais where adicional = 'vidros_75'",
        )
      ).map((l) => l.preco_centavos);
    await como(ADMIN, "select salvar_adicional('vidros_75', 'Vidros', 7000, '{}', false)");
    expect(await precos()).toEqual([6000]);
    await como(
      ADMIN,
      "select salvar_adicional('vidros_75', 'Vidros', 7000, '{uso_em_aplicativo}', true)",
    );
    expect(await precos()).toEqual([7000]);
    expect(await como(ADMIN, "select * from adicionais_conflitos")).toEqual([
      { a: "uso_em_aplicativo", b: "vidros_75" },
    ]);
  });
});
