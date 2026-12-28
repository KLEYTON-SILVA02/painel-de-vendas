import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import type { BioGroupKey, GoalCategoryKey } from './business/classification';
import { dynamicsDateSpan } from './business/dynamics';
import type { BioGroupGoal, CommissionRate, Dynamic, Goal } from './business/types';
import type { GenericConquistaConfig } from './business/conquistas';
import type { CategoryTotalRow, SpecialListItem } from './business/summary';
import type { CardTextLayer, CardZone, ConquistaCardTemplate } from './conquistaCardRender';
import { monthFirstISO, monthLastISO } from './dateRange';
import { mapWithConcurrency, splitDateRange } from './dateWindows';
import { mapBioGroupGoal, mapClientServiceRecord, mapCollaborator, mapCommissionRate, mapDsmRecord, mapDynamic, mapGoal, mapSale, mapSpecialListItem, SALE_COLUMNS, type SaleRow } from './mappers';
import type { BulkDeletableTable } from './mutations';
import { supabase } from './supabase';
import type { DailyItensRow } from './business/uvc';
import type { TimelinePoint } from './business/salesTimeline';
import type { Tables } from '../types/database';

type ProductRow = Tables<'products'>;

// Goes through list_store_collaborators() (a SECURITY DEFINER RPC) instead
// of a plain `.from('collaborators').select('*')` — celular/data_nascimento
// are personal data only the ADM and the row's own collaborator should see,
// and a raw table SELECT can't tell those two cases apart from "any other
// colleague in the store" (which migration 0042 deliberately opened up, for
// the Ranking's peer comparison). The RPC does that check per row and masks
// the two columns to null for everyone else; the base table's grant for
// those columns is revoked so this is the only way to read them in bulk.
export function useCollaborators() {
  return useQuery({
    queryKey: ['collaborators'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_store_collaborators').order('nome');
      if (error) throw error;
      return data.map(mapCollaborator);
    },
  });
}

const SALES_PAGE_SIZE = 1000;
// Headroom for the keyset loop below — 500 pages of 1000 rows = 500k sales,
// well past this store's current ~75k (and growing ~30k/month) and years of
// growth at its current rate. Purely a safety net against an unexpected
// always-full-page response looping forever, same role the old
// doubling-batch cap played.
const SALES_MAX_PAGES = 500;
// Download por janelas de datas, várias ao mesmo tempo. Seguro agora que a página
// de 1.000 vendas custa ~1 ms no banco (regras de acesso em initplan, migration 0114).
const SALES_WINDOW_DAYS = 7;
const SALES_FETCH_CONCURRENCY = 6;

/** Pages through `sales` via keyset (cursor) pagination on `id` — each page
 * is a plain `.gt('id', cursor).limit(1000)`, not `.range()` (OFFSET/LIMIT).
 * OFFSET's cost grows with how deep a page is: Postgres has to walk and
 * discard every row before the requested slice, so the last pages of a
 * ~33k-row table were measured taking 5-10s each while the first came back
 * in under a second. A keyset page's cost is flat no matter how many pages
 * came before it — it's an index lookup starting right after the last row
 * already fetched, using the table's existing primary-key index with no
 * extra sort. `id` (not `data_iso`) is the cursor column specifically
 * because it already has a unique index (the primary key) and no caller
 * needs the returned array pre-sorted by date — every consumer that cares
 * about order (computeSummary, computeVendorExtract, ListaVendasPage's
 * day/month grouping) already sorts its own output. Dentro de uma janela de
 * datas as páginas rodam em série (cada uma precisa do cursor da anterior);
 * as janelas (semanas) rodam em paralelo, no máximo SALES_FETCH_CONCURRENCY.
 * Antes: the old growing-
 * parallel-batches scheme — that scheme made sense to front-load cheap
 * OFFSET pages, but firing many *expensive* deep OFFSET pages at once was
 * exactly what made them compete for the same DB connections and blow up
 * total load time; flat-cost keyset pages don't need that workaround. */
async function fetchSalesPages(range?: { fromISO: string; toISO: string }, onPage?: (loadedSoFar: number) => void) {
  let loaded = 0;
  type DateFilter = { kind: 'range'; from: string; to: string } | { kind: 'nulls' };

  // Uma "janela" é paginada em série por keyset (cada página precisa do cursor
  // da anterior); várias janelas rodam ao mesmo tempo.
  // Ordem (data_iso desc, id desc) casa com o índice (store_id, data_iso): cada
  // página custa ~2-20 ms. Ordenar só por id obrigava o banco a varrer a chave
  // primária inteira filtrando por data (medido: 1,6 s por página de 1.000).
  async function fetchWindow(f: DateFilter): Promise<SaleRow[]> {
    const rows: SaleRow[] = [];
    let last: SaleRow | null = null;
    for (let iteration = 0; iteration < SALES_MAX_PAGES; iteration++) {
      let query = supabase.from('sales').select(SALE_COLUMNS).limit(SALES_PAGE_SIZE);
      if (f.kind === 'range') {
        query = query.gte('data_iso', f.from).lte('data_iso', f.to).order('data_iso', { ascending: false }).order('id', { ascending: false });
        if (last?.data_iso) query = query.or(`data_iso.lt.${last.data_iso},and(data_iso.eq.${last.data_iso},id.lt.${last.id})`);
      } else {
        query = query.is('data_iso', null).order('id', { ascending: true });
        if (last) query = query.gt('id', last.id);
      }
      // eslint-disable-next-line no-await-in-loop
      const { data, error } = await query;
      if (error) throw error;
      if (!data || data.length === 0) break;
      rows.push(...data);
      loaded += data.length;
      onPage?.(loaded);
      if (data.length < SALES_PAGE_SIZE) break;
      last = data[data.length - 1];
    }
    return rows;
  }

  let from = range?.fromISO;
  let to = range?.toISO;
  const filters: DateFilter[] = [];
  if (!range) {
    // Histórico inteiro: descobre a primeira e a última data (2 consultas
    // baratas) para fatiar em semanas, e faz uma passada à parte para vendas
    // sem data (data_iso nulo), que nenhuma janela pegaria.
    const [first, last] = await Promise.all([
      supabase.from('sales').select('data_iso').not('data_iso', 'is', null).order('data_iso', { ascending: true }).limit(1),
      supabase.from('sales').select('data_iso').not('data_iso', 'is', null).order('data_iso', { ascending: false }).limit(1),
    ]);
    if (first.error) throw first.error;
    if (last.error) throw last.error;
    from = first.data?.[0]?.data_iso ?? undefined;
    to = last.data?.[0]?.data_iso ?? undefined;
    filters.push({ kind: 'nulls' });
  }
  if (from && to) {
    const windows = splitDateRange(from, to, SALES_WINDOW_DAYS).map((w): DateFilter => ({ kind: 'range', from: w.from, to: w.to }));
    filters.unshift(...windows);
  }
  const parts = await mapWithConcurrency(filters, SALES_FETCH_CONCURRENCY, fetchWindow);
  return parts.flat();
}

/** All sales for the store. Filtering by date range happens client-side in
 * the business-logic layer (matches the legacy in-memory model and keeps a
 * single cached dataset reusable across every date-range view) — screens
 * that only ever need a bounded window (see `useCurrentMonthSales` below)
 * should fetch that window directly instead of pulling this full history.
 *
 * `enabled` (default true) lets a caller that only *might* need this data —
 * e.g. the auto-archive check, which used to run this full fetch for every
 * signed-in user including collaborators, before it even knew whether the
 * session was an admin's — opt out until it actually knows it needs it,
 * without duplicating the query key or its caching. */
export function useSales(enabled = true) {
  return useQuery({
    queryKey: ['sales'],
    queryFn: async () => (await fetchSalesPages()).map(mapSale),
    enabled,
  });
}

/** "Lista de vendas detalhada" (ListaVendasPage) deliberately does NOT
 * share the `['sales']` cache key above — that key is kept warm by
 * whichever of Dashboard/Ranking/Category screens the ADM has open, so a
 * short `gcTime` on it wouldn't actually free anything as long as one of
 * those is still mounted. This is its own query, fetched only while the
 * detailed list is switched on (`enabled`), and evicted from the cache 30s
 * after the ADM leaves the list or switches it back off — so the item-level
 * rows genuinely stop occupying memory once nothing needs them, instead of
 * lingering for the default 5 minutes. `loadedCount` mirrors the fetch's
 * own paging progress (SALES_PAGE_SIZE rows at a time) for a live counter
 * in the loading state, since a full-history fetch has no single percentage
 * to report against. */
export function useSalesDetailList(enabled: boolean) {
  const [loadedCount, setLoadedCount] = useState(0);
  const onPageRef = useRef(setLoadedCount);
  onPageRef.current = setLoadedCount;

  const query = useQuery({
    queryKey: ['sales-detail-list'],
    queryFn: async () => {
      setLoadedCount(0);
      return (await fetchSalesPages(undefined, (n) => onPageRef.current(n))).map(mapSale);
    },
    enabled,
    gcTime: 30_000,
  });

  return { ...query, loadedCount };
}

export interface SalesMonthTotal {
  yearMonth: string; // "YYYY-MM"
  valorTotal: number;
  itensTotal: number;
  vendasTotal: number;
}

/** Header totals for every month that has sales — one row per month, from
 * the `sales_month_totals()` RPC (supabase/migrations/0036) instead of
 * `useSales()`'s full item-level history. Backs Lista de Vendas' default
 * (collapsed) view: the month/day accordion headers need "how much and how
 * many" per month, not the underlying rows, so this is the only fetch that
 * screen needs until an ADM explicitly turns on `salesListEnabled` to see
 * the line items themselves. */
export function useSalesMonthTotals() {
  return useQuery({
    queryKey: ['sales_month_totals'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('sales_month_totals');
      if (error) throw error;
      return (data ?? []).map((row) => ({
        yearMonth: row.year_month,
        valorTotal: Number(row.valor_total),
        itensTotal: Number(row.itens_total),
        vendasTotal: Number(row.vendas_total),
      })) as SalesMonthTotal[];
    },
  });
}

/** Only the current calendar month's sales, fetched with a `data_iso` range
 * filter instead of `useSales()`'s full multi-thousand-row history — for
 * callers (the achievement-celebration check) that only ever look at this
 * month regardless of what page they're mounted on. Mounting something that
 * needs `useSales()`'s complete history in a component every route renders
 * (as the celebration host is, in both the desktop and mobile admin shells)
 * meant every page load — including ones with nothing to do with sales,
 * like Categorias — paid for downloading the entire sales table first. */
export function useCurrentMonthSales() {
  const now = new Date();
  const fromISO = monthFirstISO(now.getFullYear(), now.getMonth());
  const toISO = monthLastISO(now.getFullYear(), now.getMonth());
  return useQuery({
    queryKey: ['sales', 'month', fromISO, toISO],
    queryFn: async () => (await fetchSalesPages({ fromISO, toISO })).map(mapSale),
  });
}

/** Busca direta (sem cache) das vendas de um intervalo — usada na importação,
 * que precisa do retrato mais fresco possível só das datas da planilha. */
export async function fetchSalesInRange(fromISO: string, toISO: string) {
  return (await fetchSalesPages({ fromISO, toISO })).map(mapSale);
}

/** Same date-ranged fetch as useCurrentMonthSales(), for an arbitrary
 * [fromISO, toISO] window instead of always "this calendar month" — for a
 * caller that needs actual item-level sales (not just the aggregated
 * mobile_category_totals() rows) but only within a bounded window it
 * already knows, e.g. Tela Início's card do campeão, which needs day-by-day
 * detail (computeChampionStars) for just the day or the reference month
 * currently selected, never the store's full history. */
export function useSalesInRange(fromISO: string, toISO: string, enabled = true) {
  return useQuery({
    queryKey: ['sales', 'range', fromISO, toISO],
    enabled,
    queryFn: async () => (await fetchSalesPages({ fromISO, toISO })).map(mapSale),
  });
}

/** Vendas só do período coberto pelas dinâmicas informadas (menor início →
 * maior fim). Todo cálculo de dinâmica (progresso, ranking, vendas) já ignora
 * venda fora do próprio período, então o resultado é idêntico ao de usar o
 * histórico inteiro — sem baixar dezenas de milhares de linhas só pra isso.
 * `undefined` = dinâmicas ainda carregando OU vendas ainda a caminho; `[]` =
 * há dinâmicas carregadas mas nenhuma tem período (nada a buscar). */
export function useSalesForDynamics(dynamics: Pick<Dynamic, 'dataInicio' | 'dataFim'>[] | undefined) {
  const span = useMemo(() => (dynamics ? dynamicsDateSpan(dynamics) : null), [dynamics]);
  const { data } = useSalesInRange(span?.from ?? '', span?.to ?? '', span !== null);
  if (!dynamics) return undefined;
  return span ? data : [];
}

/** Per-(matricula, categoria) totals for a date range, from the
 * `mobile_category_totals()` RPC (supabase/migrations/0060) — the mobile
 * category/ranking/Mercadoria Geral screens use this instead of `useSales()`
 * so a phone never downloads item-level sales just to show aggregate totals.
 * `categoria` covers DERM/GEN/MP/MER/LEVMEL/CHIP/ALL; convert the rows into
 * ranked rows with `summaryFromCategoryTotals()` (src/lib/business/summary.ts).
 * Item-level detail (Lista de Vendas) is untouched — it keeps using
 * `useSalesDetailList`/`useSales()` behind its own opt-in unlock. */
export function useMobileCategoryTotals(fromISO: string, toISO: string, enabled = true) {
  return useQuery({
    queryKey: ['mobile_category_totals', fromISO, toISO],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mobile_category_totals', { from_iso: fromISO, to_iso: toISO });
      if (error) throw error;
      return (data ?? []).map(
        (row): CategoryTotalRow => ({
          matricula: row.matricula,
          categoria: row.categoria,
          valorTotal: Number(row.valor_total),
          itensTotal: Number(row.itens_total),
        }),
      );
    },
  });
}

/** History panel for Importar Vendas — every spreadsheet ever uploaded for
 * this store, newest first. RLS already scopes rows to the caller's store. */
export function useSalesImports() {
  return useQuery({
    queryKey: ['sales_imports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_imports')
        .select('id, file_name, row_count, duplicate_count, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

/** Quando a última planilha de vendas foi carregada (`created_at` da
 * importação mais recente) — mostrado na Tela Inicial como "Última
 * atualização". Busca só 1 linha, não o histórico inteiro de importações. A
 * chave começa com 'sales_imports', então o invalidateQueries que a tela de
 * Importar já faz ao concluir também atualiza este valor. Só o ADM enxerga
 * `sales_imports` (RLS); para outros perfis volta `null`. */
export function useLastSalesImport() {
  return useQuery({
    queryKey: ['sales_imports', 'last'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_imports')
        .select('created_at')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data?.created_at ?? null;
    },
  });
}

/** Retratos do acumulado de vendas de UM dia, um por planilha importada (tabela
 * sales_timeline_points, migration 0118) — alimentam a timeline da Tela
 * Inicial. Qualquer membro da loja lê (mesma regra de `sales`). */
export function useSalesTimelinePoints(dateISO: string, enabled = true) {
  return useQuery({
    queryKey: ['sales_timeline', dateISO],
    enabled,
    queryFn: async (): Promise<TimelinePoint[]> => {
      const { data, error } = await supabase
        .from('sales_timeline_points')
        .select('id, captured_at, totals')
        .eq('data_iso', dateISO)
        .order('captured_at', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        capturedAt: r.captured_at,
        totals: (r.totals ?? {}) as TimelinePoint['totals'],
      }));
    },
  });
}

/** All DSM records for the store — every row is a colaborador+dia+quantidade
 * conversion count, always summed together (never replaced by a later
 * import, see 0087_dsm_records.sql). Small table (one row per colaborador
 * per day with any conversion), so fetched whole like useCollaborators. */
export function useDsmRecords() {
  return useQuery({
    queryKey: ['dsm_records'],
    queryFn: async () => {
      const { data, error } = await supabase.from('dsm_records').select('id, collaborator_id, data, quantidade');
      if (error) throw error;
      return data.map(mapDsmRecord);
    },
  });
}

/** History panel for the DSM import (planilha/imagem) — mirrors
 * useSalesImports. */
export function useDsmImports() {
  return useQuery({
    queryKey: ['dsm_imports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dsm_imports')
        .select('id, origem, file_name, row_count, duplicate_count, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

/** Atendimentos (UVC) de toda a loja — um registro por colaborador/dia,
 * sempre o valor mais recente importado pra aquele dia (substitui, nunca
 * soma — ver migration 0103). Pequena o bastante (mesma ordem de grandeza
 * de useDsmRecords) pra buscar inteira, igual useCollaborators. */
export function useClientServiceRecords() {
  return useQuery({
    queryKey: ['client_service_records'],
    queryFn: async () => {
      const { data, error } = await supabase.from('client_service_records').select('id, collaborator_id, data, atendimentos');
      if (error) throw error;
      return data.map(mapClientServiceRecord);
    },
  });
}

/** Histórico do import de "Vendas por Clientes" — mirrors useDsmImports. */
export function useClientServiceImports() {
  return useQuery({
    queryKey: ['client_service_imports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('client_service_imports')
        .select('id, file_name, row_count, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

/** Numerador do UVC — itens vendidos por matrícula/dia, lido direto de
 * `sales_category_totals_daily` (categoria='ALL', migration 0094) — a mesma
 * tabela-rollup que mobile_category_totals() já usa, aqui mantida em
 * granularidade por dia (sem somar o período inteiro) porque o Modo Geral
 * precisa calcular a MÉDIA das razões diárias, não só a razão dos totais
 * (ver computeUvcSummary em lib/business/uvc.ts). RLS da própria tabela já
 * restringe por store_id, igual `sales` — sem RPC nova. */
export function useDailyItemsSoldByCollaborator(desde: string, ate: string, enabled = true) {
  return useQuery({
    queryKey: ['sales_category_totals_daily_itens', desde, ate],
    enabled,
    queryFn: async (): Promise<DailyItensRow[]> => {
      const { data, error } = await supabase
        .from('sales_category_totals_daily')
        .select('matricula, data_iso, itens_total')
        .eq('categoria', 'ALL')
        .gte('data_iso', desde)
        .lte('data_iso', ate);
      if (error) throw error;
      return (data ?? []).map((row) => ({ matricula: row.matricula, dataISO: row.data_iso, itensTotal: Number(row.itens_total) }));
    },
  });
}

/** REGRA 2 archived-months report — reads the aggregates written by the
 * `archive_old_sales` Postgres function (supabase/migrations/0034_archive_old_sales_cron.sql),
 * scheduled daily via pg_cron, for months whose raw sales rows were already
 * deleted after passing the 3-month retention window. */
export function useSalesArchiveCategories() {
  return useQuery({
    queryKey: ['sales_archive_categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_archive_categories')
        .select('*')
        .order('year_month', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useSalesArchiveCollaborators() {
  return useQuery({
    queryKey: ['sales_archive_collaborators'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_archive_collaborators')
        .select('*')
        .order('year_month', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: async () => {
      const { data, error } = await supabase.from('goals').select('*');
      if (error) throw error;
      const byCategory = {} as Record<GoalCategoryKey, Goal | undefined>;
      data.forEach((row) => {
        const goal = mapGoal(row);
        byCategory[goal.categoria] = goal;
      });
      return byCategory;
    },
  });
}

/** icon_url by function_key, for the whole store — used by <FunctionIcon>
 * to look up a custom override before falling back to the built-in icon. */
export function useFunctionIcons() {
  return useQuery({
    queryKey: ['function_icons'],
    queryFn: async () => {
      const { data, error } = await supabase.from('function_icons').select('*');
      if (error) throw error;
      const byKey: Record<string, string | undefined> = {};
      data.forEach((row) => {
        if (row.icon_url) byKey[row.function_key] = row.icon_url;
      });
      return byKey;
    },
  });
}

/** Store-chosen display-name overrides for the 6 fixed categories (DERM/
 * GEN/MP/MER/LEVMEL/CHIP), by category key — missing keys mean "use the
 * built-in default label" (see src/lib/business/categoryLabels.ts). */
export function useCategoryLabels() {
  return useQuery({
    queryKey: ['category_labels'],
    queryFn: async () => {
      const { data, error } = await supabase.from('category_labels').select('*');
      if (error) throw error;
      const byKey: Record<string, string> = {};
      data.forEach((row) => {
        byKey[row.category_key] = row.label;
      });
      return byKey;
    },
  });
}

/** Store-chosen extra header names recognized per import field (data/
 * matricula/vendedor/codigo/produto/qtd/valor), on top of the built-in
 * defaults — missing fields mean "use only the built-in defaults" (see
 * src/lib/business/importMapping.ts). */
export function useImportFieldOverrides() {
  return useQuery({
    queryKey: ['import_field_overrides'],
    queryFn: async () => {
      const { data, error } = await supabase.from('import_field_overrides').select('*');
      if (error) throw error;
      const byField: Record<string, string[]> = {};
      data.forEach((row) => {
        byField[row.field] = row.terms;
      });
      return byField;
    },
  });
}

/** All commission rates by category, as an array per category (sorted by
 * slot) — Marcas Exclusivas can hold up to 3 independent rates, Dermo/
 * Genéricos hold at most 1 (slot 1). A category with nothing configured
 * yet returns an empty array. */
export function useCommissionRates() {
  return useQuery({
    queryKey: ['commission_rates'],
    queryFn: async () => {
      const { data, error } = await supabase.from('commission_rates').select('*').order('slot');
      if (error) throw error;
      const byCategory: Record<CommissionRate['categoria'], CommissionRate[]> = { MER: [], DERM: [], GEN: [], MP: [] };
      data.forEach((row) => {
        const rate = mapCommissionRate(row);
        byCategory[rate.categoria].push(rate);
      });
      return byCategory;
    },
  });
}

export interface ConquistaCardTemplateRow extends ConquistaCardTemplate {
  isDefault: boolean;
}

/** Admin-created Galeria de Conquistas card templates (background art +
 * mask zone geometry), store-scoped. Empty when the admin hasn't created
 * any yet — ConquistaCard then falls back to the built-in Hiteck template. */
export function useConquistaCardTemplates() {
  return useQuery({
    queryKey: ['conquista_card_templates'],
    queryFn: async (): Promise<ConquistaCardTemplateRow[]> => {
      const { data, error } = await supabase.from('conquista_card_templates').select('*').order('created_at');
      if (error) throw error;
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        backgroundUrl: row.background_url,
        logoUrl: row.logo_url,
        logoScale: row.logo_scale ?? undefined,
        mostrarLogo: row.mostrar_logo,
        textFontFamily: row.text_font_family ?? undefined,
        foto: row.foto as unknown as CardZone,
        logo: row.logo as unknown as CardZone,
        texto: row.texto ? (row.texto as unknown as CardZone) : undefined,
        textLayers: row.text_layers ? (row.text_layers as unknown as CardTextLayer[]) : undefined,
        isDefault: row.is_default,
      }));
    },
  });
}

export function useStoreSettings() {
  return useQuery({
    queryKey: ['store_settings'],
    queryFn: async () => {
      const { data, error } = await supabase.from('store_settings').select('*').single();
      if (error) throw error;
      return data;
    },
  });
}

export function useStore() {
  return useQuery({
    queryKey: ['store'],
    queryFn: async () => {
      const { data, error } = await supabase.from('stores').select('*').single();
      if (error) throw error;
      return data;
    },
  });
}

export function useSpecialLists() {
  return useQuery({
    queryKey: ['special_lists'],
    queryFn: async () => {
      const { data, error } = await supabase.from('special_lists').select('*');
      if (error) throw error;
      const levmel: SpecialListItem[] = [];
      const chip: SpecialListItem[] = [];
      data.forEach((row) => {
        (row.tipo === 'levmel' ? levmel : chip).push(mapSpecialListItem(row));
      });
      return { levmel, chip };
    },
  });
}

/** Set of collaborator_ids that already have a login (a profiles row), so
 * the UI can offer "grant access" only where it isn't redundant. */
export function useCollaboratorsWithLogin() {
  return useQuery({
    queryKey: ['profiles_with_login'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('collaborator_id').not('collaborator_id', 'is', null);
      if (error) throw error;
      return new Set(data.map((r) => r.collaborator_id as string));
    },
  });
}

/** Recent notifications for the current viewer. `audience` picks which feed:
 * 'collaborator' is the signed-in collaborator's own notifications (sales/
 * import alerts, birthdays, etc.); 'admin' is the ADM-only feed (password
 * reset requests from the mobile app, client error reports — see
 * notifications.audience, migration 0053). RLS still scopes each to what
 * that viewer is actually allowed to see; the explicit `.eq('audience', …)`
 * filter here is what keeps an ADM's bell from also pulling in every
 * collaborator's own sale/import notifications the way it used to (RLS
 * alone lets an admin SELECT all of them by design, for other admin
 * screens — this query just doesn't ask for that here). A plain
 * 30-most-recent feed is enough for a first version; this isn't a screen
 * anyone scrolls through history on. */
export function useNotifications(audience: 'admin' | 'collaborator') {
  return useQuery({
    queryKey: ['notifications', audience],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('audience', audience)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    // Short polling instead of a realtime subscription: the dispatch cron
    // only ever adds rows every few minutes at most, so a subscription
    // would be a permanent open connection for an event this infrequent.
    refetchInterval: 60_000,
  });
}

/** ADM-only: pending "solicitar nova senha" requests from collaborators
 * (see password_requests, migration 0045) — shown as a badge/list in the
 * mobile admin shell so the ADM knows who's waiting for a new senha. Short
 * polling for the same reason as useNotifications above: infrequent event,
 * not worth a realtime subscription. */
export function usePendingPasswordRequests() {
  return useQuery({
    queryKey: ['password_requests', 'pendente'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('password_requests')
        .select('*')
        .eq('status', 'pendente')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
  });
}

/** Collaborator-only: their own most recent password_requests row, if any —
 * used to show "solicitação enviada" instead of letting them fire off a new
 * one every time they open Configurações while one is still pendente. */
export function useMyPasswordRequest() {
  return useQuery({
    queryKey: ['password_requests', 'mine'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('password_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** ADM-only: every notification_schedules row for the store, used by the
 * Configurações screen to list/create/edit the automatic dispatch times. */
export function useNotificationSchedules() {
  return useQuery({
    queryKey: ['notification_schedules'],
    queryFn: async () => {
      const { data, error } = await supabase.from('notification_schedules').select('*').order('hora');
      if (error) throw error;
      return data;
    },
  });
}

// PostgREST caps a single request at 1000 rows — same truncation bug fixed
// for `sales` and `products` (see their comments), but `catalog` itself was
// never migrated: a store whose catalog crosses 1000 rows (multilojas
// propagation + Substâncias auto-scan + manual reclassification all insert
// into it) silently gets only the first 1000 rows back, ordered by `nome` —
// any row alphabetically past that cutoff (including a product an ADM just
// reclassified in Auditoria) is invisible to classifyProductTier, so it
// re-appears as "pendente" forever, on every refresh, no matter how many
// times it's approved. Real production incident: caught when a store's
// catalog reached 1078 rows and "Aplicar aos selecionados" in Auditoria
// stopped visibly working (the inserts were landing fine — verified via
// direct SQL — only the client's `catalog` read was truncated).
const CATALOG_PAGE_SIZE = 1000;
const CATALOG_MAX_PAGES = 500;

/** Pages through `catalog` via keyset (cursor) pagination on `id` — same
 * approach as fetchProductsPages, for the same reason: `id` is already
 * uniquely indexed and needs no per-page collation work, so alphabetical
 * order (which nothing downstream actually depends on ordering server-side
 * for) is left to whatever consumer needs it, instead of asking Postgres to
 * sort+paginate by `nome`. */
async function fetchCatalogPages() {
  const pages: Tables<'catalog'>[][] = [];
  let cursor: string | null = null;
  for (let iteration = 0; iteration < CATALOG_MAX_PAGES; iteration++) {
    let query = supabase.from('catalog').select('*').order('id', { ascending: true }).limit(CATALOG_PAGE_SIZE);
    if (cursor) query = query.gt('id', cursor);
    // eslint-disable-next-line no-await-in-loop
    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;
    pages.push(data);
    if (data.length < CATALOG_PAGE_SIZE) break;
    cursor = data[data.length - 1].id;
  }
  return pages.flat();
}

export function useCatalog() {
  return useQuery({
    queryKey: ['catalog'],
    queryFn: async () => {
      const data = await fetchCatalogPages();
      data.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id));
      return data;
    },
  });
}

/** Data/hora da última cópia automática noturna do banco (migration 0117,
 * public.ultimo_backup_automatico — só o ADM recebe valor). Null = ainda não rodou. */
export function useLastAutoBackup() {
  return useQuery({
    queryKey: ['ultimo_backup_automatico'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('ultimo_backup_automatico');
      if (error) throw error;
      return (data as string | null) ?? null;
    },
    staleTime: 10 * 60 * 1000,
  });
}

/** Histórico de reclassificações (aba Produtos > Reclassificados) — as 1000
 * mais recentes (limite do PostgREST por requisição, o bastante para a tela e
 * para servir de exemplo às sugestões por parecidos). Só ADM lê (RLS). */
export function useCatalogReclassifications() {
  return useQuery({
    queryKey: ['catalog_reclassifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('catalog_reclassifications')
        .select('*')
        .order('created_at', { ascending: false })
        .range(0, 999);
      if (error) throw error;
      return data;
    },
  });
}

/** Biblioteca compartilhada por modelo_catalogo (PLANO B/MONITORAMENTO DE
 * LOJAS) — sugestões de classificação vindas de outras lojas do mesmo
 * grupo, usadas em Auditoria > Pendentes. RLS já restringe ao próprio
 * grupo (catalog_shared_library_select), então não há filtro extra aqui;
 * `enabled` só evita a consulta para lojas sem modelo_catalogo, que nunca
 * teriam linha nenhuma mesmo. `codigo` incluído a partir de 2026-11-01
 * (pedido explícito do usuário) — mesma sugestão do grupo, agora também
 * usada pra sugerir código em Produtos > Catálogo quando a loja já tem o
 * produto cadastrado mas sem código (ver useSharedLibraryCodigoSuggestions). */
export function useCatalogSharedLibrary(modeloCatalogo: string | null | undefined) {
  return useQuery({
    queryKey: ['catalog_shared_library', modeloCatalogo],
    queryFn: async () => {
      const { data, error } = await supabase.from('catalog_shared_library').select('nome_normalizado, categoria, codigo');
      if (error) throw error;
      return data;
    },
    enabled: !!modeloCatalogo,
  });
}

// PostgREST caps a single request at 1000 rows — same truncation bug as
// useSales had (see its comment above) but for the keyword-based product
// classification list, which has grown past that cap too.
const PRODUCTS_PAGE_SIZE = 1000;
const PRODUCTS_MAX_PAGES = 500;

/** Pages through `products` via keyset (cursor) pagination on `id`, same
 * reasoning as fetchSalesPages above: this used to fetch every page's
 * `.range()` (OFFSET) in parallel ordered by `nome`, so the deepest page
 * cost Postgres a walk-and-discard proportional to its offset — fine while
 * the catalog was small, but the cost grows with it, same trap sales was in
 * before its own keyset migration. `id` is used as the cursor (not `nome`)
 * because it's already uniquely indexed and needs no per-page collation
 * work; the alphabetical order the "Classificados" screen depends on is
 * applied client-side once, after every row is in, instead of asking
 * Postgres to sort+paginate it. */
async function fetchProductsPages() {
  const pages: ProductRow[][] = [];
  let cursor: string | null = null;
  for (let iteration = 0; iteration < PRODUCTS_MAX_PAGES; iteration++) {
    let query = supabase.from('products').select('*').order('id', { ascending: true }).limit(PRODUCTS_PAGE_SIZE);
    if (cursor) query = query.gt('id', cursor);
    // eslint-disable-next-line no-await-in-loop
    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;
    pages.push(data);
    if (data.length < PRODUCTS_PAGE_SIZE) break;
    cursor = data[data.length - 1].id;
  }
  return pages.flat();
}

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const data = await fetchProductsPages();
      data.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id));
      return data;
    },
  });
}

export function useBrandKeywords() {
  return useQuery({
    queryKey: ['brand_keywords'],
    queryFn: async () => {
      const { data, error } = await supabase.from('brand_keywords').select('*').order('palavra');
      if (error) throw error;
      return data;
    },
  });
}

export function useExclusiveBrands() {
  return useQuery({
    queryKey: ['exclusive_brands'],
    queryFn: async () => {
      const { data, error } = await supabase.from('exclusive_brands').select('*').order('palavra');
      if (error) throw error;
      return data;
    },
  });
}

/** Genéricos-only "Substâncias" list (ProdutosPage) — single-column keyword
 * source for the manual "Aplicar/Escanear" scan, kept separate from the
 * general Tier 2/3 keyword tables since it never feeds the classification
 * engine directly (see matchesGenericSubstance). */
export function useGenericSubstances() {
  return useQuery({
    queryKey: ['generic_substances'],
    queryFn: async () => {
      const { data, error } = await supabase.from('generic_substances').select('*').order('nome');
      if (error) throw error;
      return data;
    },
  });
}

/** Partnership category types (BIOSINTÉTICA is the first/only one today) —
 * small table, always fetched whole for the store. Pages resolve the one
 * they need by `chave` (e.g. 'biosintetica'). */
export function useCategoryTypes() {
  return useQuery({
    queryKey: ['category_types'],
    queryFn: async () => {
      const { data, error } = await supabase.from('category_types').select('*').order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

/** ADM-created generic categories (Gerenciar Categorias) that opted into
 * Conquistas/Card do Campeão estrelinhas by configuring a `conquista_tiers`
 * ladder — each one paired with the union of its own bio_groups keyword
 * lists (the same table Biosintética uses to classify sales), so a sale
 * counts toward it exactly like LEVMEL/CHIP special lists (see
 * matchesSpecialList in summary.ts). Biosintética itself (sistema = true)
 * is always excluded here — it's an isolated category with its own
 * meta1/2/3 achievement system (Gerenciar Pontos), never part of
 * Conquistas/Champion stars. */
export function useGenericConquistaConfigs() {
  const { data: categoryTypes } = useCategoryTypes();
  const eligible = (categoryTypes ?? []).filter((c) => !c.sistema && c.ativo && c.conquista_tiers && c.conquista_tiers.length > 0);
  const ids = eligible.map((c) => c.id).sort();
  return useQuery({
    queryKey: ['generic_conquista_configs', ids.join(',')],
    queryFn: async (): Promise<GenericConquistaConfig[]> => {
      if (ids.length === 0) return [];
      const { data, error } = await supabase.from('bio_groups').select('*').in('category_type_id', ids);
      if (error) throw error;
      return eligible.map((c) => ({
        chave: c.chave,
        nome: c.nome,
        tiers: c.conquista_tiers as number[],
        keywords: data.filter((g) => g.category_type_id === c.id).map((g) => ({ nome: g.nome, palavras: g.palavras })),
      }));
    },
    enabled: !!categoryTypes,
  });
}

/** Scoped by `categoryTypeId` so each partnership category has its own
 * independent goal set — BIOSINTÉTICA's bio_group_goals rows today, another
 * category's tomorrow. `undefined` while the category type isn't resolved
 * yet keeps this disabled rather than fetching everyone's rows. */
export function useBioGroupGoals(categoryTypeId: string | undefined) {
  return useQuery({
    queryKey: ['bio_group_goals', categoryTypeId],
    queryFn: async () => {
      const { data, error } = await supabase.from('bio_group_goals').select('*').eq('category_type_id', categoryTypeId!);
      if (error) throw error;
      const byGroup = {} as Record<BioGroupKey, BioGroupGoal | undefined>;
      data.forEach((row) => {
        const goal = mapBioGroupGoal(row);
        byGroup[goal.grupo] = goal;
      });
      return byGroup;
    },
    enabled: !!categoryTypeId,
  });
}

/** Scoped by `categoryTypeId` — see useBioGroupGoals above. */
export function useBioGroups(categoryTypeId: string | undefined) {
  return useQuery({
    queryKey: ['bio_groups', categoryTypeId],
    queryFn: async () => {
      const { data, error } = await supabase.from('bio_groups').select('*').eq('category_type_id', categoryTypeId!).order('nome');
      if (error) throw error;
      return data;
    },
    enabled: !!categoryTypeId,
  });
}

/** Raw special_lists rows (with ids), for the Configurações admin screen —
 * as opposed to useSpecialLists()'s grouped {levmel, chip} shape used by
 * the business-logic layer. */
export function useSpecialListRows() {
  return useQuery({
    queryKey: ['special_lists_rows'],
    queryFn: async () => {
      const { data, error } = await supabase.from('special_lists').select('*').order('nome');
      if (error) throw error;
      return data;
    },
  });
}

export function useDynamics() {
  return useQuery({
    queryKey: ['dynamics'],
    queryFn: async () => {
      const { data, error } = await supabase.from('dynamics').select('*').order('data_inicio', { ascending: false });
      if (error) throw error;
      return data.map(mapDynamic);
    },
  });
}

/** Balões de ajuda (função Tutoriais) — conteúdo global, o mesmo para
 * qualquer loja, então sem filtro de store_id (a tabela não tem essa
 * coluna). Retorna um mapa chave→texto pronto para lookup por componente. */
export function useHelpTips() {
  return useQuery({
    queryKey: ['help_tips'],
    queryFn: async () => {
      const { data, error } = await supabase.from('help_tips').select('*').eq('ativo', true);
      if (error) throw error;
      return Object.fromEntries(data.map((t) => [t.chave, t.texto])) as Record<string, string>;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Central de Tutoriais — conteúdo global (sem store_id), igual à
 * `useHelpTips` acima. */
export function useTutorials() {
  return useQuery({
    queryKey: ['tutorials'],
    queryFn: async () => {
      const { data, error } = await supabase.from('tutorials').select('*').eq('ativo', true).order('grupo').order('ordem');
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Progresso de tutoriais do usuário logado — RLS já restringe a
 * `profile_id = auth.uid()`, então não precisa filtro explícito aqui. */
export function useTutorialProgress() {
  return useQuery({
    queryKey: ['tutorial_progress'],
    queryFn: async () => {
      const { data, error } = await supabase.from('tutorial_progress').select('*');
      if (error) throw error;
      return data;
    },
  });
}

/** Acesso Construtor (Fase 2) — true só para a allow-list `platform_builders`
 * (hoje, só o dono da plataforma). Controla se a seção aparece na Área de
 * Suporte e se a tela de seleção de loja é oferecida quando o usuário está
 * autenticado mas ainda sem profile — nunca confie só nisso pra proteger
 * dado nenhum, é a RPC (security definer) quem decide de verdade. */
export function useIsPlatformBuilder(enabled = true) {
  return useQuery({
    queryKey: ['is_platform_builder'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_platform_builder');
      if (error) throw error;
      return data;
    },
    enabled,
  });
}

/** Lista de lojas que o Construtor pode escolher para entrar — a RPC em si
 * já barra qualquer chamador que não esteja em platform_builders (retorna
 * vazio), então não precisa de guarda extra aqui. */
export function useStoresForBuilder(enabled = true) {
  return useQuery({
    queryKey: ['stores_for_builder'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_stores_for_builder');
      if (error) throw error;
      return data;
    },
    enabled,
  });
}

/** Produtos distintos (produto + codigo) entre as vendas da loja, sem o
 * detalhe de cada venda — migration 0102, resposta à cota de banda do
 * Supabase estourada. `classifyProductTier()` depende só de (produto,
 * codigo), então rodar sobre pares distintos dá o resultado idêntico a
 * rodar sobre cada venda e descartar duplicatas depois, sem baixar
 * dezenas de milhares de linhas só pra calcular um contador. */
export function useDistinctProductsInSales(enabled = true) {
  return useQuery({
    queryKey: ['distinct_products_in_sales'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('distinct_products_in_sales');
      if (error) throw error;
      return data;
    },
    enabled,
  });
}

/** Última data de venda por matrícula — migration 0102, mesma razão da
 * query acima: ColaboradoresPage só precisa desse resumo pra mostrar
 * "última venda em X" por colaborador, não do histórico de vendas inteiro. */
export function useLastSaleDateByCollaborator(enabled = true) {
  return useQuery({
    queryKey: ['last_sale_date_by_collaborator'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('last_sale_date_by_collaborator');
      if (error) throw error;
      return data;
    },
    enabled,
  });
}

/** Ciclo de uso mais recente da própria loja (migration 0100) — alimenta o
 * ícone de contagem na Tela Inicial e o aviso de bloqueio no AppShell.
 * RLS já restringe a `store_id = current_store_id()`, então não precisa
 * filtro explícito aqui; `null` quando a loja nunca teve nenhum ciclo
 * cadastrado (nunca é tratado como bloqueado nesse caso). */
export function useStoreBillingCycle() {
  return useQuery({
    queryKey: ['store_billing_cycle'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('store_billing_cycles')
        .select('cycle_type, started_at, ends_at')
        .order('ends_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Ciclo de uso de todas as lojas, para a tela cross-loja do ADM CONSTRUTOR
 * (/construtor) — a RPC em si já barra qualquer chamador que não esteja em
 * platform_builders (retorna vazio), mesma garantia de list_stores_for_builder. */
export function useStoresBillingForBuilder(enabled = true) {
  return useQuery({
    queryKey: ['stores_billing_for_builder'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_stores_billing_for_builder');
      if (error) throw error;
      return data;
    },
    enabled,
  });
}

/** On-demand row count for the "Excluir dados" danger zone (ADM >
 * Configurações) — a plain async lookup rather than a cached query hook,
 * since it's only ever used right before a destructive action to show
 * "N registros serão excluídos" and shouldn't linger in the query cache. */
export async function countRowsInRange(table: BulkDeletableTable, dateColumn?: string, from?: string, to?: string): Promise<number> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (supabase.from(table) as any).select('id', { count: 'exact', head: true });
  if (dateColumn && from) query = query.gte(dateColumn, from);
  if (dateColumn && to) query = query.lte(dateColumn, to);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}
