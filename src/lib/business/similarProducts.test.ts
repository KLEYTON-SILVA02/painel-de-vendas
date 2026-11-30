import { describe, expect, it } from 'vitest';
import { buildKnownProducts, buildSimilarIndex, buildUniverse, suggestSimilar, tokensOf, type KnownProduct } from './similarProducts';

const k = (nome: string, categoria: KnownProduct['categoria'], peso = 1): KnownProduct => ({ nome, categoria, peso });

describe('tokensOf', () => {
  it('guarda só palavras úteis: >= 4 letras, sem número/quantidade, sem palavra de formato', () => {
    expect(tokensOf('Hidratante NIVEA Milk 400ML Creme Frasco c/2')).toEqual(['hidratante', 'nivea', 'milk']);
  });
  it('ignora acento e repetição', () => {
    expect(tokensOf('Sérum serum SERUM')).toEqual(['serum']);
  });
});

describe('suggestSimilar', () => {
  const dermo = [
    k('CR FACIAL NIVEA NUTRITIVO 100G', 'DERM'),
    k('HID NIVEA MILK 400ML', 'DERM'),
    k('LOC NIVEA SOL FPS50', 'DERM'),
    k('DES NIVEA ROLL ON', 'DERM'),
  ];

  it('sugere quando a palavra aparece em 3+ produtos quase todos da mesma categoria', () => {
    const idx = buildSimilarIndex(dermo);
    const s = suggestSimilar('SAB NIVEA CREME SOFT', idx);
    expect(s?.categoria).toBe('DERM');
    expect(s?.palavra).toBe('nivea');
    expect(s?.produtos).toBe(4);
    expect(s?.pureza).toBe(1);
    expect(s?.exemplos).toHaveLength(3);
  });

  it('não sugere com menos de 3 produtos de exemplo', () => {
    const idx = buildSimilarIndex(dermo.slice(0, 2));
    expect(suggestSimilar('SAB NIVEA CREME SOFT', idx)).toBeNull();
  });

  it('não sugere quando a palavra existe em duas categorias (pureza abaixo de 90%)', () => {
    const idx = buildSimilarIndex([...dermo, k('AGUA NIVEA PROMO', 'MER'), k('SUCO NIVEA X', 'MER')]);
    expect(suggestSimilar('SAB NIVEA CREME SOFT', idx)).toBeNull();
  });

  it('não conta o próprio produto como exemplo', () => {
    const idx = buildSimilarIndex(dermo.slice(0, 3));
    // só 2 "outros" restam depois de tirar o próprio → abaixo do mínimo
    expect(suggestSimilar('HID NIVEA MILK 400ML', idx)).toBeNull();
  });

  it('produto reclassificado pesa em dobro e desempata contra a categoria antiga', () => {
    const idx = buildSimilarIndex([
      k('MARCA X UM', 'DERM', 2),
      k('MARCA X DOIS', 'DERM', 2),
      k('MARCA X TRES', 'DERM', 2),
      k('MARCA X QUATRO', 'DERM', 2),
      k('MARCA X CINCO', 'DERM', 2),
      k('MARCA X SEIS', 'MER', 1),
    ]);
    // sem peso dobrado seria 5/6 = 83% (não sugeria); com peso, 10/11 = 91%
    expect(suggestSimilar('MARCA X NOVO', idx)?.categoria).toBe('DERM');
  });

  it('escolhe a palavra que aparece em mais produtos', () => {
    const idx = buildSimilarIndex([
      k('ALFA BETA UM', 'GEN'),
      k('ALFA BETA DOIS', 'GEN'),
      k('ALFA BETA TRES', 'GEN'),
      k('ALFA GAMA UM', 'GEN'),
    ]);
    expect(suggestSimilar('ALFA BETA NOVO', idx)?.palavra).toBe('alfa');
  });
});

describe('cobertura (palavra genérica demais)', () => {
  const exemplos = [k('AGUA MICELAR UM', 'DERM'), k('AGUA MICELAR DOIS', 'DERM'), k('AGUA TERMAL TRES', 'DERM')];
  const idx = buildSimilarIndex(exemplos);

  it('sem universo, sugere como antes', () => {
    expect(suggestSimilar('AGUA MINERAL CRYSTAL 500ML', idx)?.categoria).toBe('DERM');
  });

  it('rejeita a palavra quando só uma fatia pequena dos produtos que a têm está classificada', () => {
    const muitos = ['AGUA MICELAR UM', 'AGUA MICELAR DOIS', 'AGUA TERMAL TRES'];
    for (let i = 0; i < 30; i++) muitos.push(`AGUA DE COCO ${i}`);
    const universo = buildUniverse(muitos);
    expect(suggestSimilar('AGUA MINERAL CRYSTAL 500ML', idx, universo)).toBeNull();
  });

  it('aceita a palavra quando boa parte dos produtos que a têm já está classificada', () => {
    const universo = buildUniverse(['AGUA MICELAR UM', 'AGUA MICELAR DOIS', 'AGUA TERMAL TRES', 'AGUA OXIGENADA']);
    expect(suggestSimilar('AGUA MINERAL CRYSTAL 500ML', idx, universo)?.categoria).toBe('DERM');
  });
});

describe('buildKnownProducts', () => {
  it('ignora Marcas Exclusivas (MP): são regra própria, não exemplo de parecido', () => {
    const known = buildKnownProducts([{ nome: 'DAUF X', categoria: 'MP' }], []);
    expect(known).toEqual([]);
  });

  it('dá peso 2 ao produto cuja última reclassificação bate com o catálogo', () => {
    const known = buildKnownProducts(
      [
        { nome: 'Produto A', categoria: 'DERM' },
        { nome: 'Produto B', categoria: 'MER' },
        { nome: 'Produto C', categoria: 'GEN' },
      ],
      [
        { nome: 'produto a', categoria_para: 'DERM', created_at: '2026-11-02T10:00:00Z' },
        { nome: 'Produto B', categoria_para: 'DERM', created_at: '2026-11-01T10:00:00Z' }, // depois voltou a MER no catálogo
      ],
    );
    const por = Object.fromEntries(known.map((p) => [p.nome, p.peso]));
    expect(por['Produto A']).toBe(2);
    expect(por['Produto B']).toBe(1);
    expect(por['Produto C']).toBe(1);
  });
});
