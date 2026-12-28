import { describe, expect, it } from 'vitest';
import type { Horario } from './horario';
import {
  buildTimelineCards,
  formatTimelineBadge,
  formatTimelineTotal,
  hourTicks,
  storeHoursForDate,
  timelineCategoryFromRankFilter,
  timelineDay,
  type TimelinePoint,
} from './salesTimeline';

const DAY = '2026-12-28'; // segunda-feira
const open = new Date(2026, 11, 28, 10, 0);
const close = new Date(2026, 11, 28, 22, 0);

function point(id: string, hhmm: string, totals: TimelinePoint['totals']): TimelinePoint {
  const [h, m] = hhmm.split(':').map(Number);
  return { id, capturedAt: new Date(2026, 11, 28, h, m).toISOString(), totals };
}

const t = (v: number, i = 0) => ({ v, i });

describe('timelineCategoryFromRankFilter', () => {
  it('segue o filtro do ranking: valor para as categorias, unidades para Levmel/Chip', () => {
    expect(timelineCategoryFromRankFilter('DERM')).toEqual({ key: 'DERM', unit: false });
    expect(timelineCategoryFromRankFilter('MP')).toEqual({ key: 'MP', unit: false });
    expect(timelineCategoryFromRankFilter('LEVMEL')).toEqual({ key: 'LEVMEL', unit: true });
    expect(timelineCategoryFromRankFilter('CHIP')).toEqual({ key: 'CHIP', unit: true });
  });
  it('Mercadoria Geral e Dinâmicas usam todas as vendas; DSM e UVC não têm timeline', () => {
    expect(timelineCategoryFromRankFilter('ALL')).toEqual({ key: 'ALL', unit: false });
    expect(timelineCategoryFromRankFilter('DIN:abc')).toEqual({ key: 'ALL', unit: false });
    expect(timelineCategoryFromRankFilter('DSM')).toBeNull();
    expect(timelineCategoryFromRankFilter('UVC')).toBeNull();
  });
});

describe('buildTimelineCards', () => {
  const spec = { key: 'ALL', unit: false } as const;

  it('mostra só o que cresceu entre planilhas, não o acumulado', () => {
    const cards = buildTimelineCards(
      [point('a', '11:00', { ALL: t(3200) }), point('b', '14:00', { ALL: t(8000) }), point('c', '20:30', { ALL: t(12500) })],
      spec,
      DAY,
      open,
      close,
    );
    expect(cards.map((c) => [c.label, c.delta])).toEqual([
      ['11:00', 3200],
      ['14:00', 4800],
      ['20:30', 4500],
    ]);
  });

  it('guarda o total acumulado de cada planilha (botão Total)', () => {
    const cards = buildTimelineCards(
      [point('a', '11:00', { ALL: t(10000) }), point('b', '11:25', { ALL: t(21500) }), point('c', '20:00', { ALL: t(30000) })],
      spec,
      DAY,
      open,
      close,
    );
    expect(cards.map((c) => c.total)).toEqual([10000, 21500, 30000]);
  });

  it('posiciona cada card na barra entre abertura (0) e fechamento (1)', () => {
    const [a, b] = buildTimelineCards([point('a', '10:00', { ALL: t(10) }), point('b', '16:00', { ALL: t(20) })], spec, DAY, open, close);
    expect(a.position).toBe(0);
    expect(b.position).toBeCloseTo(0.5, 5);
  });

  it('filtra por categoria usando o acumulado daquela categoria', () => {
    const points = [
      point('a', '11:00', { ALL: t(3200), DERM: t(500), MP: t(900) }),
      point('b', '14:00', { ALL: t(8000), DERM: t(1700), MP: t(900) }),
    ];
    const derm = buildTimelineCards(points, { key: 'DERM', unit: false }, DAY, open, close);
    expect(derm.map((c) => c.delta)).toEqual([500, 1200]);
    const mp = buildTimelineCards(points, { key: 'MP', unit: false }, DAY, open, close);
    expect(mp.map((c) => c.delta)).toEqual([900, 0]);
  });

  it('Levmel e Chip contam unidades (i), não reais', () => {
    const points = [
      point('a', '11:00', { ALL: t(3200, 40), LEVMEL: t(31.84, 2) }),
      point('b', '14:00', { ALL: t(8000, 90), LEVMEL: t(80, 7) }),
    ];
    const cards = buildTimelineCards(points, { key: 'LEVMEL', unit: true }, DAY, open, close);
    expect(cards.map((c) => c.delta)).toEqual([2, 5]);
  });

  it('ignora o reenvio da mesma planilha (nada mudou nas vendas totais)', () => {
    const cards = buildTimelineCards(
      [point('a', '11:00', { ALL: t(3200, 40) }), point('b', '11:20', { ALL: t(3200, 40) }), point('c', '14:00', { ALL: t(5000, 60) })],
      spec,
      DAY,
      open,
      close,
    );
    expect(cards.map((c) => c.id)).toEqual(['a', 'c']);
    expect(cards[1].delta).toBe(1800);
  });

  it('ordena por horário mesmo que os retratos cheguem fora de ordem', () => {
    const cards = buildTimelineCards([point('b', '14:00', { ALL: t(8000) }), point('a', '11:00', { ALL: t(3200) })], spec, DAY, open, close);
    expect(cards.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('mantém o delta negativo quando o ADM corrigiu vendas para menos', () => {
    const cards = buildTimelineCards([point('a', '11:00', { ALL: t(3200) }), point('b', '14:00', { ALL: t(3000) })], spec, DAY, open, close);
    expect(cards[1].delta).toBe(-200);
  });

  it('prende nas pontas e mostra a data quando a planilha foi importada fora do expediente/dia', () => {
    const late = { id: 'x', capturedAt: new Date(2026, 11, 29, 23, 4).toISOString(), totals: { ALL: t(100) } };
    const [card] = buildTimelineCards([late], spec, DAY, open, close);
    expect(card.position).toBe(1);
    expect(card.label).toBe('29/12 23:04');
  });

  it('cards próximos ficam todos na mesma linha, cada um na sua posição', () => {
    const cards = buildTimelineCards(
      [point('a', '11:00', { ALL: t(10000, 90) }), point('b', '11:25', { ALL: t(14000, 120) }), point('c', '11:40', { ALL: t(15000, 130) })],
      spec,
      DAY,
      open,
      close,
    );
    expect(cards.map((c) => c.label)).toEqual(['11:00', '11:25', '11:40']);
    expect(cards[1].position).toBeGreaterThan(cards[0].position);
    expect(cards[2].position).toBeGreaterThan(cards[1].position);
    expect('level' in cards[0]).toBe(false);
  });

  it('sem retratos, sem cards', () => {
    expect(buildTimelineCards([], spec, DAY, open, close)).toEqual([]);
  });
});

describe('storeHoursForDate', () => {
  const dia = { ativo: true, abre: '10:00', fecha: '22:00' };
  const horario = {
    dom: { ativo: false, abre: '08:00', fecha: '18:00' },
    seg: dia,
    ter: dia,
    qua: dia,
    qui: dia,
    sex: dia,
    sab: { ativo: true, abre: '09:00', fecha: '20:00' },
    feriado: { abre: '12:00', fecha: '18:00' },
  } as Horario;

  it('usa o horário do dia da semana', () => {
    const { open: o, close: c } = storeHoursForDate('2026-12-28', horario, []);
    expect([o.getHours(), c.getHours()]).toEqual([10, 22]);
  });
  it('feriado cadastrado substitui o horário da semana', () => {
    const { open: o, close: c } = storeHoursForDate('2026-12-28', horario, ['2026-12-28']);
    expect([o.getHours(), c.getHours()]).toEqual([12, 18]);
  });
  it('sem horário configurado, usa 08:00–18:00', () => {
    const { open: o, close: c } = storeHoursForDate('2026-12-28', null, null);
    expect([o.getHours(), c.getHours()]).toEqual([8, 18]);
  });
  it('fechamento antes da abertura (dado inválido) não gera barra de largura zero', () => {
    const ruim = { ...horario, seg: { ativo: true, abre: '22:00', fecha: '10:00' } } as Horario;
    const { open: o, close: c } = storeHoursForDate('2026-12-28', ruim, []);
    expect(c.getTime()).toBeGreaterThan(o.getTime());
  });
});

describe('hourTicks / timelineDay', () => {
  it('marca cada hora cheia entre abertura e fechamento', () => {
    const ticks = hourTicks(open, close);
    expect(ticks.map((x) => x.hour)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
    expect(ticks[0].position).toBe(0);
    expect(ticks.at(-1)?.position).toBe(1);
  });
  it('abertura fora da hora cheia começa na próxima hora', () => {
    const ticks = hourTicks(new Date(2026, 11, 28, 9, 30), new Date(2026, 11, 28, 12, 0));
    expect(ticks.map((x) => x.hour)).toEqual([10, 11, 12]);
  });
  it('um dia só mostra esse dia; período maior mostra o último dia que já aconteceu', () => {
    expect(timelineDay('2026-12-10', '2026-12-10', '2026-12-27')).toBe('2026-12-10');
    expect(timelineDay('2026-12-01', '2026-12-31', '2026-12-27')).toBe('2026-12-27');
    expect(timelineDay('2026-11-01', '2026-11-30', '2026-12-27')).toBe('2026-11-30');
  });
});

describe('formatTimelineBadge', () => {
  it('R$ 1.000 vira 1K, 10.000 vira 10K, 11.000 vira 11K (sem arredondar para cima)', () => {
    expect(formatTimelineBadge(1000, false)).toBe('1K');
    expect(formatTimelineBadge(10000, false)).toBe('10K');
    expect(formatTimelineBadge(10999.99, false)).toBe('10K');
    expect(formatTimelineBadge(11000, false)).toBe('11K');
    expect(formatTimelineBadge(999000, false)).toBe('999K');
  });
  it('a partir de 1 milhão vira M', () => {
    expect(formatTimelineBadge(1_000_000, false)).toBe('1M');
    expect(formatTimelineBadge(2_350_000, false)).toBe('2M');
  });
  it('abaixo de R$ 1.000 mostra <1K, e 0 quando não cresceu', () => {
    expect(formatTimelineBadge(850, false)).toBe('<1K');
    expect(formatTimelineBadge(0, false)).toBe('0');
  });
  it('correção para menos leva sinal', () => {
    expect(formatTimelineBadge(-2500, false)).toBe('-2K');
    expect(formatTimelineBadge(-300, false)).toBe('-<1K');
  });
  it('unidades (Levmel/Chip) mostram o número; milhares viram K', () => {
    expect(formatTimelineBadge(2, true)).toBe('2');
    expect(formatTimelineBadge(0, true)).toBe('0');
    expect(formatTimelineBadge(1500, true)).toBe('1K');
  });
});

describe('formatTimelineTotal', () => {
  it('milhares com uma casa, truncando', () => {
    expect(formatTimelineTotal(21500, false)).toBe('R$ 21,5K');
    expect(formatTimelineTotal(10000, false)).toBe('R$ 10K');
    expect(formatTimelineTotal(10999, false)).toBe('R$ 10,9K');
  });
  it('milhões com duas casas', () => {
    expect(formatTimelineTotal(1_350_000, false)).toBe('R$ 1,35M');
    expect(formatTimelineTotal(2_000_000, false)).toBe('R$ 2M');
  });
  it('abaixo de mil mostra o valor inteiro', () => {
    expect(formatTimelineTotal(850, false)).toBe('R$ 850');
    expect(formatTimelineTotal(0, false)).toBe('R$ 0');
  });
  it('unidades (Levmel/Chip)', () => {
    expect(formatTimelineTotal(7, true)).toBe('7 un.');
    expect(formatTimelineTotal(1500, true)).toBe('1,5K un.');
  });
});
