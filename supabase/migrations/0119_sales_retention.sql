-- Retenção de vendas detalhadas: mês atual + 10 dias do mês anterior (horário de Brasília).
-- Contexto: a rotina antiga (archive_old_sales, job 2) falhou 51 dias seguidos com
-- "server restarted" — apagar muitas vendas dispara o gatilho por linha
-- sales_category_totals_daily_sync, que refaz o subtotal a cada venda apagada.
-- Esta rotina apaga POR DIA (a 0120 faz o gatilho ignorar o que já passou do prazo)
-- e apaga os subtotais antigos de uma vez. Já aplicada em produção em 2026-12-29.
create or replace function public.apply_sales_retention(p_max_rows integer default 60000)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cutoff date := date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date)::date - 10;
  v_day date;
  v_n integer;
  v_total integer := 0;
  v_subtotais integer := 0;
begin
  for v_day in select distinct data_iso from public.sales where data_iso < v_cutoff order by 1 loop
    exit when v_total >= p_max_rows;
    delete from public.sales where data_iso = v_day;
    get diagnostics v_n = row_count;
    v_total := v_total + v_n;
  end loop;

  delete from public.sales_category_totals_daily where data_iso < v_cutoff;
  get diagnostics v_subtotais = row_count;

  return jsonb_build_object(
    'corte', v_cutoff,
    'vendas_apagadas', v_total,
    'subtotais_apagados', v_subtotais,
    'vendas_restantes_a_apagar', (select count(*) from public.sales where data_iso < v_cutoff)
  );
end;
$$;

revoke all on function public.apply_sales_retention(integer) from public, anon, authenticated;

select cron.schedule('sales-retention', '0 7 * * *', $cron$select public.apply_sales_retention();$cron$);
select cron.alter_job(45, command := $cron$delete from cron.job_run_details where end_time < now() - interval '1 day';$cron$);
