import { describe, expect, it } from 'vitest';
import { checkApply } from './auditApply';
import { EXCLUSIVE_BRANDS_DEFAULT, type ClassificationInputs } from './classification';

const base: ClassificationInputs = {
  catalog: [],
  productsByCategory: { DERM: [], GEN: [], MP: [], MER: [] },
  brandKeywordsByCategory: { DERM: [], GEN: [], MP: [], MER: [] },
  exclusiveBrands: ['marca exclusiva zz'],
};

describe('checkApply', () => {
  it('produto sem regra aplicado em qualquer categoria sai da lista (ok)', () => {
    const r = checkApply(['PRODUTO NOVO ABC 10MG', 'OUTRO PRODUTO XYZ'], 'DERM', base);
    expect(r.ok).toEqual(['PRODUTO NOVO ABC 10MG', 'OUTRO PRODUTO XYZ']);
    expect(r.blocked).toEqual([]);
  });

  it('nome em branco nunca casa: bloqueia com motivo "sem-nome"', () => {
    const r = checkApply(['   ', 'PRODUTO BOM 123'], 'GEN', base);
    expect(r.ok).toEqual(['PRODUTO BOM 123']);
    expect(r.blocked).toEqual([{ produto: '   ', motivo: 'sem-nome', resultado: null }]);
  });

  it('marca exclusiva sempre vira MP: pedir outra categoria é bloqueado, MP passa', () => {
    const nome = 'CREME MARCA EXCLUSIVA ZZ 50G';
    const outra = checkApply([nome], 'DERM', base);
    expect(outra.ok).toEqual([]);
    expect(outra.blocked).toEqual([{ produto: nome, motivo: 'marca-exclusiva', resultado: 'MP' }]);
    expect(checkApply([nome], 'MP', base).ok).toEqual([nome]);
  });

  it('usa as marcas exclusivas padrão quando a lista da loja está vazia', () => {
    const marca = EXCLUSIVE_BRANDS_DEFAULT[0];
    const r = checkApply([`PRODUTO ${marca} 10G`], 'MER', { ...base, exclusiveBrands: [] });
    expect(r.blocked[0]?.motivo).toBe('marca-exclusiva');
  });

  it('código já usado por outra linha do catálogo (com nome antes na ordem) vence: bloqueia', () => {
    const inputs: ClassificationInputs = {
      ...base,
      catalog: [{ nome: 'AAA PRODUTO ANTIGO', codigo: '000123', categoria: 'GEN' }],
    };
    const codigos = new Map([['ZZZ PRODUTO NOVO', '000123']]);
    const r = checkApply(['ZZZ PRODUTO NOVO'], 'DERM', inputs, codigos);
    expect(r.ok).toEqual([]);
    expect(r.blocked).toEqual([{ produto: 'ZZZ PRODUTO NOVO', motivo: 'regra-conflitante', resultado: 'GEN' }]);
  });

  it('produto que já está no catálogo com outra categoria passa a ficar na escolhida', () => {
    const inputs: ClassificationInputs = { ...base, catalog: [{ nome: 'Dipirona 500mg', codigo: null, categoria: 'GEN' }] };
    expect(checkApply(['DIPIRONA 500MG'], 'DERM', inputs).ok).toEqual(['DIPIRONA 500MG']);
  });

  it('não altera as entradas originais', () => {
    const inputs: ClassificationInputs = { ...base, catalog: [{ nome: 'Item A', codigo: null, categoria: 'GEN' }] };
    checkApply(['Item A', 'Item B'], 'DERM', inputs);
    expect(inputs.catalog).toEqual([{ nome: 'Item A', codigo: null, categoria: 'GEN' }]);
  });
});
