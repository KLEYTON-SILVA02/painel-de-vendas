// Conferência de categorias (Auditoria): acha produtos cujas vendas já gravadas
// ficaram em MAIS DE UMA categoria. Acontece porque `sales.grupo` é gravado uma
// única vez, no dia da importação — se a regra/catálogo mudou depois, as vendas
// antigas ficam com a categoria velha e o mesmo produto aparece em duas.
// Só LÊ: nenhuma venda é alterada aqui; quem aplica a correção é a Auditoria,
// com a mesma rotina de reclassificação que já existia (useReclassifyProdutos).
import { classifyProductTier, type CategoryKey, type ClassificationInputs } from './classification';
import { normalize } from './normalize';

export interface ConflictSale {
  produto: string;
  codigo?: string | null;
  grupo: CategoryKey | null;
}

export interface CategoryConflict {
  /** Chave do produto: o pré-código da planilha (identifica o produto mesmo se o
   * nome vier escrito diferente) ou, sem código, o nome normalizado. */
  chave: string;
  codigo: string | null;
  /** Nome mais frequente (o que aparece na tela). */
  nome: string;
  /** Todos os nomes que a planilha usou pra esse produto (a correção vale pra todos). */
  nomes: string[];
  /** Vendas gravadas em cada categoria. */
  porCategoria: Partial<Record<CategoryKey, number>>;
  total: number;
  /** Vendas fora da categoria mais comum — o que a correção mudaria no mínimo. */
  divergentes: number;
  /** O que a regra de hoje (catálogo, palavras-chave...) diz para este produto. */
  regraAtual: CategoryKey | null;
  regraTier: 1 | 2 | 3 | 4 | 5;
}

export interface CategoryConflictReport {
  conflitos: CategoryConflict[];
  /** Quantos produtos têm conflito (antes de cortar a lista em `limit`). */
  totalProdutos: number;
  /** Vendas fora da categoria mais comum, somando todos os conflitos. */
  totalDivergentes: number;
}

export function findCategoryConflicts(
  sales: ConflictSale[],
  inputs: ClassificationInputs,
  limit = 150,
): CategoryConflictReport {
  interface Bucket {
    codigo: string | null;
    nomes: Map<string, number>;
    grupos: Map<CategoryKey, number>;
  }
  const buckets = new Map<string, Bucket>();

  for (const s of sales) {
    if (!s.grupo) continue;
    const codigo = (s.codigo ?? '').toString().trim();
    const key = codigo ? `c:${codigo}` : `n:${normalize(s.produto)}`;
    let b = buckets.get(key);
    if (!b) {
      b = { codigo: codigo || null, nomes: new Map(), grupos: new Map() };
      buckets.set(key, b);
    }
    b.nomes.set(s.produto, (b.nomes.get(s.produto) ?? 0) + 1);
    b.grupos.set(s.grupo, (b.grupos.get(s.grupo) ?? 0) + 1);
  }

  const all: CategoryConflict[] = [];
  buckets.forEach((b, chave) => {
    if (b.grupos.size < 2) return;
    const nomesOrdenados = Array.from(b.nomes.entries()).sort((a, c) => c[1] - a[1]);
    const nome = nomesOrdenados[0][0];
    const porCategoria: Partial<Record<CategoryKey, number>> = {};
    let total = 0;
    let maior = 0;
    b.grupos.forEach((n, g) => {
      porCategoria[g] = n;
      total += n;
      if (n > maior) maior = n;
    });
    const regra = classifyProductTier(nome, b.codigo, inputs);
    all.push({
      chave,
      codigo: b.codigo,
      nome,
      nomes: nomesOrdenados.map(([n]) => n),
      porCategoria,
      total,
      divergentes: total - maior,
      regraAtual: regra.categoria,
      regraTier: regra.tier,
    });
  });

  all.sort((a, b) => b.divergentes - a.divergentes || b.total - a.total || a.nome.localeCompare(b.nome));
  return {
    conflitos: all.slice(0, limit),
    totalProdutos: all.length,
    totalDivergentes: all.reduce((acc, c) => acc + c.divergentes, 0),
  };
}
