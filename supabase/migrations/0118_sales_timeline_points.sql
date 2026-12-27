-- Timeline de vendas da Tela Inicial (pedido do usuário, 2026-12-27): uma barra
-- de tempo (abertura → fechamento da loja) com um card por planilha de vendas
-- importada no dia, mostrando só o valor que CRESCEU desde a planilha anterior.
--
-- Por que uma tabela própria e não ler `sales` direto: quando o ADM reenvia a
-- planilha acumulada do mesmo dia, a importação apaga as vendas daquela data e
-- regrava tudo (ver compareDateAggregate/deleteSalesForDates em
-- src/lib/salesImport.ts) — todas as linhas passam a ter o horário da última
-- importação, e o momento de cada planilha se perderia. Aqui, a cada
-- importação, guardamos um "retrato" do acumulado do dia (por categoria); o
-- valor de cada card é a diferença entre dois retratos seguidos.
--
-- 100% aditivo: tabela nova + 3 funções novas. Não altera `sales`, RLS
-- existente nem nenhuma função existente.

create table public.sales_timeline_points (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  data_iso date not null,
  captured_at timestamptz not null default now(),
  import_id uuid references public.sales_imports(id) on delete set null,
  -- Acumulado do dia no momento da importação, por categoria:
  -- {"ALL":{"v":R$,"i":itens},"DERM":{...},"GEN":{...},"MP":{...},"MER":{...},"LEVMEL":{...},"CHIP":{...}}
  totals jsonb not null
);

create index sales_timeline_points_store_day_idx on public.sales_timeline_points (store_id, data_iso, captured_at);

alter table public.sales_timeline_points enable row level security;

-- Mesma regra de leitura de `sales`: qualquer membro da loja (ADM ou colaborador)
-- vê os retratos da própria loja. Sem política de escrita: só as funções abaixo
-- (SECURITY DEFINER) gravam.
create policy sales_timeline_points_select on public.sales_timeline_points
  for select using (store_id = (select public.current_store_id()));

-- Calcula o acumulado de UM dia de UMA loja, por categoria. Interna (só as outras
-- funções abaixo chamam). DERM/GEN/MP/MER/ALL vêm do cofre de totais diário
-- (sales_category_totals_daily, mantido por gatilho); LEVMEL/CHIP casam por
-- palavra-chave do nome do produto, igual mobile_category_totals (0094).
create or replace function public.compute_sales_timeline_totals(p_store_id uuid, p_data_iso date)
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'extensions'
as $function$
  with fixed as (
    select categoria, sum(valor_total) as v, sum(itens_total) as i
    from public.sales_category_totals_daily
    where store_id = p_store_id and data_iso = p_data_iso
    group by categoria
  ),
  kw as (
    select sl.tipo,
           lower(trim(extensions.unaccent(k))) as kw
    from public.special_lists sl,
      lateral unnest(case when coalesce(array_length(sl.palavras, 1), 0) > 0 then sl.palavras else array[sl.nome] end) as k
    where sl.store_id = p_store_id and sl.tipo in ('levmel', 'chip')
  ),
  day_sales as (
    select lower(trim(extensions.unaccent(s.produto))) as produto, s.valor, s.qtd
    from public.sales s
    where s.store_id = p_store_id and s.data_iso = p_data_iso
  ),
  units as (
    select t.categoria,
           coalesce(sum(ds.valor), 0) as v,
           coalesce(sum(ds.qtd), 0) as i
    from (values ('LEVMEL', 'levmel'), ('CHIP', 'chip')) as t(categoria, tipo)
    left join day_sales ds on exists (
      select 1 from kw
      where kw.tipo = t.tipo and kw.kw <> '' and position(kw.kw in ds.produto) > 0
    )
    group by t.categoria
  ),
  cats as (
    select c.categoria,
           coalesce(f.v, 0) as v,
           coalesce(f.i, 0) as i
    from (values ('ALL'), ('DERM'), ('GEN'), ('MP'), ('MER')) as c(categoria)
    left join fixed f on f.categoria = c.categoria
    union all
    select categoria, v, i from units
  )
  select jsonb_object_agg(categoria, jsonb_build_object('v', v, 'i', i)) from cats;
$function$;

revoke all on function public.compute_sales_timeline_totals(uuid, date) from public, anon, authenticated;

-- Chamada pelo ADM logo depois de gravar uma planilha (ImportarPage): para cada
-- data que essa importação gravou, guarda um retrato do acumulado do dia. Não
-- grava de novo se nada mudou desde o retrato anterior (ex.: a mesma planilha
-- reenviada), para a timeline não ganhar cards vazios. Devolve quantos retratos
-- novos foram gravados.
create or replace function public.record_sales_timeline_point(p_import_id uuid)
returns integer
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_store_id uuid := public.current_store_id();
  v_day record;
  v_totals jsonb;
  v_last jsonb;
  v_count integer := 0;
begin
  if v_store_id is null or not public.is_admin() then
    return 0;
  end if;
  if not exists (select 1 from public.sales_imports where id = p_import_id and store_id = v_store_id) then
    return 0;
  end if;

  for v_day in
    select distinct s.data_iso
    from public.sales s
    where s.store_id = v_store_id and s.import_id = p_import_id and s.data_iso is not null
  loop
    v_totals := public.compute_sales_timeline_totals(v_store_id, v_day.data_iso);
    select p.totals into v_last
      from public.sales_timeline_points p
      where p.store_id = v_store_id and p.data_iso = v_day.data_iso
      order by p.captured_at desc limit 1;
    if v_last is not distinct from v_totals then
      continue;
    end if;
    insert into public.sales_timeline_points (store_id, data_iso, import_id, totals)
    values (v_store_id, v_day.data_iso, p_import_id, v_totals);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$function$;

revoke all on function public.record_sales_timeline_point(uuid) from public, anon;
grant execute on function public.record_sales_timeline_point(uuid) to authenticated;

-- Histórico: um retrato por loja/dia dos últimos 62 dias que já tinham vendas,
-- no horário da última gravação daquele dia (max(created_at) das vendas — é o
-- horário da importação, já que reenvio apaga e regrava). Antes desta migração
-- só existia um retrato por dia mesmo (uma planilha no fim do expediente), então
-- esses dias aparecem na timeline com um card só, com o total do dia.
insert into public.sales_timeline_points (store_id, data_iso, captured_at, totals)
select d.store_id, d.data_iso, d.captured_at, public.compute_sales_timeline_totals(d.store_id, d.data_iso)
from (
  select s.store_id, s.data_iso, max(s.created_at) as captured_at
  from public.sales s
  where s.data_iso is not null and s.data_iso >= (now() at time zone 'America/Sao_Paulo')::date - 62
  group by s.store_id, s.data_iso
) d;
