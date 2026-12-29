import { describe, expect, it } from 'vitest';
import { describeRejection } from './reportClientError';

describe('describeRejection', () => {
  it('Error comum: usa a mensagem', () => {
    expect(describeRejection(new Error('falhou'))).toBe('falhou');
  });
  it('erro do Supabase (objeto, não Error): mostra mensagem e código em vez de [object Object]', () => {
    const msg = describeRejection({ message: 'canceling statement due to statement timeout', code: '57014', details: null, hint: null });
    expect(msg).toBe('canceling statement due to statement timeout | código 57014');
  });
  it('objeto sem mensagem: vira JSON; texto puro fica como está', () => {
    expect(describeRejection({ a: 1 })).toBe('{"a":1}');
    expect(describeRejection('texto')).toBe('texto');
  });
});
