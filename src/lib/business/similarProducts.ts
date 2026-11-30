// Sugestão de categoria por PRODUTOS PARECIDOS — usa as palavras do nome (marca,
// substância, linha) de tudo que já foi classificado no catálogo, com peso maior
// para o que o ADM reclassificou (são os casos em que o sistema tinha errado).
//
// É só uma sugestão, nunca aplicada sozinha. Regras de segurança:
//  - a palavra precisa aparecer em pelo menos MIN_PRODUTOS produtos diferentes;
//  - quase todos eles (MIN_PUREZA, pelo peso) precisam estar na MESMA categoria —
//    uma marca que existe em duas categorias (ex.: Nivea em Dermo e em
//    Mercadoria) não gera sugestão;
//  - a palavra já precisa estar classificada em boa parte dos produtos que a têm
//    (MIN_COBERTURA, contra todos os produtos vendidos): "agua" ou "cond" aparecem
//    em centenas de produtos e só em poucos classificados — evidência fraca demais;
//  - Marcas Exclusivas (MP) ficam de fora: são decididas por regra própria (a marca
//    sempre vence), não por parecido — quem chama também nunca questiona quem já é MP;
//  - produtos que o ADM já classificou à mão (catálogo) nunca são questionados:
//    quem chama só pergunta por produtos que não estão no catálogo.
// Medido no banco real (leave-one-out sobre o catálogo): ~68% dos produtos
// recebem sugestão, com ~97,5% de acerto — otimista, porque o catálogo tem
// variações do mesmo produto. Nos produtos sem regra o acerto tende a ser menor,
// por isso só sugere.
import type { CategoryKey } from './classification';
import { normalize } from './normalize';

export const SIMILAR_MIN_PRODUTOS = 3;
export const SIMILAR_MIN_PUREZA = 0.9;
/** Fatia mínima dos produtos que têm a palavra que já está classificada (só vale
 * quando o chamador informa o universo — ver buildUniverse). A média do catálogo
 * é ~30%; abaixo disso a palavra é genérica demais para servir de prova. */
export const SIMILAR_MIN_COBERTURA = 0.3;
/** Peso de um produto reclassificado pelo ADM (os demais pesam 1). */
export const SIMILAR_PESO_RECLASSIFICADO = 2;

// Palavras que não identificam marca/produto (formato, embalagem, unidade).
const STOPWORDS = new Set([
  'mineral', 'creme', 'sabonete', 'liquido', 'sachet', 'caixa', 'pacote', 'gotas', 'comprimidos',
  'capsulas', 'spray', 'unidade', 'unidades', 'frasco', 'tubo', 'embalagem', 'pote', 'refil',
  'solucao', 'suspensao', 'ampola', 'cartela', 'blister', 'display', 'combo', 'promo',
  'cream', 'color', 'colors',
]);

/** Palavras úteis do nome: normalizadas, >= 4 letras, sem número/quantidade e sem
 * palavras de formato. Sem repetição. */
export function tokensOf(nome: string): string[] {
  const out = new Set<string>();
  for (const t of normalize(nome).split(/[^a-z0-9]+/)) {
    if (t.length < 4) continue;
    if (/^\d/.test(t)) continue;
    if (STOPWORDS.has(t)) continue;
    out.add(t);
  }
  return Array.from(out);
}

/** Quantos produtos diferentes (nomes normalizados) têm cada palavra — o "universo"
 * contra o qual a cobertura é medida (normalmente todos os produtos já vendidos). */
export function buildUniverse(nomes: Iterable<string>): Map<string, number> {
  const seen = new Set<string>();
  const out = new Map<string, number>();
  for (const nome of nomes) {
    const n = normalize(nome);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    for (const t of tokensOf(nome)) out.set(t, (out.get(t) ?? 0) + 1);
  }
  return out;
}

export interface KnownProduct {
  nome: string;
  categoria: CategoryKey;
  peso: number;
}

interface IndexEntry {
  n: string;
  nome: string;
  categoria: CategoryKey;
  peso: number;
}

export type SimilarIndex = Map<string, IndexEntry[]>;

/** Junta catálogo (peso 1) com o histórico de reclassificações (peso dobrado) numa
 * lista de exemplos. A categoria que vale é sempre a do catálogo hoje; o peso extra
 * só vale se a última reclassificação do produto ainda bate com ela. */
export function buildKnownProducts(
  catalog: { nome: string; categoria: string }[],
  reclassificacoes: { nome: string; categoria_para: string; created_at: string }[],
): KnownProduct[] {
  const ultima = new Map<string, string>();
  const maisNovas = reclassificacoes.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const r of maisNovas) {
    const n = normalize(r.nome);
    if (!ultima.has(n)) ultima.set(n, r.categoria_para);
  }
  const byName = new Map<string, KnownProduct>();
  for (const c of catalog) {
    const n = normalize(c.nome);
    if (!n || byName.has(n)) continue;
    const categoria = c.categoria as CategoryKey;
    if (categoria === 'MP') continue; // Marca Exclusiva é regra própria, não exemplo de parecido
    byName.set(n, {
      nome: c.nome,
      categoria,
      peso: ultima.get(n) === categoria ? SIMILAR_PESO_RECLASSIFICADO : 1,
    });
  }
  return Array.from(byName.values());
}

export function buildSimilarIndex(known: KnownProduct[]): SimilarIndex {
  const index: SimilarIndex = new Map();
  for (const k of known) {
    const n = normalize(k.nome);
    for (const t of tokensOf(k.nome)) {
      const list = index.get(t);
      const entry = { n, nome: k.nome, categoria: k.categoria, peso: k.peso };
      if (list) list.push(entry);
      else index.set(t, [entry]);
    }
  }
  return index;
}

export interface SimilarSuggestion {
  categoria: CategoryKey;
  /** A palavra do nome que sustenta a sugestão. */
  palavra: string;
  /** Quantos produtos já classificados têm essa palavra (sem contar o próprio). */
  produtos: number;
  /** Quantos deles estão na categoria sugerida. */
  produtosNaCategoria: number;
  /** Fatia do peso total que está na categoria sugerida (0-1). */
  pureza: number;
  exemplos: string[];
}

/** Melhor sugestão para `nome`, ou null quando nenhuma palavra do nome passa nas
 * regras de segurança. Entre as palavras válidas escolhe a que aparece em mais
 * produtos (desempate: maior pureza). */
export function suggestSimilar(nome: string, index: SimilarIndex, universo?: Map<string, number>): SimilarSuggestion | null {
  const self = normalize(nome);
  let best: SimilarSuggestion | null = null;
  for (const t of tokensOf(nome)) {
    const all = index.get(t);
    if (!all) continue;
    const entries = all.filter((e) => e.n !== self);
    if (entries.length < SIMILAR_MIN_PRODUTOS) continue;
    if (universo) {
      const total = universo.get(t) ?? 0;
      if (total > 0 && entries.length / total < SIMILAR_MIN_COBERTURA) continue;
    }

    const pesoPorCategoria = new Map<CategoryKey, number>();
    let pesoTotal = 0;
    for (const e of entries) {
      pesoPorCategoria.set(e.categoria, (pesoPorCategoria.get(e.categoria) ?? 0) + e.peso);
      pesoTotal += e.peso;
    }
    let topo: CategoryKey | null = null;
    let topoPeso = 0;
    pesoPorCategoria.forEach((p, c) => {
      if (p > topoPeso) {
        topoPeso = p;
        topo = c;
      }
    });
    if (!topo) continue;
    const pureza = topoPeso / pesoTotal;
    if (pureza < SIMILAR_MIN_PUREZA) continue;

    const naCategoria = entries.filter((e) => e.categoria === topo);
    const candidato: SimilarSuggestion = {
      categoria: topo,
      palavra: t,
      produtos: entries.length,
      produtosNaCategoria: naCategoria.length,
      pureza,
      exemplos: naCategoria
        .slice()
        .sort((a, b) => b.peso - a.peso)
        .slice(0, 3)
        .map((e) => e.nome),
    };
    if (!best || candidato.produtos > best.produtos || (candidato.produtos === best.produtos && candidato.pureza > best.pureza)) {
      best = candidato;
    }
  }
  return best;
}
