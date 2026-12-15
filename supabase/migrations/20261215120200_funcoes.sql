-- Funções chamadas pelo app. As de gravação são SECURITY INVOKER: a RLS decide quem
-- pode, e a função só garante que o conjunto todo grava ou nada grava.

-- Proposta pública: exige o token e devolve um único retrato. Nada de listar.
create function public.proposta_publica(token uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select c.snapshot from public.cotacoes c where c.token = proposta_publica.token;
$$;
revoke all on function public.proposta_publica(uuid) from public;
grant execute on function public.proposta_publica(uuid) to anon, authenticated;

create function public.salvar_base(p_id text, p_nome text, p_publico text, p_regionais text[])
returns void language plpgsql set search_path = ''
as $$
begin
  insert into public.bases (id, nome, publico) values (p_id, p_nome, p_publico)
    on conflict (id) do update set nome = excluded.nome, publico = excluded.publico;
  delete from public.bases_regionais where base = p_id and regional <> all (p_regionais);
  insert into public.bases_regionais (base, regional)
    select p_id, r from unnest(p_regionais) as r
    on conflict do nothing;
end;
$$;

create function public.salvar_adicional(
  p_id text, p_nome text, p_preco_centavos bigint, p_conflitos text[], p_replicar boolean
) returns void language plpgsql set search_path = ''
as $$
begin
  insert into public.adicionais (id, nome, preco_centavos) values (p_id, p_nome, p_preco_centavos)
    on conflict (id) do update
      set nome = excluded.nome, preco_centavos = excluded.preco_centavos;
  delete from public.adicionais_conflitos where a = p_id or b = p_id;
  insert into public.adicionais_conflitos (a, b)
    select least(p_id, c), greatest(p_id, c) from unnest(p_conflitos) as c where c <> p_id
    on conflict do nothing;
  if p_replicar then
    update public.planos_adicionais set preco_centavos = p_preco_centavos where adicional = p_id;
  end if;
end;
$$;

create function public.salvar_plano(
  p_id text, p_nome text, p_descricao text, p_tipo_veiculo text, p_ordem integer,
  p_regionais text[]
) returns void language plpgsql set search_path = ''
as $$
begin
  insert into public.planos (id, nome, descricao, tipo_veiculo, ordem)
    values (p_id, p_nome, p_descricao, p_tipo_veiculo, p_ordem)
    on conflict (id) do update
      set nome = excluded.nome, descricao = excluded.descricao,
          tipo_veiculo = excluded.tipo_veiculo, ordem = excluded.ordem;
  delete from public.planos_regionais where plano = p_id and regional <> all (p_regionais);
  insert into public.planos_regionais (plano, regional)
    select p_id, r from unnest(p_regionais) as r
    on conflict do nothing;
end;
$$;

-- p_servicos: [{servico, detalhe}] na ordem. p_adicionais: [{adicional, preco_centavos}].
create function public.salvar_composicao(
  p_plano text, p_regional text, p_servicos jsonb, p_adicionais jsonb
) returns void language plpgsql set search_path = ''
as $$
begin
  delete from public.planos_composicao where plano = p_plano and regional = p_regional;
  insert into public.planos_composicao (plano, regional, servico, detalhe, pos)
    select p_plano, p_regional, item ->> 'servico', nullif(trim(item ->> 'detalhe'), ''), pos
    from jsonb_array_elements(p_servicos) with ordinality as t (item, pos);
  delete from public.planos_adicionais where plano = p_plano and regional = p_regional;
  insert into public.planos_adicionais (plano, regional, adicional, preco_centavos, pos)
    select p_plano, p_regional, item ->> 'adicional', (item ->> 'preco_centavos')::bigint, pos
    from jsonb_array_elements(p_adicionais) with ordinality as t (item, pos);
end;
$$;

-- Troca todas as faixas de uma categoria da tabela de uma vez, para a checagem de
-- sobreposição olhar só o resultado final.
create function public.salvar_faixas(p_tabela text, p_categoria text, p_faixas jsonb)
returns void language plpgsql set search_path = ''
as $$
declare
  item jsonb;
  nova uuid;
begin
  delete from public.faixas where tabela_id = p_tabela and categoria = p_categoria;
  for item in select * from jsonb_array_elements(p_faixas) loop
    insert into public.faixas (
      tabela_id, categoria, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
      part_tipo, part_centavos, part_bps, cobra_rastreador
    ) values (
      p_tabela, p_categoria,
      (item ->> 'fipe_de_centavos')::bigint, (item ->> 'fipe_ate_centavos')::bigint,
      (item ->> 'adesao_centavos')::bigint,
      item ->> 'part_tipo', (item ->> 'part_centavos')::bigint, (item ->> 'part_bps')::integer,
      coalesce((item ->> 'cobra_rastreador')::boolean, false)
    ) returning id into nova;
    insert into public.faixas_mensalidades (faixa_id, plano, centavos)
      select nova, plano, valor::bigint
      from jsonb_each_text(item -> 'mensalidades') as m (plano, valor)
      where valor is not null;
  end loop;
end;
$$;

-- Nova tabela parte de uma existente. Com p_encerrar_origem, a de origem termina na
-- véspera da nova, para as vigências não se sobreporem.
create function public.duplicar_tabela(
  p_origem text, p_id text, p_regional text, p_nome text, p_vigente_de date,
  p_encerrar_origem boolean
) returns void language plpgsql set search_path = ''
as $$
begin
  insert into public.tabelas (
    id, regional, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id
  )
    select p_id, p_regional, p_nome, p_vigente_de, null, adesao_padrao_centavos, lista_id
    from public.tabelas where id = p_origem;
  if not found then
    raise exception 'A tabela de origem não existe.' using errcode = 'no_data_found';
  end if;

  with origem as (
    select f.*, gen_random_uuid() as nova_id from public.faixas f where f.tabela_id = p_origem
  ), copia as (
    insert into public.faixas (
      id, tabela_id, categoria, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
      part_tipo, part_centavos, part_bps, cobra_rastreador
    )
      select nova_id, p_id, categoria, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
             part_tipo, part_centavos, part_bps, cobra_rastreador
      from origem
  )
  insert into public.faixas_mensalidades (faixa_id, plano, centavos)
    select o.nova_id, m.plano, m.centavos
    from origem o join public.faixas_mensalidades m on m.faixa_id = o.id;

  if p_encerrar_origem then
    update public.tabelas set vigente_ate = p_vigente_de - 1
      where id = p_origem and regional = p_regional and vigente_de < p_vigente_de
        and (vigente_ate is null or vigente_ate >= p_vigente_de);
  end if;
end;
$$;

-- Sugestões para digitar marca e modelo à mão quando a API FIPE não responde.
create function public.marcas_conhecidas(p_tipo text) returns setof text
language sql stable set search_path = ''
as $$
  select min(v.marca)
  from public.veiculos_marcas v join public.categorias c on c.id = v.categoria
  where c.tipo_veiculo = p_tipo
  group by v.marca_norm
  order by 1;
$$;

create function public.modelos_conhecidos(p_tipo text, p_marca_norm text) returns setof text
language sql stable set search_path = ''
as $$
  select distinct modelo
  from public.veiculos_marcas v
    join public.categorias c on c.id = v.categoria,
    jsonb_array_elements_text(v.versoes) as modelo
  where c.tipo_veiculo = p_tipo and v.marca_norm = p_marca_norm
  order by 1;
$$;

revoke all on function
  public.salvar_base(text, text, text, text[]),
  public.salvar_adicional(text, text, bigint, text[], boolean),
  public.salvar_plano(text, text, text, text, integer, text[]),
  public.salvar_composicao(text, text, jsonb, jsonb),
  public.salvar_faixas(text, text, jsonb),
  public.duplicar_tabela(text, text, text, text, date, boolean),
  public.marcas_conhecidas(text),
  public.modelos_conhecidos(text, text)
  from public, anon;
grant execute on function
  public.salvar_base(text, text, text, text[]),
  public.salvar_adicional(text, text, bigint, text[], boolean),
  public.salvar_plano(text, text, text, text, integer, text[]),
  public.salvar_composicao(text, text, jsonb, jsonb),
  public.salvar_faixas(text, text, jsonb),
  public.duplicar_tabela(text, text, text, text, date, boolean),
  public.marcas_conhecidas(text),
  public.modelos_conhecidos(text, text)
  to authenticated, service_role;
