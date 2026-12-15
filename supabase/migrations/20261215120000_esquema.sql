-- Esquema do Prumo. Dinheiro é sempre inteiro, em centavos.

create extension if not exists btree_gist with schema extensions;

-- Configuração ---------------------------------------------------------------

create table public.regionais (
  id text primary key,
  nome text not null check (length(trim(nome)) > 0),
  ufs text[] not null default '{}'
);

create table public.bases (
  id text primary key,
  nome text not null check (length(trim(nome)) > 0),
  publico text not null default 'interno' check (publico in ('interno', 'externo'))
);

create table public.bases_regionais (
  base text not null references public.bases on delete cascade,
  regional text not null references public.regionais on delete restrict,
  primary key (base, regional)
);

create table public.categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate integer not null
);

create table public.servicos (
  id text primary key,
  nome text not null check (length(trim(nome)) > 0),
  tipo text not null check (tipo in ('assistencia', 'beneficio')),
  descricao text
);

create table public.adicionais (
  id text primary key,
  nome text not null check (length(trim(nome)) > 0),
  preco_centavos bigint not null check (preco_centavos >= 0)
);

-- O par é guardado uma vez só, em ordem: o conflito vale nos dois sentidos (R21).
create table public.adicionais_conflitos (
  a text not null references public.adicionais on delete cascade,
  b text not null references public.adicionais on delete cascade,
  primary key (a, b),
  check (a < b)
);

create table public.planos (
  id text primary key,
  nome text not null check (length(trim(nome)) > 0),
  descricao text not null default '',
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem integer not null default 0
);

create table public.planos_regionais (
  plano text not null references public.planos on delete cascade,
  regional text not null references public.regionais on delete restrict,
  primary key (plano, regional)
);

create table public.planos_composicao (
  plano text not null references public.planos on delete cascade,
  regional text not null references public.regionais on delete restrict,
  servico text not null references public.servicos on delete restrict,
  detalhe text,
  pos integer not null,
  primary key (plano, regional, servico)
);

create table public.planos_adicionais (
  plano text not null references public.planos on delete cascade,
  regional text not null references public.regionais on delete restrict,
  adicional text not null references public.adicionais on delete restrict,
  preco_centavos bigint not null check (preco_centavos >= 0),
  pos integer not null default 0,
  primary key (plano, regional, adicional)
);

create table public.tabelas (
  id text primary key,
  regional text not null references public.regionais on delete restrict,
  nome text not null check (length(trim(nome)) > 0),
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos bigint not null check (adesao_padrao_centavos >= 0),
  lista_id text not null,
  check (vigente_ate is null or vigente_ate >= vigente_de),
  -- Duas tabelas começando no mesmo dia deixariam a R4 sem desempate.
  unique (regional, vigente_de)
);

create table public.faixas (
  id uuid primary key default gen_random_uuid(),
  tabela_id text not null references public.tabelas on delete cascade,
  categoria text not null references public.categorias on delete restrict,
  fipe_de_centavos bigint not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos bigint not null,
  adesao_centavos bigint check (adesao_centavos >= 0),
  part_tipo text not null check (part_tipo in ('fixa', 'percentual')),
  part_centavos bigint check (part_centavos >= 0),
  part_bps integer check (part_bps between 0 and 10000),
  cobra_rastreador boolean not null default false,
  check (fipe_ate_centavos >= fipe_de_centavos),
  check (
    (part_tipo = 'fixa' and part_centavos is not null and part_bps is null)
    or (part_tipo = 'percentual' and part_bps is not null and part_centavos is null)
  ),
  -- Um valor FIPE nunca pode cair em duas faixas (R10).
  constraint faixas_sem_sobreposicao exclude using gist (
    tabela_id with =,
    categoria with =,
    int8range(fipe_de_centavos, fipe_ate_centavos, '[]') with &&
  )
);

create table public.faixas_mensalidades (
  faixa_id uuid not null references public.faixas on delete cascade,
  plano text not null references public.planos on delete restrict,
  centavos bigint not null check (centavos >= 0),
  primary key (faixa_id, plano)
);

-- Lista de veículos: só importada, sem tela de edição.
create table public.veiculos_marcas (
  lista_id text not null,
  categoria text not null references public.categorias on delete restrict,
  marca text not null,
  marca_norm text not null,
  ano_minimo integer,
  familias jsonb not null default '[]',
  versoes jsonb not null default '[]',
  primary key (lista_id, categoria, marca)
);
create index veiculos_marcas_busca on public.veiculos_marcas (lista_id, marca_norm);

-- Casos do dados.json, para conferir o motor contra as tabelas vivas.
create table public.casos_conferencia (
  id text primary key,
  titulo text not null,
  regras text[] not null default '{}',
  entrada jsonb not null,
  esperado jsonb not null
);

-- Operação -------------------------------------------------------------------

create table public.perfis (
  user_id uuid primary key references auth.users on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  email text not null,
  whatsapp text not null default '',
  papel text not null default 'vendedor' check (papel in ('admin', 'vendedor')),
  base text references public.bases on delete restrict,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  cliente_nome text not null check (length(trim(cliente_nome)) > 0),
  cliente_celular text not null,
  cliente_email text,
  placa text,
  tipo text not null check (tipo in ('carro', 'moto', 'caminhao')),
  marca text not null,
  modelo text not null,
  ano_modelo integer,
  valor_fipe_centavos bigint not null check (valor_fipe_centavos > 0),
  uf text,
  base text not null references public.bases on delete restrict,
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  etapa_em timestamptz not null default now(),
  motivo_perda text,
  vendedor_id uuid not null default auth.uid() references public.perfis on delete restrict,
  created_at timestamptz not null default now(),
  check (motivo_perda is null or etapa = 'perdida')
);
create index negociacoes_vendedor on public.negociacoes (vendedor_id, etapa);

create table public.cotacoes (
  numero bigint generated always as identity primary key,
  negociacao_id uuid not null references public.negociacoes on delete restrict,
  token uuid not null unique default gen_random_uuid(),
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  vendedor_id uuid not null default auth.uid() references public.perfis on delete restrict
);
create index cotacoes_negociacao on public.cotacoes (negociacao_id);
create index cotacoes_vendedor on public.cotacoes (vendedor_id, created_at desc);

-- O envio fica à parte porque a cotação não pode ser alterada.
create table public.propostas_envios (
  id bigint generated always as identity primary key,
  cotacao_numero bigint not null references public.cotacoes on delete restrict,
  canal text not null check (canal in ('whatsapp', 'link')),
  created_at timestamptz not null default now(),
  vendedor_id uuid not null default auth.uid() references public.perfis on delete restrict
);
create index propostas_envios_cotacao on public.propostas_envios (cotacao_numero);
