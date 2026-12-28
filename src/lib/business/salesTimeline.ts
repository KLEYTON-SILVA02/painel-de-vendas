// Timeline de vendas da Tela Inicial (pedido do usuário, 2026-12-27): uma barra
// do horário de abertura ao de fechamento da loja, com um card por planilha de
// vendas importada no dia. O valor de cada card é só o que CRESCEU desde a
// planilha anterior (nunca o acumulado) — a primeira planilha do dia mostra o
// vendido desde a abertura.
//
// Os "retratos" vêm de sales_timeline_points (migration 0118): a cada
// importação o banco guarda o ACUMULADO do dia por categoria; aqui a diferença
// entre dois retratos seguidos vira o card. Funções puras, sem tela nem banco.
import type { RankFilter } from '../../routes/DateRangeContext';
import { DIA_KEYS, type Horario } from './horario';

/** Categorias guardadas em cada retrato ('ALL' = todas as vendas do dia). */
export type TimelineCategory = 'ALL' | 'DERM' | 'GEN' | 'MP' | 'LEVMEL' | 'CHIP';

export interface TimelineTotals {
  /** Valor vendido em R$. */
  v: number;
  /** Itens (unidades) vendidos. */
  i: number;
}

export interface TimelinePoint {
  id: string;
  /** Momento em que a planilha foi importada (timestamp ISO completo). */
  capturedAt: string;
  /** Acumulado do dia nesse momento, por categoria. */
  totals: Partial<Record<TimelineCategory | 'MER', TimelineTotals>>;
}

export interface TimelineCategorySpec {
  key: TimelineCategory;
  /** Levmel/Chip são acompanhados em unidades, não em R$ (mesma regra do ranking e do gráfico de Evolução Diária). */
  unit: boolean;
}

/** Qual categoria a timeline segue para cada filtro do ranking. DSM e UVC não
 * vêm das vendas (são conversões e razão de atendimentos), então não têm
 * timeline (null). Dinâmicas caem em "todas as vendas", igual ao gráfico de
 * Evolução Diária. */
export function timelineCategoryFromRankFilter(rankFilter: RankFilter): TimelineCategorySpec | null {
  if (rankFilter === 'DSM' || rankFilter === 'UVC') return null;
  if (rankFilter === 'LEVMEL' || rankFilter === 'CHIP') return { key: rankFilter, unit: true };
  if (rankFilter === 'DERM' || rankFilter === 'GEN' || rankFilter === 'MP') return { key: rankFilter, unit: false };
  return { key: 'ALL', unit: false };
}

export interface TimelineCard {
  id: string;
  at: Date;
  /** Quanto cresceu desde a planilha anterior (R$ ou unidades). Pode ser negativo se o ADM corrigiu vendas para menos. */
  delta: number;
  /** Total acumulado do dia (R$ ou unidades) no momento dessa planilha — o botão "Total" da timeline mostra este valor. */
  total: number;
  /** Posição na barra, de 0 (abertura) a 1 (fechamento). Horários fora do expediente ficam presos nas pontas. */
  position: number;
  /** "14:00", ou "27/12 23:04" quando a planilha foi importada em outro dia que não o das vendas. */
  label: string;
}

function totalOf(point: TimelinePoint, spec: TimelineCategorySpec): number {
  const t = point.totals[spec.key];
  return (spec.unit ? t?.i : t?.v) ?? 0;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Horário de abertura e fechamento da loja numa data (YYYY-MM-DD), com o
 * mesmo critério do relógio do topo (ClosingClock): feriado cadastrado
 * substitui o horário da semana; sem horário válido, usa 08:00–18:00. */
export function storeHoursForDate(
  dateISO: string,
  horario: Horario | null | undefined,
  feriadosDatas: string[] | null | undefined,
): { open: Date; close: Date } {
  const [y, m, d] = dateISO.split('-').map(Number);
  const base = new Date(y, (m || 1) - 1, d || 1);
  const isFeriado = !!feriadosDatas?.includes(dateISO);
  const cfg = isFeriado ? horario?.feriado : horario?.[DIA_KEYS[base.getDay()]];
  const parse = (hhmm: string | undefined, fallback: string): [number, number] => {
    const [h, mm] = (hhmm || fallback).split(':').map(Number);
    return [Number.isFinite(h) ? h : 0, Number.isFinite(mm) ? mm : 0];
  };
  const [ah, am] = parse(cfg?.abre, '08:00');
  const [fh, fm] = parse(cfg?.fecha, '18:00');
  const open = new Date(y, (m || 1) - 1, d || 1, ah, am, 0, 0);
  let close = new Date(y, (m || 1) - 1, d || 1, fh, fm, 0, 0);
  // Fecha "antes" de abrir (dado inválido): usa 18:00/o fim do dia para a barra nunca ter largura zero ou negativa.
  if (close.getTime() <= open.getTime()) close = new Date(y, (m || 1) - 1, d || 1, 23, 59, 0, 0);
  return { open, close };
}

/** Monta os cards do dia para a categoria escolhida. `points` pode vir em
 * qualquer ordem. Retratos que não mudaram nada em relação ao anterior (vendas
 * totais iguais) são ignorados — são reenvios da mesma planilha. */
export function buildTimelineCards(
  points: TimelinePoint[],
  spec: TimelineCategorySpec,
  dateISO: string,
  open: Date,
  close: Date,
): TimelineCard[] {
  const sorted = [...points].sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime());
  const span = close.getTime() - open.getTime();
  const cards: TimelineCard[] = [];
  let prevAll = { v: 0, i: 0 };
  let prevValue = 0;

  sorted.forEach((point) => {
    const at = new Date(point.capturedAt);
    const all = point.totals.ALL ?? { v: 0, i: 0 };
    const value = totalOf(point, spec);
    const unchanged = Math.abs(all.v - prevAll.v) < 0.005 && all.i === prevAll.i;
    const wasFirst = cards.length === 0 && prevAll.v === 0 && prevAll.i === 0;
    prevAll = all;
    if (unchanged && !wasFirst) return;
    if (Number.isNaN(at.getTime())) return;

    const delta = value - prevValue;
    prevValue = value;

    const raw = span > 0 ? (at.getTime() - open.getTime()) / span : 0.5;
    const position = Math.min(1, Math.max(0, raw));
    const sameDay =
      `${at.getFullYear()}-${pad2(at.getMonth() + 1)}-${pad2(at.getDate())}` === dateISO;
    const time = `${pad2(at.getHours())}:${pad2(at.getMinutes())}`;
    const label = sameDay ? time : `${pad2(at.getDate())}/${pad2(at.getMonth() + 1)} ${time}`;

    cards.push({ id: point.id, at, delta, total: value, position, label });
  });

  return cards;
}

/** Marcas de hora cheia para a régua da barra (ex.: 10h, 11h… 22h), só as que
 * cabem entre a abertura e o fechamento. */
export function hourTicks(open: Date, close: Date): { hour: number; position: number }[] {
  const span = close.getTime() - open.getTime();
  if (span <= 0) return [];
  const ticks: { hour: number; position: number }[] = [];
  const first = new Date(open);
  first.setMinutes(0, 0, 0);
  if (first.getTime() < open.getTime()) first.setHours(first.getHours() + 1);
  for (let t = new Date(first); t.getTime() <= close.getTime(); t.setHours(t.getHours() + 1)) {
    ticks.push({ hour: t.getHours(), position: (t.getTime() - open.getTime()) / span });
  }
  return ticks;
}

/** Dia que a timeline mostra: o período filtrado quando é um dia só; quando é
 * um período maior (mês, semana), o último dia dele que já aconteceu. */
export function timelineDay(dashFrom: string, dashTo: string, todayISO: string): string {
  if (dashFrom === dashTo) return dashFrom;
  return dashTo > todayISO ? todayISO : dashTo;
}

/** Texto curto da bolinha (estado "fechado" do card): R$ 1.000 = "1K", 11.000 =
 * "11K", 1 milhão = "1M". Só a parte inteira, sem arredondar para cima (10.999
 * ainda é "10K"). Abaixo de R$ 1.000 vira "<1K" (e "0" quando não cresceu
 * nada). Em unidades (Levmel/Chip) mostra o número como está até 999 e usa
 * K/M acima disso. Negativo (correção do ADM) leva "-". */
export function formatTimelineBadge(delta: number, unit: boolean): string {
  const abs = Math.abs(delta);
  const sign = delta < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${Math.floor(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}${Math.floor(abs / 1_000)}K`;
  if (unit) return `${sign}${Math.floor(abs)}`;
  return abs < 0.005 ? '0' : `${sign}<1K`;
}

function trunc(n: number, decimals: number): string {
  const f = 10 ** decimals;
  return String(Math.floor(n * f) / f).replace('.', ',');
}

/** Texto curto do TOTAL acumulado (botão "Total" da timeline), mais preciso que
 * a bolinha: milhares com 1 casa (21,5K) e milhões com 2 (1,35M), sempre
 * truncando (nunca arredonda para cima). Em reais leva "R$"; em unidades
 * (Levmel/Chip) leva "un.". */
export function formatTimelineTotal(total: number, unit: boolean): string {
  const abs = Math.abs(total);
  const sign = total < 0 ? '-' : '';
  const suffix = unit ? ' un.' : '';
  const prefix = unit ? '' : 'R$ ';
  if (abs >= 1_000_000) return `${sign}${prefix}${trunc(abs / 1_000_000, 2)}M${suffix}`;
  if (abs >= 1_000) return `${sign}${prefix}${trunc(abs / 1_000, 1)}K${suffix}`;
  return `${sign}${prefix}${trunc(abs, 0)}${suffix}`;
}
