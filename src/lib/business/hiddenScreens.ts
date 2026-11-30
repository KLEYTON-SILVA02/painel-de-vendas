// Telas que a loja pode ocultar (store_settings.hidden_screens). Duas famílias:
//  - grupo 'menu' (Ranking, Dinâmicas, Conquistas, UVC, Tutoriais): escolhidas em
//    ADM > Nomes das Categorias, junto das categorias. Ocultar tira SÓ o atalho do
//    menu lateral — a tela continua abrindo por qualquer outro caminho.
//  - grupo 'adm' (Colaboradores, Produtos, Auditoria…): escolhidas em Configurações >
//    Ocultar telas. Ocultar tira o card da área ADM e faz o endereço voltar para o
//    Início (a tela nem abre nem carrega dados).
// Nenhum dado é apagado.
//
// Ficam FORA da lista (nunca ocultáveis), para ninguém se trancar para fora:
// Início, a tela ADM, Importar vendas, Configurações e a Área de Suporte.
// (As categorias Dermo/Gen/MP/Merc/Levmel/Chip têm o próprio mecanismo,
// hidden_categories, também em ADM > Nomes das Categorias.)

export interface HideableScreen {
  key: string;
  label: string;
  /** Prefixos de endereço que pertencem à tela. */
  paths: string[];
  grupo: 'menu' | 'adm';
}

export const HIDEABLE_SCREENS: HideableScreen[] = [
  { key: 'ranking', label: 'Ranking', paths: ['/ranking'], grupo: 'menu' },
  { key: 'dinamicas', label: 'Dinâmicas', paths: ['/dinamicas'], grupo: 'menu' },
  { key: 'conquistas', label: 'Conquistas', paths: ['/conquistas'], grupo: 'menu' },
  { key: 'uvc', label: 'UVC', paths: ['/admin/uvc'], grupo: 'menu' },
  { key: 'tutoriais', label: 'Tutoriais', paths: ['/tutoriais'], grupo: 'menu' },
  { key: 'colaboradores', label: 'Colaboradores', paths: ['/admin/colaboradores'], grupo: 'adm' },
  { key: 'produtos', label: 'Produtos', paths: ['/admin/produtos'], grupo: 'adm' },
  { key: 'metas', label: 'Metas', paths: ['/metas'], grupo: 'adm' },
  { key: 'vendas', label: 'Lista de Vendas', paths: ['/admin/vendas'], grupo: 'adm' },
  { key: 'vendas_arquivadas', label: 'Vendas Arquivadas', paths: ['/admin/vendas-arquivadas'], grupo: 'adm' },
  { key: 'auditoria', label: 'Auditoria', paths: ['/admin/auditoria'], grupo: 'adm' },
  { key: 'backup', label: 'Backup', paths: ['/admin/backup'], grupo: 'adm' },
  { key: 'minha_loja', label: 'Minha Loja', paths: ['/admin/minha-loja'], grupo: 'adm' },
  { key: 'icones', label: 'Ícones', paths: ['/admin/icones'], grupo: 'adm' },
  { key: 'card_conquista', label: 'Modelos de Card', paths: ['/admin/card-conquista'], grupo: 'adm' },
  { key: 'categorias', label: 'Categorias', paths: ['/admin/categorias'], grupo: 'adm' },
  { key: 'nomes_categorias', label: 'Nomes das Categorias', paths: ['/admin/nomes-categorias'], grupo: 'adm' },
];

const VALID_KEYS = new Set(HIDEABLE_SCREENS.map((s) => s.key));

/** Só as chaves que existem na lista (descarta lixo/chaves antigas). */
export function validHiddenKeys(raw: readonly string[] | null | undefined): string[] {
  return (raw ?? []).filter((k) => VALID_KEYS.has(k));
}

function pathMatches(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** O endereço pertence a uma tela oculta que deve BLOQUEAR o acesso? Só a família
 * 'adm' bloqueia; as do menu lateral só somem do menu (ver isMenuLinkHidden). */
export function isScreenHidden(pathname: string, hidden: readonly string[]): boolean {
  if (hidden.length === 0) return false;
  const set = new Set(hidden);
  return HIDEABLE_SCREENS.some((s) => s.grupo === 'adm' && set.has(s.key) && s.paths.some((p) => pathMatches(pathname, p)));
}

/** O card da área ADM que aponta para `to` está oculto? (mesma regra do endereço) */
export function isLinkHidden(to: string, hidden: readonly string[]): boolean {
  return isScreenHidden(to, hidden);
}

/** O atalho do MENU LATERAL que aponta para `to` está oculto? Vale para as duas famílias. */
export function isMenuLinkHidden(to: string, hidden: readonly string[]): boolean {
  if (hidden.length === 0) return false;
  const set = new Set(hidden);
  return HIDEABLE_SCREENS.some((s) => set.has(s.key) && s.paths.some((p) => pathMatches(to, p)));
}
