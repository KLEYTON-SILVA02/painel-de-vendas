import { describe, expect, it } from 'vitest';
import { HIDEABLE_SCREENS, isLinkHidden, isScreenHidden, validHiddenKeys } from './hiddenScreens';

describe('isScreenHidden', () => {
  it('não oculta nada com a lista vazia', () => {
    expect(isScreenHidden('/ranking', [])).toBe(false);
  });

  it('oculta o endereço exato e os sub-endereços', () => {
    expect(isScreenHidden('/conquistas', ['conquistas'])).toBe(true);
    expect(isScreenHidden('/conquistas/figurinhas', ['conquistas'])).toBe(true);
  });

  it('não confunde Lista de Vendas com Vendas Arquivadas', () => {
    expect(isScreenHidden('/admin/vendas-arquivadas', ['vendas'])).toBe(false);
    expect(isScreenHidden('/admin/vendas', ['vendas'])).toBe(true);
    expect(isScreenHidden('/admin/vendas-arquivadas', ['vendas_arquivadas'])).toBe(true);
  });

  it('só oculta a tela marcada', () => {
    expect(isScreenHidden('/ranking', ['dinamicas'])).toBe(false);
  });

  it('as telas essenciais nunca são ocultáveis', () => {
    const essenciais = ['/', '/admin', '/admin/importar', '/admin/configuracoes', '/admin/suporte'];
    const todas = HIDEABLE_SCREENS.map((s) => s.key);
    for (const e of essenciais) expect(isScreenHidden(e, todas)).toBe(false);
  });
});

describe('isLinkHidden / validHiddenKeys', () => {
  it('link segue a mesma regra do endereço', () => {
    expect(isLinkHidden('/admin/auditoria', ['auditoria'])).toBe(true);
    expect(isLinkHidden('/admin/produtos', ['auditoria'])).toBe(false);
  });

  it('descarta chaves desconhecidas', () => {
    expect(validHiddenKeys(['ranking', 'xyz', 'adm'])).toEqual(['ranking']);
    expect(validHiddenKeys(undefined)).toEqual([]);
  });

  it('não há chave nem endereço repetido na lista', () => {
    const keys = HIDEABLE_SCREENS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    const paths = HIDEABLE_SCREENS.flatMap((s) => s.paths);
    expect(new Set(paths).size).toBe(paths.length);
  });
});
