/** Utilidades de lote usadas pelas gravações em massa (reclassificação). */

/** Divide uma lista em pedaços de no máximo `size` itens. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const n = Math.max(1, Math.floor(size));
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

/** Roda `fn` para cada item com no máximo `limit` execuções ao mesmo tempo.
 * Para no primeiro erro (as que já estavam em andamento terminam) e o repassa. */
export async function runLimited<T>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failed = false;
  let firstError: unknown;
  const worker = async () => {
    while (!failed) {
      const i = next++;
      if (i >= items.length) return;
      try {
        await fn(items[i], i);
      } catch (err) {
        if (!failed) {
          failed = true;
          firstError = err;
        }
        return;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length || 1)) }, worker));
  if (failed) throw firstError;
}

/** Tenta de novo uma vez (com pequena espera) — cobre falha passageira de rede. */
export async function withRetry<T>(fn: () => Promise<T>, waitMs = 600): Promise<T> {
  try {
    return await fn();
  } catch {
    await new Promise((r) => setTimeout(r, waitMs));
    return fn();
  }
}
