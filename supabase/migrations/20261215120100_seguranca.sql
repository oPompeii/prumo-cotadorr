-- Quem pode ver e mudar o quê, e a imutabilidade da cotação (R26).

-- Funções de papel. SECURITY DEFINER para ler perfis sem recursão de política.
create function public.usuario_ativo() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.perfis where user_id = auth.uid() and ativo);
$$;

create function public.eh_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfis where user_id = auth.uid() and ativo and papel = 'admin'
  );
$$;

revoke all on function public.usuario_ativo(), public.eh_admin() from public, anon;
grant execute on function public.usuario_ativo(), public.eh_admin() to authenticated, service_role;

-- Configuração: todo usuário ativo lê, só o administrador escreve.
do $$
declare
  tabela text;
begin
  foreach tabela in array array[
    'regionais', 'bases', 'bases_regionais', 'categorias', 'servicos', 'adicionais',
    'adicionais_conflitos', 'planos', 'planos_regionais', 'planos_composicao',
    'planos_adicionais', 'tabelas', 'faixas', 'faixas_mensalidades'
  ] loop
    execute format('alter table public.%I enable row level security', tabela);
    execute format(
      'create policy leitura on public.%I for select to authenticated using ((select public.usuario_ativo()))',
      tabela
    );
    execute format(
      'create policy inclusao on public.%I for insert to authenticated with check ((select public.eh_admin()))',
      tabela
    );
    execute format(
      'create policy alteracao on public.%I for update to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()))',
      tabela
    );
    execute format(
      'create policy exclusao on public.%I for delete to authenticated using ((select public.eh_admin()))',
      tabela
    );
  end loop;
end;
$$;

-- Importados: ninguém escreve pelo app, só a carga (service_role ignora RLS).
alter table public.veiculos_marcas enable row level security;
create policy leitura on public.veiculos_marcas for select to authenticated
  using ((select public.usuario_ativo()));

alter table public.casos_conferencia enable row level security;
create policy leitura on public.casos_conferencia for select to authenticated
  using ((select public.eh_admin()));

-- Perfis: cada um vê o seu, o administrador vê e altera todos.
-- A criação passa pela service_role, porque cria também o login.
alter table public.perfis enable row level security;
create policy leitura on public.perfis for select to authenticated
  using (user_id = (select auth.uid()) or (select public.eh_admin()));
create policy alteracao on public.perfis for update to authenticated
  using ((select public.eh_admin())) with check ((select public.eh_admin()));

-- Negociações: o vendedor só as suas; o administrador, todas.
alter table public.negociacoes enable row level security;
create policy leitura on public.negociacoes for select to authenticated
  using (
    (select public.usuario_ativo())
    and (vendedor_id = (select auth.uid()) or (select public.eh_admin()))
  );
create policy inclusao on public.negociacoes for insert to authenticated
  with check ((select public.usuario_ativo()) and vendedor_id = (select auth.uid()));
create policy alteracao on public.negociacoes for update to authenticated
  using (
    (select public.usuario_ativo())
    and (vendedor_id = (select auth.uid()) or (select public.eh_admin()))
  )
  with check (
    (select public.usuario_ativo())
    and (vendedor_id = (select auth.uid()) or (select public.eh_admin()))
  );

-- Cotações: incluir e ler. Sem política de alteração ou exclusão.
-- A subconsulta respeita a RLS de negociacoes, então herda a regra de dono.
alter table public.cotacoes enable row level security;
create policy leitura on public.cotacoes for select to authenticated
  using (exists (select 1 from public.negociacoes n where n.id = negociacao_id));
create policy inclusao on public.cotacoes for insert to authenticated
  with check (
    vendedor_id = (select auth.uid())
    and exists (select 1 from public.negociacoes n where n.id = negociacao_id)
  );

alter table public.propostas_envios enable row level security;
create policy leitura on public.propostas_envios for select to authenticated
  using (exists (select 1 from public.cotacoes c where c.numero = cotacao_numero));
create policy inclusao on public.propostas_envios for insert to authenticated
  with check (
    vendedor_id = (select auth.uid())
    and exists (select 1 from public.cotacoes c where c.numero = cotacao_numero)
  );

-- Sem login, nenhuma tabela é acessível, nem por engano numa política futura.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- A cotação gravada nunca muda (R26). Vale até para a service_role.
create function public.bloquear_mudanca_em_cotacao() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'A cotação é um retrato e não pode ser alterada nem apagada. Faça uma nova.'
    using errcode = 'restrict_violation';
end;
$$;

create trigger cotacao_imutavel
  before update or delete on public.cotacoes
  for each row execute function public.bloquear_mudanca_em_cotacao();

create trigger cotacao_nao_truncavel
  before truncate on public.cotacoes
  for each statement execute function public.bloquear_mudanca_em_cotacao();

-- O banco carimba número, data, validade e autor: o app não escolhe esses dados.
create function public.carimbar_cotacao() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  autor public.perfis;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  new.created_at := now();
  new.vendedor_id := coalesce(auth.uid(), new.vendedor_id);
  select * into strict autor from public.perfis where user_id = new.vendedor_id;

  new.snapshot := new.snapshot || jsonb_build_object(
    'numero', new.numero,
    'criada_em', to_jsonb(new.created_at),
    'data', hoje,
    'valida_ate', hoje + 7,
    'vendedor', jsonb_build_object('nome', autor.nome, 'whatsapp', autor.whatsapp)
  );

  -- Cotar tira a negociação de "Novo lead".
  update public.negociacoes
    set etapa = 'cotacao'
    where id = new.negociacao_id and etapa = 'novo_lead';

  return new;
end;
$$;

create trigger cotacao_carimbo
  before insert on public.cotacoes
  for each row execute function public.carimbar_cotacao();

-- Enviar a proposta leva de "Cotação" a "Em negociação".
create function public.avancar_etapa_ao_enviar() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.created_at := now();
  update public.negociacoes n
    set etapa = 'em_negociacao'
    from public.cotacoes c
    where c.numero = new.cotacao_numero and n.id = c.negociacao_id and n.etapa = 'cotacao';
  return new;
end;
$$;

create trigger envio_avanca_etapa
  before insert on public.propostas_envios
  for each row execute function public.avancar_etapa_ao_enviar();

-- A data da etapa alimenta os números do Início, então quem marca é o banco.
create function public.marcar_etapa() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.etapa is distinct from old.etapa then
    new.etapa_em := now();
    if new.etapa <> 'perdida' then
      new.motivo_perda := null;
    end if;
  else
    new.etapa_em := old.etapa_em;
  end if;
  new.vendedor_id := old.vendedor_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger negociacao_etapa
  before update on public.negociacoes
  for each row execute function public.marcar_etapa();

-- Cada estado pertence a uma regional só (R1).
create function public.validar_ufs() returns trigger
language plpgsql set search_path = ''
as $$
declare
  repetida text;
begin
  new.ufs := array(select distinct upper(trim(uf)) from unnest(new.ufs) as uf order by 1);
  select uf into repetida
    from public.regionais r, unnest(r.ufs) as uf
    where r.id <> new.id and uf = any (new.ufs)
    limit 1;
  if repetida is not null then
    raise exception 'O estado % já pertence a outra regional.', repetida
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger regional_ufs_unicas
  before insert or update on public.regionais
  for each row execute function public.validar_ufs();

revoke all on function
  public.bloquear_mudanca_em_cotacao(), public.carimbar_cotacao(),
  public.avancar_etapa_ao_enviar(), public.marcar_etapa(), public.validar_ufs()
  from public, anon, authenticated;
