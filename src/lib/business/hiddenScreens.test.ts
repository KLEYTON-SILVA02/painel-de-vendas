import { describe, expect, it } from 'vitest';
import { HIDEABLE_SCREENS, isLinkHidden, isMenuLinkHidden, isScreenHidden, validHiddenKeys } from './hiddenScreens';

describe('isScreenHidden', () => {
  it('não oculta nada com a lista vazia', () => {
    expect(isScreenHidden('/ranking', [])).toBe(false);
  });

  it('oculta o endereço exato e os sub-endereços das telas da área ADM', () => {
    expect(isScreenHidden('/admin/produtos', ['produtos'])).toBe(true);
    expect(isScreenHidden('/admin/produtos/algo', ['produtos'])).toBe(true);
  });

  it('as telas do menu lateral NÃO bloqueiam o endereço (só somem do menu)', () => {
    expect(isScreenHidden('/ranking', ['ranking'])).toBe(false);
    expect(isScreenHidden('/conquistas/figurinhas', ['conquistas'])).toBe(false);
  });

  it('não confunde Lista de Vendas com Vendas Arquivadas', () => {
    expect(isScreenHidden('/admin/vendas-arquivadas', ['vendas'])).toBe(false);
    expect(isScreenHidden('/admin/vendas', ['vendas'])).toBe(true);
    expect(isScreenHidden('/admin/vendas-arquivadas', ['vendas_arquivadas'])).toBe(true);
  });

  it('só oculta a tela marcada', () => {
    expect(isScreenHidden('/admin/auditoria', ['backup'])).toBe(false);
  });

  it('as telas essenciais nunca são ocultáveis', () => {
    const essenciais = ['/', '/admin', '/admin/importar', '/admin/configuracoes', '/admin/suporte'];
    const todas = HIDEABLE_SCREENS.map((s) => s.key);
    for (const e of essenciais) expect(isScreenHidden(e, todas)).toBe(false);
  });
});

describe('isMenuLinkHidden', () => {
  it('esconde do menu as telas das duas famílias, só as marcadas', () => {
    expect(isMenuLinkHidden('/ranking', ['ranking'])).toBe(true);
    expect(isMenuLinkHidden('/admin/uvc', ['uvc'])).toBe(true);
    expect(isMenuLinkHidden('/dinamicas', ['ranking'])).toBe(false);
    expect(isMenuLinkHidden('/ranking', [])).toBe(false);
  });
  it('Início e ADM nunca somem do menu', () => {
    const todas = HIDEABLE_SCREENS.map((s) => s.key);
    expect(isMenuLinkHidden('/', todas)).toBe(false);
    expect(isMenuLinkHidden('/admin', todas)).toBe(false);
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
