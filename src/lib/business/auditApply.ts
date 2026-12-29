// Checagem ANTES de aplicar uma categoria na Auditoria: "este produto vai mesmo
// sair da lista de pendentes?". Simula o catálogo como ele ficará depois da
// gravação e roda o mesmo motor de classificação. Se o resultado não for a
// categoria escolhida, a gravação seria inútil (o produto continuaria na lista)
// — então ele é separado e a tela explica o motivo, em vez de "não acontecer nada".
import { classifyProductTier, EXCLUSIVE_BRANDS_DEFAULT, type CategoryKey, type ClassificationInputs, type CatalogEntry } from './classification';
import { normalize } from './normalize';

export type ApplyBlockReason =
  /** O nome está em branco: não dá para casar com nada. */
  | 'sem-nome'
  /** O nome contém uma Marca Exclusiva: o sistema sempre classifica como Marcas Excl. */
  | 'marca-exclusiva'
  /** O código do produto já pertence a outra linha do catálogo, com outra categoria. */
  | 'regra-conflitante';

export interface ApplyBlocked {
  produto: string;
  motivo: ApplyBlockReason;
  /** Categoria que o motor daria depois da gravação (null = ficaria sem regra). */
  resultado: CategoryKey | null;
}

export interface ApplyCheck {
  /** Produtos que vão mesmo ficar na categoria escolhida. */
  ok: string[];
  blocked: ApplyBlocked[];
}

export const APPLY_BLOCK_TEXT: Record<ApplyBlockReason, string> = {
  'sem-nome': 'nome em branco, não dá para classificar',
  'marca-exclusiva': 'contém uma Marca Exclusiva (sempre fica em Marcas Excl.)',
  'regra-conflitante': 'o código dele já está no catálogo com outra categoria',
};

/** `codigoPorProduto`: código mais frequente de cada produto nas vendas (opcional). */
export function checkApply(
  produtos: string[],
  categoria: CategoryKey,
  inputs: ClassificationInputs,
  codigoPorProduto?: Map<string, string | null>,
): ApplyCheck {
  const alvo = new Map<string, { nome: string; codigo: string | null }>();
  for (const nome of produtos) {
    const n = normalize(nome);
    if (!alvo.has(n)) alvo.set(n, { nome, codigo: codigoPorProduto?.get(nome) ?? null });
  }

  // Catálogo depois da gravação: as linhas desses nomes passam à categoria escolhida
  // (o app atualiza todas as linhas do mesmo nome) e os nomes novos entram como linha nova.
  const jaExiste = new Set<string>();
  const catalog: CatalogEntry[] = inputs.catalog.map((c) => {
    const n = normalize(c.nome);
    if (alvo.has(n)) {
      jaExiste.add(n);
      return { ...c, categoria };
    }
    return c;
  });
  alvo.forEach((v, n) => {
    if (!jaExiste.has(n)) catalog.push({ nome: v.nome, codigo: v.codigo, categoria });
  });
  // Mesma ordem que a tela usa ao carregar o catálogo (por nome); o sort é estável.
  catalog.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const sim: ClassificationInputs = { ...inputs, catalog };

  // Mesma regra do motor: lista vazia = marcas exclusivas padrão.
  const marcasExclusivas = inputs.exclusiveBrands.length ? inputs.exclusiveBrands : EXCLUSIVE_BRANDS_DEFAULT;
  const ok: string[] = [];
  const blocked: ApplyBlocked[] = [];
  for (const nome of produtos) {
    const n = normalize(nome);
    const info = alvo.get(n)!;
    if (!n) {
      blocked.push({ produto: nome, motivo: 'sem-nome', resultado: null });
      continue;
    }
    const resultado = classifyProductTier(nome, info.codigo, sim, false).categoria;
    if (resultado === categoria) {
      ok.push(nome);
      continue;
    }
    const exclusiva = resultado === 'MP' && marcasExclusivas.some((b) => {
      const nb = normalize(b);
      return nb !== '' && n.includes(nb);
    });
    blocked.push({ produto: nome, motivo: exclusiva ? 'marca-exclusiva' : 'regra-conflitante', resultado });
  }
  return { ok, blocked };
}
