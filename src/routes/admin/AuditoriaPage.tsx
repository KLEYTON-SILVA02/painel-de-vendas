import { useMemo, useRef, useState } from 'react';
import { PageLoading } from '../../components/PageLoading';
import { useAuth } from '../../auth/AuthContext';
import { HelpTip } from '../../components/HelpTip';
import { ImportFileButton } from '../../components/import/ImportFileButton';
import { useCategoryLabelMap } from '../../lib/business/categoryLabels';
import { CAT_KEYS, classifyProductTier, type CategoryKey } from '../../lib/business/classification';
import { APPLY_BLOCK_TEXT, checkApply, type ApplyBlocked } from '../../lib/business/auditApply';
import { findCategoryConflicts } from '../../lib/business/categoryConflicts';
import { buildKnownProducts, buildSimilarIndex, buildUniverse, suggestSimilar, type SimilarSuggestion } from '../../lib/business/similarProducts';
import { buildClassificationInputs } from '../../lib/mappers';
import { friendlyMessage } from '../../lib/friendlyError';
import { fmtMoney } from '../../lib/format';
import { normalize } from '../../lib/business/normalize';
import { useDeleteRow, useReclassifyProdutos } from '../../lib/mutations';
import {
  useBrandKeywords,
  useCatalog,
  useCatalogReclassifications,
  useCatalogSharedLibrary,
  useCollaborators,
  useExclusiveBrands,
  useProducts,
  useSales,
  useStore,
} from '../../lib/queries';
import { VISITANTE_SETOR } from '../../lib/business/types';

type Tab = 'pendentes' | 'conferencia' | CategoryKey | 'recentes';

/** Andamento do botão "Aplicar": a tela sempre diz o que está acontecendo (antes, nada aparecia). */
type ApplyStatus =
  | { kind: 'idle' }
  | { kind: 'running'; categoria: CategoryKey; produtos: number; feitos: number; total: number }
  | { kind: 'done'; categoria: CategoryKey; aplicados: number; blocked: ApplyBlocked[] }
  | { kind: 'error'; message: string; blocked: ApplyBlocked[] };

export function AuditoriaPage() {
  const categoryLabels = useCategoryLabelMap();
  const { profile } = useAuth();
  const { data: sales } = useSales();
  const { data: collaborators } = useCollaborators();
  const { data: catalog } = useCatalog();
  const { data: products } = useProducts();
  const { data: brandKeywords } = useBrandKeywords();
  const { data: exclusiveBrands } = useExclusiveBrands();
  const { data: store } = useStore();
  const { data: sharedLibrary } = useCatalogSharedLibrary(store?.modelo_catalogo);
  const { data: reclassificacoes } = useCatalogReclassifications();
  const deleteCatalog = useDeleteRow('catalog', 'catalog');
  const reclassifyMutation = useReclassifyProdutos(profile?.store_id);

  const [tab, setTab] = useState<Tab>('pendentes');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [colab, setColab] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkCat, setBulkCat] = useState<CategoryKey>('DERM');
  const [apply, setApply] = useState<ApplyStatus>({ kind: 'idle' });
  // Trava contra clique repetido: cada clique extra gravava o mesmo produto de novo no catálogo.
  const applyingRef = useRef(false);

  // `inputs` feeds classifyProductTier() calls over the *entire* sales
  // history further down (PendentesTab) — rebuilding it, and re-running
  // that classification pass, on every render (typing a date, ticking a
  // checkbox) was real, avoidable cost once this store's sales history grew
  // into the tens of thousands.
  const inputs = useMemo(
    () => (catalog && products && brandKeywords && exclusiveBrands ? buildClassificationInputs(catalog, products, brandKeywords, exclusiveBrands) : null),
    [catalog, products, brandKeywords, exclusiveBrands],
  );
  // Produtos parecidos (palavras do nome) com os já classificados — peso maior para os
  // reclassificados. Só sugestão; ver similarProducts.ts.
  const similarIndex = useMemo(
    () => (catalog ? buildSimilarIndex(buildKnownProducts(catalog, reclassificacoes ?? [])) : null),
    [catalog, reclassificacoes],
  );
  const similarUniverso = useMemo(() => (sales ? buildUniverse(sales.map((s) => s.produto)) : null), [sales]);
  const sharedSuggestions = useMemo(() => {
    const map = new Map<string, CategoryKey>();
    (sharedLibrary ?? []).forEach((row) => map.set(row.nome_normalizado, row.categoria as CategoryKey));
    return map;
  }, [sharedLibrary]);
  const unmatchedList = useMemo(() => {
    if (!sales || !collaborators) return [];
    const knownMatriculas = new Set(collaborators.map((c) => c.matricula));
    const unmatched = new Map<string, { matricula: string; vendedor: string; vendas: number }>();
    sales.forEach((s) => {
      if (knownMatriculas.has(s.matricula)) return;
      const key = `${s.matricula}|${s.vendedor}`;
      const existing = unmatched.get(key);
      if (existing) existing.vendas += 1;
      else unmatched.set(key, { matricula: s.matricula, vendedor: s.vendedor, vendas: 1 });
    });
    return Array.from(unmatched.values()).slice(0, 25);
  }, [sales, collaborators]);

  if (!sales || !collaborators || !catalog || !products || !brandKeywords || !exclusiveBrands || !inputs) {
    return <PageLoading />;
  }

  async function reclassify(produtoNomes: string[], categoria: CategoryKey): Promise<void> {
    if (applyingRef.current) return; // já tem uma aplicação em andamento
    const nomes = Array.from(new Set(produtoNomes));
    if (nomes.length === 0) return;
    applyingRef.current = true;

    // Código mais frequente de cada produto nas vendas (o catálogo guarda esse código).
    const porNorm = new Map(nomes.map((n) => [normalize(n), n]));
    const contagens = new Map<string, Map<string, number>>();
    for (const s of sales!) {
      const n = normalize(s.produto);
      if (!porNorm.has(n)) continue;
      const c = (s.codigo ?? '').trim();
      if (!c) continue;
      const m = contagens.get(n) ?? new Map<string, number>();
      m.set(c, (m.get(c) ?? 0) + 1);
      contagens.set(n, m);
    }
    const codigoPorProduto = new Map<string, string | null>();
    for (const nome of nomes) {
      let melhor: string | null = null;
      let max = 0;
      contagens.get(normalize(nome))?.forEach((count, c) => {
        if (count > max) {
          max = count;
          melhor = c;
        }
      });
      codigoPorProduto.set(nome, melhor);
    }

    // Antes de gravar: simula o resultado. O que não vai mesmo sair da lista (marca exclusiva,
    // código já usado por outro produto...) é separado e explicado, em vez de "não acontecer nada".
    const check = checkApply(nomes, categoria, inputs!, codigoPorProduto);
    if (check.ok.length === 0) {
      setApply({ kind: 'error', message: 'Nenhum dos produtos escolhidos pode ficar nessa categoria.', blocked: check.blocked });
      applyingRef.current = false;
      return;
    }

    setApply({ kind: 'running', categoria, produtos: check.ok.length, feitos: 0, total: 1 });
    try {
      // Also retroactively updates every already-imported sale for these products — sales.grupo
      // is written once at import time and never recomputed, so catalog alone would leave the
      // sales already in the system stuck with their old category forever.
      await reclassifyMutation.mutateAsync({
        produtos: check.ok,
        categoria,
        catalog: catalog!,
        sales: sales!,
        dateRange: { from: from || undefined, to: to || undefined },
        onProgress: (feitos, total) => setApply((prev) => (prev.kind === 'running' ? { ...prev, feitos, total } : prev)),
      });
      setSelected(new Set());
      setApply({ kind: 'done', categoria, aplicados: check.ok.length, blocked: check.blocked });
    } catch (err) {
      setApply({ kind: 'error', message: friendlyMessage(err, 'Não foi possível aplicar a categoria'), blocked: check.blocked });
    } finally {
      applyingRef.current = false;
    }
  }

  const applyBusy = apply.kind === 'running';

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex flex-wrap gap-3 mb-4 max-w-2xl">
          <div>
            <label className="block text-xs text-slate-400 mb-1">De</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Até</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Colaborador</label>
            <select value={colab} onChange={(e) => setColab(e.target.value)} className="input">
              <option value="">Todos</option>
              {collaborators.filter((c) => c.setor !== VISITANTE_SETOR).map((c) => (
                <option key={c.id} value={c.matricula}>
                  {c.apelido || c.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 flex-1">
            <button
              onClick={() => setTab('pendentes')}
              className={`w-full rounded-lg px-3 py-1.5 text-xs ${tab === 'pendentes' ? 'bg-cyan-500 text-slate-950 font-medium' : 'border border-slate-700 text-slate-300'}`}
            >
              Pendentes de Revisão
            </button>
            <button
              onClick={() => setTab('conferencia')}
              className={`w-full rounded-lg px-3 py-1.5 text-xs ${tab === 'conferencia' ? 'bg-cyan-500 text-slate-950 font-medium' : 'border border-slate-700 text-slate-300'}`}
            >
              Conferência
            </button>
            {CAT_KEYS.map((k) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`w-full rounded-lg px-3 py-1.5 text-xs ${tab === k ? 'bg-cyan-500 text-slate-950 font-medium' : 'border border-slate-700 text-slate-300'}`}
              >
                {categoryLabels[k]}
              </button>
            ))}
            <button
              onClick={() => setTab('recentes')}
              className={`w-full rounded-lg px-3 py-1.5 text-xs ${tab === 'recentes' ? 'bg-cyan-500 text-slate-950 font-medium' : 'border border-slate-700 text-slate-300'}`}
            >
              Últimos Classificados
            </button>
          </div>
          <HelpTip helpKey="auditoria.pendentes" fallback="Produtos vendidos que o sistema ainda não conseguiu classificar automaticamente — selecione um ou mais e escolha a categoria certa." />
        </div>
      </div>

      <ApplyBanner status={apply} labels={categoryLabels} onClose={() => setApply({ kind: 'idle' })} />

      {tab === 'pendentes' && (
        <PendentesTab
          sales={sales}
          from={from}
          to={to}
          colab={colab}
          inputs={inputs}
          selected={selected}
          setSelected={setSelected}
          bulkCat={bulkCat}
          setBulkCat={setBulkCat}
          reclassify={reclassify}
          busy={applyBusy}
          sharedSuggestions={sharedSuggestions}
          similarIndex={similarIndex}
          similarUniverso={similarUniverso}
        />
      )}
      {tab === 'conferencia' && (
        <ConferenciaTab sales={sales} from={from} to={to} colab={colab} inputs={inputs} reclassify={reclassify} busy={applyBusy} />
      )}
      {tab === 'recentes' && <RecentesTab catalog={catalog} />}
      {CAT_KEYS.includes(tab as CategoryKey) && (
        <CategoriaClassificadaTab catKey={tab as CategoryKey} catalog={catalog} onRemove={(id) => deleteCatalog.mutate(id)} />
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <h3 className="font-semibold mb-1 text-sm">Vendedores não reconhecidos</h3>
        <p className="text-xs text-slate-500 mb-3">
          Vendas cuja matrícula não corresponde a nenhum colaborador cadastrado. Continuam registradas, mas não
          aparecem no ranking por colaborador.
        </p>
        {unmatchedList.length === 0 ? (
          <div className="text-sm text-slate-500 py-4 text-center">Nenhum vendedor pendente.</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-1.5 pr-3">Matrícula</th>
                <th className="py-1.5 pr-3">Nome na planilha</th>
                <th className="py-1.5 pr-3">Vendas</th>
              </tr>
            </thead>
            <tbody>
              {unmatchedList.map((u) => (
                <tr key={`${u.matricula}|${u.vendedor}`} className="border-b border-slate-900">
                  <td className="py-1.5 pr-3 font-mono">{u.matricula}</td>
                  <td className="py-1.5 pr-3">{u.vendedor}</td>
                  <td className="py-1.5 pr-3 font-mono">{u.vendas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/** Faixa de status do "Aplicar": mostra andamento real (passos feitos ÷ total), o resultado
 * e — o mais importante — o que NÃO foi aplicado e por quê. */
function ApplyBanner({
  status,
  labels,
  onClose,
}: {
  status: ApplyStatus;
  labels: Record<CategoryKey, string>;
  onClose: () => void;
}) {
  if (status.kind === 'idle') return null;
  const blocked = status.kind === 'running' ? [] : status.blocked;
  const tone =
    status.kind === 'running'
      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-100'
      : status.kind === 'done'
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
        : 'border-rose-500/40 bg-rose-500/10 text-rose-100';
  const pct = status.kind === 'running' ? Math.min(100, Math.round((status.feitos / Math.max(1, status.total)) * 100)) : 0;
  return (
    <div role="status" aria-live="polite" className={`rounded-xl border px-4 py-3 text-xs ${tone}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {status.kind === 'running' && (
            <>
              <div className="font-semibold">
                ⏳ Aplicando “{labels[status.categoria]}” em {status.produtos} produto{status.produtos === 1 ? '' : 's'}…
              </div>
              <div className="mt-0.5 opacity-80">Passo {Math.min(status.feitos + 1, status.total)} de {status.total}. Não feche esta tela até terminar.</div>
            </>
          )}
          {status.kind === 'done' && (
            <div className="font-semibold">
              ✅ {status.aplicados} produto{status.aplicados === 1 ? '' : 's'} classificado{status.aplicados === 1 ? '' : 's'} como “{labels[status.categoria]}”. Eles saem da lista de pendentes.
            </div>
          )}
          {status.kind === 'error' && (
            <>
              <div className="font-semibold">⚠️ {status.message}</div>
              <div className="mt-0.5 opacity-80">O que não saiu da lista não foi concluído: dá para tentar de novo, sem risco de repetir o que já foi gravado.</div>
            </>
          )}
        </div>
        {status.kind !== 'running' && (
          <button type="button" onClick={onClose} className="shrink-0 rounded-md border border-current/30 px-2 py-0.5 opacity-80 hover:opacity-100" aria-label="Fechar aviso">
            ✕
          </button>
        )}
      </div>
      {status.kind === 'running' && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
          <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 transition-[width] duration-200" style={{ width: `${pct}%` }} />
        </div>
      )}
      {blocked.length > 0 && (
        <div className="mt-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-amber-100">
          <div className="font-semibold">
            ⚠️ {blocked.length} produto{blocked.length === 1 ? '' : 's'} não aplicado{blocked.length === 1 ? '' : 's'}:
          </div>
          <ul className="mt-1 space-y-0.5">
            {blocked.slice(0, 6).map((b) => (
              <li key={b.produto} className="truncate" title={b.produto}>
                • {b.produto} — {APPLY_BLOCK_TEXT[b.motivo]}
              </li>
            ))}
            {blocked.length > 6 && <li>… e mais {blocked.length - 6}.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function PendentesTab({
  sales,
  from,
  to,
  colab,
  inputs,
  selected,
  setSelected,
  bulkCat,
  setBulkCat,
  reclassify,
  busy,
  sharedSuggestions,
  similarIndex,
  similarUniverso,
}: {
  sales: { produto: string; codigo?: string | null; qtd: number; valor: number; dataISO: string | null; matricula: string }[];
  from: string;
  to: string;
  colab: string;
  inputs: ReturnType<typeof buildClassificationInputs>;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  bulkCat: CategoryKey;
  setBulkCat: (k: CategoryKey) => void;
  reclassify: (produtos: string[], categoria: CategoryKey) => Promise<void>;
  /** Há uma aplicação em andamento: trava botões e seletores para não gravar duas vezes. */
  busy: boolean;
  /** Biblioteca compartilhada por modelo_catalogo — sugestão vinda de outra
   * loja do mesmo grupo que já classificou esse mesmo produto. Só sugere:
   * aplicar continua sendo um clique explícito do ADM, nunca automático. */
  sharedSuggestions: Map<string, CategoryKey>;
  /** Parecidos pelas palavras do nome (inclui os reclassificados, com peso maior). */
  similarIndex: ReturnType<typeof buildSimilarIndex> | null;
  similarUniverso: ReturnType<typeof buildUniverse> | null;
}) {
  const categoryLabels = useCategoryLabelMap();
  // classifyProductTier() runs once per sale here — a full re-classification
  // pass over the store's entire history. Memoized so it only reruns when
  // the underlying data or the De/Até/Colaborador filters actually change,
  // not on every keystroke or checkbox click elsewhere on the page.
  const list = useMemo(() => {
    const unclassified = new Map<string, { produto: string; qtd: number; valor: number; ocorrencias: number }>();
    sales.forEach((s) => {
      if (from && s.dataISO && s.dataISO < from) return;
      if (to && s.dataISO && s.dataISO > to) return;
      if (colab && s.matricula !== colab) return;
      const especifico = classifyProductTier(s.produto, s.codigo, inputs, false).categoria;
      if (especifico) return;
      const existing = unclassified.get(s.produto);
      if (existing) {
        existing.qtd += s.qtd;
        existing.valor += s.valor;
        existing.ocorrencias += 1;
      } else {
        unclassified.set(s.produto, { produto: s.produto, qtd: s.qtd, valor: s.valor, ocorrencias: 1 });
      }
    });
    const todos = Array.from(unclassified.values()).sort((a, b) => b.ocorrencias - a.ocorrencias);
    // Mostra só os 80 mais frequentes (a tela fica leve); `total` diz quantos existem de verdade.
    return { itens: todos.slice(0, 80), total: todos.length };
  }, [sales, from, to, colab, inputs]);
  const itens = list.itens;
  // Só conta o que está VISÍVEL: produto marcado que saiu do filtro (De/Até/Colaborador) ou da
  // lista não entra no "Aplicar" — antes ele era gravado sem aparecer na tela.
  const selecionados = itens.filter((p) => selected.has(p.produto)).map((p) => p.produto);

  function toggle(produto: string) {
    const next = new Set(selected);
    if (next.has(produto)) next.delete(produto);
    else next.add(produto);
    setSelected(next);
  }

  const allSelected = itens.length > 0 && itens.every((p) => selected.has(p.produto));

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(itens.map((p) => p.produto)));
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
        <h3 className="font-semibold text-sm">Produtos em Mercadoria Geral por padrão (sem regra específica)</h3>
        <div className="flex items-center gap-2">
          <select value={bulkCat} onChange={(e) => setBulkCat(e.target.value as CategoryKey)} disabled={busy} className="input" style={{ width: 'auto' }}>
            {CAT_KEYS.map((k) => (
              <option key={k} value={k}>
                {categoryLabels[k]}
              </option>
            ))}
          </select>
          <ImportFileButton
            size="sm"
            className="whitespace-nowrap"
            onClick={() => void reclassify(selecionados, bulkCat)}
            disabled={selecionados.length === 0 || busy}
            title={selecionados.length === 0 ? 'Marque ao menos um produto na lista.' : `Aplicar “${categoryLabels[bulkCat]}” aos ${selecionados.length} produto(s) marcados.`}
          >
            {busy ? 'Aplicando…' : `Aplicar aos selecionados${selecionados.length > 0 ? ` (${selecionados.length})` : ''}`}
          </ImportFileButton>
        </div>
      </div>
      <p className="text-xs text-slate-500 mb-3">
        Mercadoria Geral é a categoria padrão: tudo que não bate com Dermo, Gen/Sim ou Marcas Excl. cai aqui. Marque
        um ou vários produtos e reclassifique-os — ou use o seletor rápido em cada linha. A reclassificação retroativa
        das vendas já gravadas segue o filtro De/Até acima (em branco = todo o histórico do produto). Quando a coluna
        "Sugestão do grupo" aparece preenchida, é porque outra loja com o mesmo modelo de catálogo (Minha Loja) já
        classificou esse mesmo produto — um clique aplica a mesma categoria aqui, sem esperar o Monitoramento de
        Lojas existir.
      </p>
      {list.total > itens.length && (
        <p className="text-[11px] text-slate-400 mb-2">
          Mostrando os {itens.length} mais frequentes de {list.total} pendentes — ao classificar estes, os próximos aparecem.
        </p>
      )}
      {itens.length === 0 ? (
        <div className="text-sm text-slate-500 py-4 text-center">Nenhum produto pendente de revisão neste período/filtro.</div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-800">
              <th className="py-1.5 pr-3">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} disabled={busy} title="Selecionar todos" />
              </th>
              <th className="py-1.5 pr-3">Produto</th>
              <th className="py-1.5 pr-3">Ocorrências</th>
              <th className="py-1.5 pr-3">Qtd</th>
              <th className="py-1.5 pr-3">Valor</th>
              <th className="py-1.5 pr-3">Sugestão do grupo</th>
              <th className="py-1.5 pr-3">Parecidos</th>
              <th className="py-1.5 pr-3">Reclassificar</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((p) => {
              const sugestao = sharedSuggestions.get(normalize(p.produto));
              const parecido: SimilarSuggestion | null = similarIndex ? suggestSimilar(p.produto, similarIndex, similarUniverso ?? undefined) : null;
              return (
                <tr key={p.produto} className="border-b border-slate-900">
                  <td className="py-1.5 pr-3">
                    <input type="checkbox" checked={selected.has(p.produto)} onChange={() => toggle(p.produto)} disabled={busy} />
                  </td>
                  <td className="py-1.5 pr-3">{p.produto}</td>
                  <td className="py-1.5 pr-3 font-mono">{p.ocorrencias}</td>
                  <td className="py-1.5 pr-3 font-mono">{p.qtd}</td>
                  <td className="py-1.5 pr-3 font-mono">{fmtMoney(p.valor)}</td>
                  <td className="py-1.5 pr-3">
                    {sugestao ? (
                      <button
                        onClick={() => void reclassify([p.produto], sugestao)}
                        disabled={busy}
                        className="rounded-full bg-fuchsia-500/20 text-fuchsia-300 px-2 py-0.5 text-[11px] font-medium hover:bg-fuchsia-500/30 disabled:opacity-50"
                        title="Outra loja do mesmo grupo já classificou este produto assim — clique para aplicar aqui também."
                      >
                        {categoryLabels[sugestao]} ✓
                      </button>
                    ) : (
                      <span className="text-slate-700">—</span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3">
                    {parecido ? (
                      <button
                        onClick={() => void reclassify([p.produto], parecido.categoria)}
                        disabled={busy}
                        className="rounded-full bg-cyan-500/15 text-cyan-300 px-2 py-0.5 text-[11px] font-medium hover:bg-cyan-500/25 whitespace-nowrap disabled:opacity-50"
                        title={`“${parecido.palavra}” aparece em ${parecido.produtosNaCategoria} de ${parecido.produtos} produtos já classificados nesta categoria. Ex.: ${parecido.exemplos.join(' | ')}. Clique para aplicar.`}
                      >
                        {categoryLabels[parecido.categoria]} ✓
                      </button>
                    ) : (
                      <span className="text-slate-700">—</span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3">
                    <select
                      value=""
                      disabled={busy}
                      onChange={(e) => e.target.value && void reclassify([p.produto], e.target.value as CategoryKey)}
                      className="input"
                    >
                      <option value="">—</option>
                      {CAT_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {categoryLabels[k]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** Produtos com vendas gravadas em mais de uma categoria (ver categoryConflicts.ts).
 * Só mostra — corrigir é um clique explícito, pela mesma rotina de reclassificação
 * da aba Pendentes (atualiza o catálogo e as vendas já gravadas do produto). */
function ConferenciaTab({
  sales,
  from,
  to,
  colab,
  inputs,
  reclassify,
  busy,
}: {
  sales: { produto: string; codigo?: string | null; grupo: CategoryKey | null; dataISO: string | null; matricula: string }[];
  from: string;
  to: string;
  colab: string;
  inputs: ReturnType<typeof buildClassificationInputs>;
  reclassify: (produtos: string[], categoria: CategoryKey) => Promise<void>;
  busy: boolean;
}) {
  const categoryLabels = useCategoryLabelMap();
  const report = useMemo(() => {
    const filtradas = sales.filter((s) => {
      if (from && s.dataISO && s.dataISO < from) return false;
      if (to && s.dataISO && s.dataISO > to) return false;
      if (colab && s.matricula !== colab) return false;
      return true;
    });
    return findCategoryConflicts(filtradas, inputs);
  }, [sales, from, to, colab, inputs]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="font-semibold text-sm mb-1">🔍 Produtos em mais de uma categoria</h3>
      <p className="text-xs text-slate-500 mb-3">
        Mesmo produto (pelo pré-código) com vendas em categorias diferentes. Escolha a certa — vale pro catálogo e pras
        vendas já gravadas (segue o filtro De/Até).
        {report.totalProdutos > 0 && (
          <>
            {' '}
            <span className="text-slate-300">
              {report.totalProdutos} produto{report.totalProdutos === 1 ? '' : 's'} · {report.totalDivergentes} venda
              {report.totalDivergentes === 1 ? '' : 's'} fora da categoria principal.
            </span>
          </>
        )}
      </p>
      {report.conflitos.length === 0 ? (
        <div className="text-sm text-slate-500 py-4 text-center">Nenhum conflito neste período/filtro. ✅</div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-800">
              <th className="py-1.5 pr-3">Produto</th>
              <th className="py-1.5 pr-3">Categorias nas vendas</th>
              <th className="py-1.5 pr-3">Regra de hoje</th>
              <th className="py-1.5 pr-3">Corrigir para</th>
            </tr>
          </thead>
          <tbody>
            {report.conflitos.map((c) => (
              <tr key={c.chave} className="border-b border-slate-900 align-top">
                <td className="py-1.5 pr-3">
                  <div className="truncate max-w-[22rem]" title={c.nomes.join(' | ')}>
                    {c.nome}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {c.codigo ?? 'sem código'}
                    {c.nomes.length > 1 ? ` · ${c.nomes.length} nomes` : ''}
                  </div>
                </td>
                <td className="py-1.5 pr-3">
                  <div className="flex flex-wrap gap-1">
                    {CAT_KEYS.filter((k) => c.porCategoria[k]).map((k) => (
                      <span key={k} className="bg-slate-800 rounded-full px-2 py-0.5 whitespace-nowrap">
                        {categoryLabels[k]} <span className="font-mono text-slate-400">{c.porCategoria[k]}</span>
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-1.5 pr-3">
                  {c.regraAtual ? (
                    <button
                      disabled={busy}
                      onClick={() => reclassify(c.nomes, c.regraAtual!)}
                      className="rounded-full bg-fuchsia-500/20 text-fuchsia-300 px-2 py-0.5 text-[11px] font-medium hover:bg-fuchsia-500/30 disabled:opacity-50 whitespace-nowrap"
                      title={
                        c.regraTier >= 4
                          ? 'Regra fraca (lista interna ou padrão) — confira antes de aplicar.'
                          : 'É o que o catálogo/palavras-chave dizem hoje — clique para aplicar.'
                      }
                    >
                      {categoryLabels[c.regraAtual]} ✓{c.regraTier >= 4 ? ' ⚠' : ''}
                    </button>
                  ) : (
                    <span className="text-slate-700">—</span>
                  )}
                </td>
                <td className="py-1.5 pr-3">
                  <select
                    defaultValue=""
                    disabled={busy}
                    onChange={(e) => e.target.value && reclassify(c.nomes, e.target.value as CategoryKey)}
                    className="input"
                  >
                    <option value="">—</option>
                    {CAT_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {categoryLabels[k]}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {report.totalProdutos > report.conflitos.length && (
        <p className="text-xs text-slate-500 mt-2">
          Mostrando os {report.conflitos.length} com mais vendas divergentes; corrija e volte aqui pra ver os próximos.
        </p>
      )}
    </div>
  );
}

function RecentesTab({ catalog }: { catalog: { id: string; nome: string; categoria: string; created_at: string }[] }) {
  const categoryLabels = useCategoryLabelMap();
  const recentes = catalog
    .slice()
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 50);
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="font-semibold mb-3 text-sm">Últimos produtos classificados</h3>
      {recentes.length === 0 ? (
        <div className="text-sm text-slate-500 py-4 text-center">Nenhuma reclassificação manual registrada ainda.</div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-800">
              <th className="py-1.5 pr-3">Produto</th>
              <th className="py-1.5 pr-3">Categoria</th>
              <th className="py-1.5 pr-3">Quando</th>
            </tr>
          </thead>
          <tbody>
            {recentes.map((c) => (
              <tr key={c.id} className="border-b border-slate-900">
                <td className="py-1.5 pr-3">{c.nome}</td>
                <td className="py-1.5 pr-3">
                  <span className="bg-slate-800 rounded-full px-2 py-0.5">{categoryLabels[c.categoria as CategoryKey]}</span>
                </td>
                <td className="py-1.5 pr-3 text-slate-500">{new Date(c.created_at).toLocaleString('pt-BR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function CategoriaClassificadaTab({
  catKey,
  catalog,
  onRemove,
}: {
  catKey: CategoryKey;
  catalog: { id: string; nome: string; categoria: string; created_at: string }[];
  onRemove: (id: string) => void;
}) {
  const categoryLabels = useCategoryLabelMap();
  const classificados = catalog.filter((c) => c.categoria === catKey).sort((a, b) => a.nome.localeCompare(b.nome));
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="font-semibold mb-3 text-sm">
        Produtos classificados manualmente em {categoryLabels[catKey]} ({classificados.length})
      </h3>
      {classificados.length === 0 ? (
        <div className="text-sm text-slate-500 py-4 text-center">Nenhum produto classificado manualmente nesta categoria ainda.</div>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-slate-400 border-b border-slate-800">
              <th className="py-1.5 pr-3">Produto</th>
              <th className="py-1.5 pr-3">Classificado em</th>
              <th className="py-1.5 pr-3"></th>
            </tr>
          </thead>
          <tbody>
            {classificados.map((c) => (
              <tr key={c.id} className="border-b border-slate-900">
                <td className="py-1.5 pr-3">{c.nome}</td>
                <td className="py-1.5 pr-3 text-slate-500">{new Date(c.created_at).toLocaleDateString('pt-BR')}</td>
                <td className="py-1.5 pr-3">
                  <button onClick={() => onRemove(c.id)} className="text-slate-500 hover:text-rose-400">
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
