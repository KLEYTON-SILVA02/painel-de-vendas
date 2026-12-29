-- O gatilho de subtotais ignora vendas apagadas de dias já fora do prazo de retenção
-- (a rotina apply_sales_retention apaga os subtotais desses dias de uma vez).
-- Mesma função da 0094, só com o "return null" antecipado no começo. Já aplicada em 2026-12-29.
create or replace function public.sync_sales_category_totals_daily_row()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_store_id uuid;
  v_data_iso date;
  v_matricula text;
begin
  if tg_op = 'DELETE'
     and old.data_iso < date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date - 10 then
    return null;
  end if;

  if tg_op = 'DELETE' then
    v_store_id := old.store_id;
    v_data_iso := old.data_iso;
    v_matricula := old.matricula;
  else
    v_store_id := new.store_id;
    v_data_iso := new.data_iso;
    v_matricula := new.matricula;
  end if;

  delete from public.sales_category_totals_daily
    where store_id = v_store_id and data_iso = v_data_iso and matricula = v_matricula;

  insert into public.sales_category_totals_daily (store_id, data_iso, matricula, categoria, valor_total, itens_total)
  select s.store_id, s.data_iso, s.matricula, categoria, sum(s.valor), sum(s.qtd)
  from public.sales s,
    lateral unnest(array_remove(array[
      case when s.grupo in ('DERM', 'GEN', 'MP', 'MER') then s.grupo end,
      'ALL'
    ], null)) as categoria
  where s.store_id = v_store_id and s.data_iso = v_data_iso and s.matricula = v_matricula
  group by s.store_id, s.data_iso, s.matricula, categoria;

  if tg_op = 'UPDATE' and (old.store_id, old.data_iso, old.matricula) is distinct from (new.store_id, new.data_iso, new.matricula) then
    delete from public.sales_category_totals_daily
      where store_id = old.store_id and data_iso = old.data_iso and matricula = old.matricula;

    insert into public.sales_category_totals_daily (store_id, data_iso, matricula, categoria, valor_total, itens_total)
    select s.store_id, s.data_iso, s.matricula, categoria, sum(s.valor), sum(s.qtd)
    from public.sales s,
      lateral unnest(array_remove(array[
        case when s.grupo in ('DERM', 'GEN', 'MP', 'MER') then s.grupo end,
        'ALL'
      ], null)) as categoria
    where s.store_id = old.store_id and s.data_iso = old.data_iso and s.matricula = old.matricula
    group by s.store_id, s.data_iso, s.matricula, categoria;
  end if;

  return null;
end;
$function$;
