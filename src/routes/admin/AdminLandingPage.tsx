import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FunctionIcon } from '../../components/icons/FunctionIcon';
import {
  ArchiveIcon,
  AwardIcon,
  BagIcon,
  BarChartIcon,
  DownloadIcon,
  HomeIcon,
  ImageIcon,
  ListIcon,
  PackageIcon,
  SearchIcon,
  ShieldIcon,
  SlidersIcon,
  TagIcon,
  TargetIcon,
  UploadIcon,
  UsersIcon,
} from '../../components/icons/NavIcons';
import { classifyProductTier } from '../../lib/business/classification';
import { buildClassificationInputs } from '../../lib/mappers';
import { useBrandKeywords, useCatalog, useDistinctProductsInSales, useExclusiveBrands, useProducts } from '../../lib/queries';
import { isLinkHidden } from '../../lib/business/hiddenScreens';
import { useHiddenScreens } from '../../lib/useHiddenScreens';

// Ported 1:1 from legacy/index-original.html — ADMIN_SUBS + .admin-menu-grid
// / .admin-card-btn, later extended with Ícones (Gerenciamento de Ícones).
// `slot` maps to functionIconSlots.ts — falls back to `icon` until an admin
// uploads a custom SVG for it. Cards show their name (icon-only was tried
// earlier and reverted per feedback) in a fixed 5-per-row grid that scales
// card/icon/text size with clamp() rather than dropping columns, so 5 stay
// visible edge-to-edge even on narrow phones.
const ADMIN_CARDS = [
  { to: '/admin/colaboradores', label: 'Colaboradores', icon: UsersIcon, slot: 'adm_colaboradores' },
  { to: '/admin/produtos', label: 'Produtos', icon: PackageIcon, slot: 'adm_produtos' },
  { to: '/metas', label: 'Metas', icon: TargetIcon, slot: 'adm_metas' },
  { to: '/admin/importar', label: 'Importar', icon: UploadIcon, slot: 'adm_importar' },
  { to: '/admin/vendas', label: 'Lista de Vendas', icon: ListIcon, slot: 'adm_lista_vendas' },
  { to: '/admin/vendas-arquivadas', label: 'Vendas Arquivadas', icon: ArchiveIcon, slot: null },
  { to: '/admin/auditoria', label: 'Auditoria', icon: SearchIcon, slot: 'adm_auditoria' },
  { to: '/admin/uvc', label: 'UVC', icon: BarChartIcon, slot: null },
  { to: '/admin/backup', label: 'Backup', icon: DownloadIcon, slot: 'adm_backup' },
  { to: '/admin/minha-loja', label: 'Minha Loja', icon: HomeIcon, slot: 'adm_minha_loja' },
  { to: '/admin/configuracoes', label: 'Configurações', icon: SlidersIcon, slot: 'adm_configuracoes' },
  { to: '/admin/icones', label: 'Ícones', icon: ImageIcon, slot: null },
  { to: '/admin/card-conquista', label: 'Modelos de Card', icon: AwardIcon, slot: null },
  { to: '/admin/categorias', label: 'Categorias', icon: TagIcon, slot: null },
  { to: '/admin/nomes-categorias', label: 'Nomes das Categorias', icon: BagIcon, slot: null },
  { to: '/admin/suporte', label: 'Área de Suporte', icon: ShieldIcon, slot: null },
];

/** Count of distinct products seen in sales that never matched a specific
 * classification rule (catalog/keyword/heuristic) — the same "Pendentes de
 * Revisão" set Auditoria already lists, surfaced here as a notification
 * badge so an admin doesn't have to go looking for it.
 *
 * Reads `distinct_products_in_sales()` (migration 0102) instead of the full
 * `useSales()` history: classifyProductTier() depends only on (produto,
 * codigo), so running it once per distinct pair gives the exact same
 * pending count as running it per sale and deduping afterward (what this
 * used to do) — just without downloading every sale row to compute a badge
 * number. This was by far the heaviest query on the screen every admin
 * opens first, and a real contributor to the store's Supabase bandwidth use. */
function usePendingClassificationCount(enabled: boolean): number | undefined {
  // Auditoria oculta = o selo de pendentes não aparece, então nem busca a lista de
  // produtos vendidos para calcular (uma das consultas mais pesadas desta tela).
  const { data: distinctProducts } = useDistinctProductsInSales(enabled);
  const { data: catalog } = useCatalog();
  const { data: products } = useProducts();
  const { data: brandKeywords } = useBrandKeywords();
  const { data: exclusiveBrands } = useExclusiveBrands();
  return useMemo(() => {
    if (!enabled || !distinctProducts || !catalog || !products || !brandKeywords || !exclusiveBrands) return undefined;
    const inputs = buildClassificationInputs(catalog, products, brandKeywords, exclusiveBrands);
    const pending = new Set<string>();
    distinctProducts.forEach((p) => {
      if (!p.produto) return;
      const especifico = classifyProductTier(p.produto, p.codigo, inputs, false).categoria;
      if (!especifico) pending.add(p.produto.toLowerCase());
    });
    return pending.size;
  }, [enabled, distinctProducts, catalog, products, brandKeywords, exclusiveBrands]);
}

export function AdminLandingPage() {
  const hiddenScreens = useHiddenScreens();
  const pendingCount = usePendingClassificationCount(!isLinkHidden('/admin/auditoria', hiddenScreens));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 'clamp(6px, 2vw, 12px)' }}>
      {ADMIN_CARDS.filter((c) => !isLinkHidden(c.to, hiddenScreens)).map((c) => {
        const badge = c.to === '/admin/auditoria' ? pendingCount : undefined;
        return (
          <Link
            key={c.to}
            to={c.to}
            title={badge ? `${c.label} — ${badge} produto(s) pendente(s) de classificação` : c.label}
            className="relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-slate-800 bg-slate-900/60 text-slate-400 transition-all hover:border-cyan-500 hover:-translate-y-0.5 hover:text-cyan-400"
            style={{ minHeight: 78, padding: 'clamp(8px, 3vw, 20px) clamp(4px, 1.5vw, 12px)' }}
          >
            {!!badge && (
              <span
                style={{
                  position: 'absolute',
                  top: -6,
                  right: -6,
                  minWidth: 18,
                  height: 18,
                  padding: '0 4px',
                  borderRadius: 999,
                  background: '#f43f5e',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {badge > 99 ? '99+' : badge}
              </span>
            )}
            {c.slot ? (
              <FunctionIcon slot={c.slot} fallback={c.icon} size={22} />
            ) : (
              <c.icon width={22} height={22} />
            )}
            <span style={{ fontSize: 'clamp(8px, 2.4vw, 11px)', textAlign: 'center', lineHeight: 1.2 }}>{c.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
