import { useEffect, useMemo, useState } from 'react';
import { hourTicks, type TimelineCard } from '../../lib/business/salesTimeline';
import { fmtMoney } from '../../lib/format';

// Linha do tempo das vendas do dia (Tela Inicial, entre o ranking e a Evolução
// Diária — pedido do usuário, 2026-12-27). Só desenha: quem calcula os cards é
// buildTimelineCards (lib/business/salesTimeline.ts) e quem busca os dados é
// a DashboardPage. Cada card = uma planilha importada; o valor dentro dele é
// só o que cresceu desde a planilha anterior.
//
// Compacta de propósito (pedido do usuário): precisa caber no espaço que sobra
// embaixo do ranking para ficar sempre visível na Tela Inicial, sem rolar.
// Com 1 fileira de cards fica em ~105px; cada fileira extra (só aparece quando
// duas planilhas entram muito perto uma da outra) soma ~38px.

const CARD_W = 104;
const LEVEL_H = 38; // altura de uma fileira de cards (horário + caixa + respiro)
const STEM_BASE = 6; // haste mínima entre o card e a barra
const EMPTY_H = 26; // altura da faixa de cards quando ainda não há nenhuma planilha
const TRACK_PAD = CARD_W / 2 + 2; // folga nas pontas para o card da ponta não vazar da caixa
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

export function SalesTimeline({ categoryLabel, unit, dayLabel, open, close, cards, isToday, nowOverride, loading }: SalesTimelineProps) {
  const now = useMinuteClock(isToday, nowOverride);
  const ticks = useMemo(() => hourTicks(open, close), [open, close]);
  const maxLevel = cards.reduce((m, c) => Math.max(m, c.level), 0);
  const total = cards.reduce((a, c) => a + c.delta, 0);
  const span = close.getTime() - open.getTime();
  const nowPos = now && span > 0 ? (now.getTime() - open.getTime()) / span : null;
  const showNow = nowPos !== null && nowPos >= 0 && nowPos <= 1;
  const cardsHeight = cards.length ? (maxLevel + 1) * LEVEL_H + STEM_BASE : EMPTY_H;
  const pct = (p: number) => `${(p * 100).toFixed(3)}%`;

  return (
    <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/60 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5">
        <h3 className="text-cyan-400 font-semibold text-xs">⏱️ Linha do tempo das vendas</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: 10, color: '#8b90bf' }}>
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
          <div style={{ position: 'relative', height: cardsHeight }}>
            {cards.length === 0 && (
              <p style={{ position: 'absolute', inset: 0, margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#64748b' }}>
                {loading ? 'Carregando…' : 'Nenhuma planilha importada neste dia ainda.'}
              </p>
            )}
            {/* Haste de cada card até a barra (atrás dos cards) */}
            {cards.map((c) => (
              <div
                key={`stem-${c.id}`}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: pct(c.position),
                  bottom: 0,
                  width: 1,
                  height: STEM_BASE + c.level * LEVEL_H + 3,
                  background: `${c.delta < 0 ? ROSE : GREEN}59`,
                }}
              />
            ))}
            {cards.map((c) => {
              const color = c.delta < 0 ? ROSE : GREEN;
              return (
                <div
                  key={c.id}
                  title={`${c.label} — ${fmtDelta(c.delta, unit)} desde a planilha anterior`}
                  style={{
                    position: 'absolute',
                    left: pct(c.position),
                    bottom: STEM_BASE + c.level * LEVEL_H,
                    width: CARD_W,
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: 10, fontWeight: 700, color: NEON, lineHeight: 1, marginBottom: 2 }}>{c.label}</span>
                  <div
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '3px 2px',
                      textAlign: 'center',
                      borderRadius: 8,
                      border: `1px solid ${color}66`,
                      background: 'rgba(2,6,23,.85)',
                      boxShadow: `0 0 6px ${color}2e`,
                      color,
                      fontSize: 11,
                      fontWeight: 800,
                      lineHeight: 1.1,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {fmtDelta(c.delta, unit)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Barra de tempo: abertura → fechamento */}
          <div style={{ position: 'relative', height: 6, borderRadius: 999, background: '#1e293b' }}>
            {showNow && (
              <div
                aria-hidden="true"
                style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: pct(nowPos), borderRadius: 999, background: 'linear-gradient(90deg, #00f0ff55, #a82bff88)' }}
              />
            )}
            {cards.map((c) => (
              <span
                key={`dot-${c.id}`}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: pct(c.position),
                  top: '50%',
                  width: 9,
                  height: 9,
                  transform: 'translate(-50%, -50%)',
                  borderRadius: '50%',
                  background: c.delta < 0 ? ROSE : NEON,
                  boxShadow: `0 0 5px ${c.delta < 0 ? ROSE : NEON}`,
                  border: '2px solid #0f172a',
                }}
              />
            ))}
            {showNow && (
              <span
                aria-hidden="true"
                title="Agora"
                style={{ position: 'absolute', left: pct(nowPos), top: -3, bottom: -3, width: 2, transform: 'translateX(-50%)', background: AMBER, borderRadius: 2 }}
              />
            )}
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
