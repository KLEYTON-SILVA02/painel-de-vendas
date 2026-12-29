import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Call {
  table: string;
  op: string;
  payload?: unknown;
  ids?: string[];
  options?: unknown;
}
const calls: Call[] = [];
let failSalesUpdate = false;
let storeModelo: string | null = null;

vi.mock('./supabase', () => {
  function from(table: string) {
    const state: Call = { table, op: 'select' };
    const result = (): { data: unknown; error: unknown } => {
      if (table === 'sales' && state.op === 'update' && failSalesUpdate) return { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } };
      return { data: null, error: null };
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const b: any = {
      select: () => b,
      update: (payload: unknown) => ((state.op = 'update'), (state.payload = payload), b),
      insert: (payload: unknown) => ((state.op = 'insert'), (state.payload = payload), b),
      upsert: (payload: unknown, options: unknown) => ((state.op = 'upsert'), (state.payload = payload), (state.options = options), b),
      in: (_col: string, ids: string[]) => ((state.ids = ids), b),
      eq: () => b,
      is: () => b,
      single: () => Promise.resolve({ data: { modelo_catalogo: storeModelo }, error: null }),
      // aguardar o builder = executar o pedido
      then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => {
        calls.push({ ...state });
        return Promise.resolve(result()).then(res, rej);
      },
    };
    return b;
  }
  return { supabase: { from } };
});

import { reclassifyProdutosRun } from './mutations';

const STORE = 'loja-1';
const sale = (id: string, produto: string, grupo = 'MER', codigo: string | null = null) => ({ id, produto, grupo, codigo, dataISO: '2026-12-01' });
let qc: QueryClient;

/** Na tela real a consulta ['catalog'] já existe (useCatalog) e relê o banco ao ser atualizada:
 * aqui ela começa com a lista VELHA (vazia) e a releitura devolve `rows`, o que o banco tem agora. */
function withFreshCatalog(rows: { id: string; nome: string; codigo?: string | null; categoria?: string | null }[]) {
  qc.setQueryDefaults(['catalog'], { queryFn: async () => rows });
  qc.setQueryData(['catalog'], []);
}

beforeEach(() => {
  calls.length = 0;
  failSalesUpdate = false;
  storeModelo = null;
  qc = new QueryClient();
});

describe('reclassifyProdutosRun', () => {
  it('grava vendas ANTES do catálogo, em poucos pedidos (não um por produto)', async () => {
    withFreshCatalog([]);
    const nomes = Array.from({ length: 60 }, (_, i) => `PRODUTO ${i}`);
    const sales = nomes.flatMap((n, i) => [sale(`a${i}`, n), sale(`b${i}`, n)]);
    const n = await reclassifyProdutosRun(qc, STORE, { produtos: nomes, categoria: 'DERM', catalog: [], sales });
    expect(n).toBe(120);
    const ops = calls.map((c) => `${c.table}:${c.op}`);
    expect(ops.indexOf('catalog:insert')).toBeGreaterThan(ops.lastIndexOf('sales:update'));
    // 120 vendas → 2 lotes de 100/20; 60 novos → 2 inserts (50 + 10). Nada de 1 pedido por produto.
    expect(calls.filter((c) => c.table === 'sales' && c.op === 'update')).toHaveLength(2);
    const inserts = calls.filter((c) => c.table === 'catalog' && c.op === 'insert');
    expect(inserts.map((c) => (c.payload as unknown[]).length)).toEqual([50, 10]);
    expect(calls.length).toBeLessThan(10);
  });

  it('lista de ids no endereço nunca passa de 100 (evita pedido grande demais)', async () => {
    withFreshCatalog([]);
    const sales = Array.from({ length: 250 }, (_, i) => sale(`id${i}`, 'PRODUTO GRANDE'));
    await reclassifyProdutosRun(qc, STORE, { produtos: ['PRODUTO GRANDE'], categoria: 'GEN', catalog: [], sales });
    const tamanhos = calls.filter((c) => c.table === 'sales').map((c) => c.ids!.length);
    expect(tamanhos.sort((a, b) => b - a)).toEqual([100, 100, 50]);
  });

  it('usa o catálogo FRESCO: produto que já entrou antes não é inserido de novo (sem duplicata)', async () => {
    // a tela ainda tinha catálogo velho (vazio), mas o banco já tem o produto
    withFreshCatalog([{ id: 'c1', nome: 'Dipirona 500mg', codigo: null, categoria: 'GEN' }]);
    await reclassifyProdutosRun(qc, STORE, { produtos: ['DIPIRONA 500MG'], categoria: 'DERM', catalog: [], sales: [sale('s1', 'DIPIRONA 500MG')] });
    expect(calls.some((c) => c.table === 'catalog' && c.op === 'insert')).toBe(false);
    const upd = calls.find((c) => c.table === 'catalog' && c.op === 'update')!;
    expect(upd.payload).toEqual({ categoria: 'DERM' });
    expect(upd.ids).toEqual(['c1']);
  });

  it('cópias antigas do mesmo produto com categorias diferentes: todas passam para a escolhida', async () => {
    withFreshCatalog([
      { id: 'c1', nome: 'SERUM X', codigo: null, categoria: 'GEN' },
      { id: 'c2', nome: 'serum x', codigo: null, categoria: 'DERM' },
      { id: 'c3', nome: 'Serum X', codigo: null, categoria: 'MER' },
    ]);
    await reclassifyProdutosRun(qc, STORE, { produtos: ['SERUM X'], categoria: 'DERM', catalog: [], sales: [] });
    const upd = calls.find((c) => c.table === 'catalog' && c.op === 'update')!;
    expect([...upd.ids!].sort()).toEqual(['c1', 'c3']); // c2 já estava certa
  });

  it('se a gravação das vendas falha: o erro chega a quem chamou e o catálogo NÃO é tocado', async () => {
    withFreshCatalog([]);
    failSalesUpdate = true;
    await expect(
      reclassifyProdutosRun(qc, STORE, { produtos: ['PRODUTO Q'], categoria: 'MP', catalog: [], sales: [sale('s1', 'PRODUTO Q')] }),
    ).rejects.toMatchObject({ code: '57014' });
    expect(calls.some((c) => c.table === 'catalog' && (c.op === 'insert' || c.op === 'update'))).toBe(false);
  });

  it('nome em branco e repetido são ignorados; só um insert por produto', async () => {
    withFreshCatalog([]);
    await reclassifyProdutosRun(qc, STORE, { produtos: ['  ', 'ITEM A', 'item a', 'ITEM B'], categoria: 'GEN', catalog: [], sales: [] });
    const ins = calls.find((c) => c.table === 'catalog' && c.op === 'insert')!;
    expect((ins.payload as { nome: string }[]).map((r) => r.nome)).toEqual(['ITEM A', 'ITEM B']);
  });

  it('guarda o código mais frequente das vendas na linha nova do catálogo', async () => {
    withFreshCatalog([]);
    const sales = [sale('1', 'ITEM C', 'MER', '000111'), sale('2', 'ITEM C', 'MER', '000222'), sale('3', 'ITEM C', 'MER', '000111')];
    await reclassifyProdutosRun(qc, STORE, { produtos: ['ITEM C'], categoria: 'DERM', catalog: [], sales });
    const ins = calls.find((c) => c.table === 'catalog' && c.op === 'insert')!;
    expect((ins.payload as { codigo: string }[])[0].codigo).toBe('000111');
  });

  it('avisa o andamento até o total e termina em 100%', async () => {
    withFreshCatalog([]);
    const marcas: [number, number][] = [];
    await reclassifyProdutosRun(qc, STORE, {
      produtos: ['ITEM D'],
      categoria: 'DERM',
      catalog: [],
      sales: [sale('1', 'ITEM D')],
      onProgress: (f, t) => marcas.push([f, t]),
    });
    expect(marcas[0][0]).toBe(0);
    const ultimo = marcas[marcas.length - 1];
    expect(ultimo[0]).toBe(ultimo[1]);
  });

  it('loja com modelo de catálogo: biblioteca compartilhada em lotes de 20', async () => {
    withFreshCatalog([]);
    storeModelo = 'rede_x';
    const nomes = Array.from({ length: 45 }, (_, i) => `ITEM LIB ${i}`);
    await reclassifyProdutosRun(qc, STORE, { produtos: nomes, categoria: 'GEN', catalog: [], sales: [] });
    const ups = calls.filter((c) => c.table === 'catalog_shared_library' && c.op === 'upsert');
    expect(ups.map((c) => (c.payload as unknown[]).length).sort((a, b) => b - a)).toEqual([20, 20, 5]);
    expect(ups[0].options).toEqual({ onConflict: 'modelo_catalogo,nome_normalizado' });
  });

  it('registra no histórico só quando a categoria muda de verdade', async () => {
    withFreshCatalog([]);
    await reclassifyProdutosRun(qc, STORE, {
      produtos: ['IGUAL', 'MUDA'],
      categoria: 'DERM',
      catalog: [],
      sales: [sale('1', 'IGUAL', 'DERM'), sale('2', 'MUDA', 'MER')],
    });
    const h = calls.find((c) => c.table === 'catalog_reclassifications' && c.op === 'insert')!;
    expect((h.payload as { nome: string }[]).map((r) => r.nome)).toEqual(['MUDA']);
  });
});
