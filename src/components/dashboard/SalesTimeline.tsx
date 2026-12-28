import { useEffect, useMemo, useRef, useState } from 'react';
import { formatTimelineBadge, formatTimelineTotal, hourTicks, type TimelineCard } from '../../lib/business/salesTimeline';
import { fmtMoney } from '../../lib/format';

// Linha do tempo das vendas do dia (Tela Inicial, entre o ranking e a Evolução
// Diária — pedido do usuário, 2026-12-27). Só desenha: quem calcula os cards é
// buildTimelineCards (lib/business/salesTimeline.ts) e quem busca os dados é
// a DashboardPage. Cada card = uma planilha importada; o valor dentro dele é
// só o que cresceu desde a planilha anterior.
//
// Todos os cards ficam numa única linha, em cima da barra de tempo. Em repouso
// cada um é uma bolinha com o valor resumido (1K, 11K, 1M); com o mouse por
// cima (ou toque/foco no celular) a bolinha se abre no card completo, com
// horário e valor em reais, por cima dos vizinhos. Assim planilhas que entram
// perto uma da outra nunca precisam subir de fileira.

// Tamanhos de bolinha/card/letras = 40% maiores que a primeira versão (pedido do
// usuário, 2026-12-28): SCALE mexe em tudo junto.
const SCALE = 1.4;
const BALL = Math.round(28 * SCALE); // diâmetro da bolinha (39)
const OPEN_W = Math.round(108 * SCALE); // largura do card aberto (151)
const OPEN_H = Math.round(38 * SCALE); // altura do card aberto (53)
const ROW_H = OPEN_H + 4; // altura da faixa dos cards (cabe o card aberto sem cortar)
const LABEL_H = 18; // faixa extra acima das bolinhas para o total (só com o botão "Total" ligado)
const TOTALS_KEY = 'sales-timeline-show-totals'; // lembra a escolha do botão neste navegador
const TRACK_PAD = OPEN_W / 2 + 2; // folga nas pontas para o card aberto da ponta não vazar da caixa
const NEON = '#00f0ff';
const GREEN = '#14ff00';
const ROSE = '#fb7185';
const AMBER = '#fbbf24';

export interface SalesTimelineProps {
  /** Título curto do filtro ativo (ex.: "Marcas Exclusivas"). */
  categoryLabel: string;
  /** Levmel/Chip: valores em unidades, não em R$. */
  unit: boolean;
  /** Data mostrada, já formatada (ex.: "Seg 28/12/2026"). */
  dayLabel: string;
  open: Date;
  close: Date;
  cards: TimelineCard[];
  /** A data mostrada é hoje? Então a barra marca "agora" e avança sozinha a cada minuto. */
  isToday: boolean;
  /** Só para testes/prévia: fixa o "agora" em vez de usar o relógio. */
  nowOverride?: Date;
  /** Só para testes/prévia: abre o card com esse id sem precisar do mouse. */
  forceOpenId?: string;
  /** Só para testes/prévia: força o botão "Total" ligado/desligado em vez de ler a escolha salva. */
  forceShowTotals?: boolean;
  loading?: boolean;
}

function fmtDelta(delta: number, unit: boolean): string {
  const sign = delta > 0 ? '+' : '';
  return unit ? `${sign}${delta} un.` : `${sign}${fmtMoney(delta)}`;
}

/** Relógio que só anda quando precisa (dia de hoje), atualizando a cada minuto. */
function useMinuteClock(active: boolean, override?: Date): Date | null {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active || override) return;
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, [active, override]);
  if (!active) return null;
  return override ?? now;
}

/** Botão liga/desliga do "Total": lembra a escolha no navegador (localStorage). */
function useStoredToggle(key: string): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const set = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(key, v ? '1' : '0');
    } catch {
      // navegador sem armazenamento: vale só nesta visita
    }
  };
  return [on, set];
}

/** Largura estimada (px) do texto do total, para esconder os que se sobrepõem. */
function labelWidth(text: string): number {
  return text.length * 6.6 + 8;
}

export function SalesTimeline({ categoryLabel, unit, dayLabel, open, close, cards, isToday, nowOverride, forceOpenId, forceShowTotals, loading }: SalesTimelineProps) {
  const now = useMinuteClock(isToday, nowOverride);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [storedTotals, setStoredTotals] = useStoredToggle(TOTALS_KEY);
  const showTotals = forceShowTotals ?? storedTotals;
  const rowRef = useRef<HTMLDivElement>(null);
  const [rowW, setRowW] = useState(0);
  useEffect(() => {
    const el = rowRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setRowW(el.clientWidth));
    ro.observe(el);
    setRowW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const openId = forceOpenId ?? activeId;
  // Totais que cabem sem se atropelar. A bolinha em foco (mouse/toque) tem prioridade:
  // o total dela sempre aparece e os vizinhos que encostariam somem enquanto isso.
  const visibleTotals = useMemo(() => {
    const out = new Set<string>();
    if (!showTotals) return out;
    const placed: Array<[number, number]> = [];
    const fits = (x: number, w: number) => placed.every(([l, r]) => x + w / 2 + 4 <= l || x - w / 2 >= r + 4);
    const sorted = [...cards].sort((a, b) => a.position - b.position);
    const order = [...sorted.filter((c) => c.id === openId), ...sorted.filter((c) => c.id !== openId)];
    for (const c of order) {
      const w = labelWidth(formatTimelineTotal(c.total, unit));
      const x = c.position * rowW;
      if (fits(x, w)) {
        out.add(c.id);
        placed.push([x - w / 2, x + w / 2]);
      }
    }
    return out;
  }, [showTotals, cards, unit, rowW, openId]);
  const ticks = useMemo(() => hourTicks(open, close), [open, close]);
  const total = cards.reduce((a, c) => a + c.delta, 0);
  const span = close.getTime() - open.getTime();
  const nowPos = now && span > 0 ? (now.getTime() - open.getTime()) / span : null;
  const showNow = nowPos !== null && nowPos >= 0 && nowPos <= 1;
  const pct = (p: number) => `${(p * 100).toFixed(3)}%`;

  return (
    <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/60 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5">
        <h3 className="text-cyan-400 font-semibold text-xs">⏱️ Linha do tempo das vendas</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: 10, color: '#8b90bf' }}>
          <button
            type="button"
            role="switch"
            aria-checked={showTotals}
            title="Mostrar o total acumulado do dia em cada planilha, acima da bolinha"
            onClick={() => setStoredTotals(!showTotals)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '1px 8px 1px 3px',
              borderRadius: 999,
              border: `1px solid ${showTotals ? NEON : '#334155'}`,
              background: showTotals ? 'rgba(0,240,255,.10)' : 'transparent',
              color: showTotals ? NEON : '#8b90bf',
              fontSize: 10,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <span
              aria-hidden="true"
              style={{ position: 'relative', width: 22, height: 12, borderRadius: 999, background: showTotals ? NEON : '#334155', transition: 'background .14s ease' }}
            >
              <span style={{ position: 'absolute', top: 2, left: showTotals ? 12 : 2, width: 8, height: 8, borderRadius: '50%', background: '#0b1226', transition: 'left .14s ease' }} />
            </span>
            Total por planilha
          </button>
          <span style={{ color: '#475569' }}>•</span>
          <span>{dayLabel}</span>
          <span style={{ color: '#475569' }}>•</span>
          <span style={{ color: NEON, fontWeight: 700 }}>{categoryLabel}</span>
          {cards.length > 0 && (
            <>
              <span style={{ color: '#475569' }}>•</span>
              <span>
                Total no dia: <b style={{ color: GREEN }}>{unit ? `${total} un.` : fmtMoney(total)}</b>
              </span>
            </>
          )}
        </div>
      </div>

      <div style={{ overflowX: 'auto', overflowY: 'hidden' }}>
        <div style={{ minWidth: 720, padding: `0 ${TRACK_PAD}px` }}>
          {/* Faixa única: barra de tempo (abertura → fechamento) com as bolinhas em cima */}
          <div style={{ paddingTop: showTotals ? LABEL_H : 0 }}>
          <div ref={rowRef} style={{ position: 'relative', height: ROW_H }}>
            {/* Total acumulado do dia em cada planilha, logo acima da bolinha (botão "Total por planilha") */}
            {showTotals &&
              cards
                .filter((c) => visibleTotals.has(c.id))
                .map((c) => (
                  <span
                    key={`total-${c.id}`}
                    style={{
                      position: 'absolute',
                      left: pct(c.position),
                      top: -LABEL_H,
                      height: LABEL_H,
                      transform: 'translateX(-50%)',
                      display: 'flex',
                      alignItems: 'center',
                      fontSize: 11,
                      fontWeight: 800,
                      color: NEON,
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      textShadow: '0 0 6px rgba(0,240,255,.35)',
                    }}
                  >
                    {formatTimelineTotal(c.total, unit)}
                  </span>
                ))}
            <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 6, marginTop: -3, borderRadius: 999, background: '#1e293b' }}>
              {showNow && (
                <div
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct(nowPos), borderRadius: 999, background: 'linear-gradient(90deg, #00f0ff55, #a82bff88)' }}
                />
              )}
            </div>
            {showNow && (
              <span
                aria-hidden="true"
                title="Agora"
                style={{ position: 'absolute', left: pct(nowPos), top: '50%', height: 18, marginTop: -9, width: 2, transform: 'translateX(-50%)', background: AMBER, borderRadius: 2 }}
              />
            )}
            {cards.length === 0 && (
              <p style={{ position: 'absolute', left: 0, right: 0, top: 0, margin: 0, textAlign: 'center', fontSize: 11, lineHeight: '14px', color: '#64748b' }}>
                {loading ? 'Carregando…' : 'Nenhuma planilha importada neste dia ainda.'}
              </p>
            )}
            {cards.map((c) => {
              const color = c.delta < 0 ? ROSE : GREEN;
              const isOpen = openId === c.id;
              const full = `${c.label} — ${fmtDelta(c.delta, unit)} (total do dia: ${formatTimelineTotal(c.total, unit)})`;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={full}
                  aria-label={`Planilha das ${full}`}
                  aria-expanded={isOpen}
                  onMouseEnter={() => setActiveId(c.id)}
                  onMouseLeave={() => setActiveId((cur) => (cur === c.id ? null : cur))}
                  onFocus={() => setActiveId(c.id)}
                  onBlur={() => setActiveId((cur) => (cur === c.id ? null : cur))}
                  onClick={() => setActiveId((cur) => (cur === c.id ? null : c.id))}
                  style={{
                    position: 'absolute',
                    left: pct(c.position),
                    top: '50%',
                    width: isOpen ? OPEN_W : BALL,
                    height: isOpen ? OPEN_H : BALL,
                    transform: 'translate(-50%, -50%)',
                    zIndex: isOpen ? 30 : 1,
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 2,
                    padding: 0,
                    cursor: 'pointer',
                    borderRadius: isOpen ? 14 : BALL / 2,
                    border: `2px solid ${color}99`,
                    background: isOpen ? 'rgba(2,6,23,.97)' : '#0b1226',
                    boxShadow: `0 0 ${isOpen ? 14 : 8}px ${color}40`,
                    color,
                    fontFamily: 'inherit',
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    transition: 'width .14s ease, height .14s ease, border-radius .14s ease',
                  }}
                >
                  {isOpen ? (
                    <>
                      <span style={{ fontSize: 14, fontWeight: 700, color: NEON }}>{c.label}</span>
                      <span style={{ fontSize: 17, fontWeight: 800 }}>{fmtDelta(c.delta, unit)}</span>
                    </>
                  ) : (
                    <span style={{ fontSize: 14, fontWeight: 800 }}>{formatTimelineBadge(c.delta, unit)}</span>
                  )}
                </button>
              );
            })}
          </div>
          </div>

          {/* Régua de horas */}
          <div style={{ position: 'relative', height: 18, marginTop: 2 }}>
            {ticks.map((t) => (
              <div key={t.hour} style={{ position: 'absolute', left: pct(t.position), top: 0, transform: 'translateX(-50%)', textAlign: 'center', lineHeight: 1 }}>
                <div style={{ width: 1, height: 3, margin: '0 auto 1px', background: '#475569' }} />
                <span style={{ fontSize: 9, color: '#8b90bf' }}>{t.hour}h</span>
              </div>
            ))}
            {showNow && (
              <span style={{ position: 'absolute', left: pct(nowPos), top: 0, transform: 'translateX(-50%)', fontSize: 8, fontWeight: 700, lineHeight: '12px', color: AMBER, background: '#0f172a', padding: '0 3px', letterSpacing: '.06em', textTransform: 'uppercase' }}>
                agora
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
