import { describe, expect, it } from 'vitest';
import { findCategoryConflicts, type ConflictSale } from './categoryConflicts';
import { EXCLUSIVE_BRANDS_DEFAULT, type ClassificationInputs } from './classification';

const inputs: ClassificationInputs = {
  catalog: [{ nome: 'Agua Mineral Crystal 500ml', codigo: '0001', categoria: 'MER' }],
  productsByCategory: { DERM: [], GEN: [], MP: [], MER: [] },
  brandKeywordsByCategory: { DERM: [], GEN: [], MP: [], MER: [] },
  exclusiveBrands: [...EXCLUSIVE_BRANDS_DEFAULT],
};

const venda = (produto: string, codigo: string | null, grupo: ConflictSale['grupo']): ConflictSale => ({ produto, codigo, grupo });

describe('findCategoryConflicts', () => {
  it('não acusa produto que está sempre na mesma categoria', () => {
    const r = findCategoryConflicts([venda('A', '1', 'DERM'), venda('A', '1', 'DERM')], inputs);
    expect(r.conflitos).toEqual([]);
    expect(r.totalProdutos).toBe(0);
  });

  it('acha o mesmo produto em duas categorias e diz o que a regra de hoje manda', () => {
    const r = findCategoryConflicts(
      [
        venda('AGUA MINERAL CRYSTAL 500ML', '0001', 'DERM'),
        venda('AGUA MINERAL CRYSTAL 500ML', '0001', 'MER'),
        venda('AGUA MINERAL CRYSTAL 500ML', '0001', 'MER'),
      ],
      inputs,
    );
    expect(r.totalProdutos).toBe(1);
    const c = r.conflitos[0];
    expect(c.porCategoria).toEqual({ DERM: 1, MER: 2 });
    expect(c.divergentes).toBe(1);
    expect(c.regraAtual).toBe('MER');
    expect(c.regraTier).toBe(1);
  });

  it('agrupa pelo pré-código: nomes escritos diferentes viram um produto só', () => {
    const r = findCategoryConflicts([venda('SERUM X 30ML', '77', 'DERM'), venda('SERUM X 30 ML', '77', 'MER')], inputs);
    expect(r.conflitos).toHaveLength(1);
    expect(r.conflitos[0].nomes).toHaveLength(2);
  });

  it('sem código, agrupa pelo nome normalizado (ignora acento e maiúscula)', () => {
    const r = findCategoryConflicts([venda('Sérum Y', null, 'DERM'), venda('SERUM Y', '', 'MER')], inputs);
    expect(r.conflitos).toHaveLength(1);
  });

  it('ignora vendas sem categoria e ordena pelo maior número de vendas divergentes', () => {
    const r = findCategoryConflicts(
      [
        venda('P1', '1', 'DERM'),
        venda('P1', '1', 'MER'),
        venda('P2', '2', 'DERM'),
        venda('P2', '2', 'MER'),
        venda('P2', '2', 'MER'),
        venda('P2', '2', 'GEN'),
        venda('P3', '3', null),
        venda('P3', '3', 'MER'),
      ],
      inputs,
    );
    expect(r.conflitos.map((c) => c.codigo)).toEqual(['2', '1']);
    expect(r.totalDivergentes).toBe(3);
  });

  it('respeita o limite da lista mas informa o total real', () => {
    const vendas: ConflictSale[] = [];
    for (let i = 0; i < 5; i++) vendas.push(venda(`P${i}`, String(i), 'DERM'), venda(`P${i}`, String(i), 'MER'));
    const r = findCategoryConflicts(vendas, inputs, 2);
    expect(r.conflitos).toHaveLength(2);
    expect(r.totalProdutos).toBe(5);
  });
});
