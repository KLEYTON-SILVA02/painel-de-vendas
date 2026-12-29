import { describe, expect, it } from 'vitest';
import { chunk, runLimited, withRetry } from './batch';

describe('chunk', () => {
  it('divide em pedaços do tamanho pedido', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
    expect(chunk([1, 2], 0)).toEqual([[1], [2]]);
  });
});

describe('runLimited', () => {
  it('nunca passa do limite de execuções simultâneas e processa todos', async () => {
    let ativos = 0;
    let pico = 0;
    const feitos: number[] = [];
    await runLimited([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      ativos++;
      pico = Math.max(pico, ativos);
      await new Promise((r) => setTimeout(r, 5));
      feitos.push(n);
      ativos--;
    });
    expect(pico).toBeLessThanOrEqual(3);
    expect(feitos.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('repassa o primeiro erro e não inicia novos itens depois dele', async () => {
    const iniciados: number[] = [];
    await expect(
      runLimited([1, 2, 3, 4, 5, 6], 1, async (n) => {
        iniciados.push(n);
        if (n === 2) throw new Error('falhou');
      }),
    ).rejects.toThrow('falhou');
    expect(iniciados).toEqual([1, 2]);
  });

  it('lista vazia termina sem erro', async () => {
    await expect(runLimited([], 3, async () => {})).resolves.toBeUndefined();
  });
});

describe('withRetry', () => {
  it('tenta de novo uma vez e devolve o resultado', async () => {
    let n = 0;
    const r = await withRetry(async () => {
      if (++n === 1) throw new Error('rede');
      return 'ok';
    }, 1);
    expect(r).toBe('ok');
    expect(n).toBe(2);
  });
  it('se falhar de novo, repassa o erro', async () => {
    await expect(withRetry(async () => { throw new Error('sempre'); }, 1)).rejects.toThrow('sempre');
  });
});
