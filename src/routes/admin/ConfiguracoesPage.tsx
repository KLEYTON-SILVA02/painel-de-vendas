import { useEffect, useRef, useState } from 'react';
import { HelpTip } from '../../components/HelpTip';
import { errorMessage } from '../../lib/errors';
import { PageLoading } from '../../components/PageLoading';
import { ReauthModal } from '../../components/ReauthModal';
import { useAuth } from '../../auth/AuthContext';
import { DIA_KEYS, DIA_LABELS, type DiaKey } from '../../lib/business/horario';
import type { Json } from '../../types/database';
import { monthName } from '../../lib/format';
import { monthFirstISO, monthLastISO } from '../../lib/dateRange';
import {
  useAddSpecialListProduct,
  useBulkDeleteTable,
  useCreateNotificationSchedule,
  useDeleteNotificationSchedule,
  useDeleteSpecialListProduct,
  useSetImportFieldOverride,
  useUpdateNotificationSchedule,
  useUpdateOwnAdminUsername,
  useUpdateStoreSettings,
  type BulkDeletableTable,
} from '../../lib/mutations';
import { FIELD_NAMES, type ImportField } from '../../lib/business/importMapping';
import { HIDEABLE_SCREENS, type HideableScreen } from '../../lib/business/hiddenScreens';
import { useHiddenScreens } from '../../lib/useHiddenScreens';
import {
  countRowsInRange,
  useImportFieldOverrides,
  useNotificationSchedules,
  useSpecialListRows,
  useStoreSettings,
} from '../../lib/queries';
import { uploadRankingPodiumBackground } from '../../lib/storage';
import podiumPremiumBg from '../../assets/ranking/podium-premium-bg.webp';
import {
  DEFAULT_PODIUM_SPOTS,
  PODIUM_BG_RATIO,
  type PodiumRankSpot,
  type PodiumSpots,
} from '../../components/ranking/PodiumSplit';

// Keyword lists only ever render a bounded page at a time — a store that's
// accumulated hundreds/thousands of Levmel/Chip keywords over time (bulk
// imports, years of manual additions, never pruned) would otherwise render
// every single one as its own DOM node + click handler on every load of
// this screen, which is real, avoidable jank for no benefit (an ADM
// reviewing this list isn't scanning all of them at once anyway).
const KEYWORD_PAGE_SIZE = 100;

export function ConfiguracoesPage() {
  const { profile } = useAuth();
  const { data: rows } = useSpecialListRows();
  const { data: storeSettings } = useStoreSettings();
  const addProduct = useAddSpecialListProduct(profile?.store_id);
  const deleteProduct = useDeleteSpecialListProduct();

  const [levmelInput, setLevmelInput] = useState('');
  const [chipInput, setChipInput] = useState('');
  const [levmelShown, setLevmelShown] = useState(KEYWORD_PAGE_SIZE);
  const [chipShown, setChipShown] = useState(KEYWORD_PAGE_SIZE);

  if (!rows || !storeSettings) return <PageLoading />;
  const levmel = rows.filter((r) => r.tipo === 'levmel');
  const chip = rows.filter((r) => r.tipo === 'chip');

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <h3 className="text-purple-400 font-semibold mb-1">🎯 Filtros especiais do Ranking — Levmel &amp; Chip</h3>
        <p className="text-xs text-slate-500 mb-3">
          Cadastre os produtos que cada botão de filtro rápido do Ranking deve identificar na lista de vendas.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Produtos "Levmel"</label>
            <div className="flex gap-2">
              <input value={levmelInput} onChange={(e) => setLevmelInput(e.target.value)} placeholder="nome do produto" className="input flex-1" />
              <button
                onClick={() => {
                  if (!levmelInput.trim()) return;
                  addProduct.mutate({ tipo: 'levmel', nome: levmelInput.trim() });
                  setLevmelInput('');
                }}
                className="rounded-md bg-amber-500 text-slate-950 px-3 py-1.5 text-xs font-medium"
              >
                + Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {levmel.length === 0 ? (
                <span className="text-xs text-slate-500">Nenhum produto cadastrado.</span>
              ) : (
                levmel.slice(0, levmelShown).map((p) => (
                  <span key={p.id} className="text-xs bg-slate-800 rounded-full px-2 py-1 flex items-center gap-1.5">
                    {p.nome}
                    <button onClick={() => deleteProduct.mutate(p.id)} className="text-slate-500 hover:text-rose-400">
                      ✕
                    </button>
                  </span>
                ))
              )}
              {levmel.length > levmelShown && (
                <button
                  onClick={() => setLevmelShown((n) => n + KEYWORD_PAGE_SIZE)}
                  className="text-xs text-cyan-400 rounded-full px-2 py-1 border border-cyan-800"
                >
                  Mostrar mais ({levmel.length - levmelShown})
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Produtos "Chip"</label>
            <div className="flex gap-2">
              <input value={chipInput} onChange={(e) => setChipInput(e.target.value)} placeholder="nome do produto" className="input flex-1" />
              <button
                onClick={() => {
                  if (!chipInput.trim()) return;
                  addProduct.mutate({ tipo: 'chip', nome: chipInput.trim() });
                  setChipInput('');
                }}
                className="rounded-md bg-amber-500 text-slate-950 px-3 py-1.5 text-xs font-medium"
              >
                + Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {chip.length === 0 ? (
                <span className="text-xs text-slate-500">Nenhum produto cadastrado.</span>
              ) : (
                chip.slice(0, chipShown).map((p) => (
                  <span key={p.id} className="text-xs bg-slate-800 rounded-full px-2 py-1 flex items-center gap-1.5">
                    {p.nome}
                    <button onClick={() => deleteProduct.mutate(p.id)} className="text-slate-500 hover:text-rose-400">
                      ✕
                    </button>
                  </span>
                ))
              )}
              {chip.length > chipShown && (
                <button
                  onClick={() => setChipShown((n) => n + KEYWORD_PAGE_SIZE)}
                  className="text-xs text-cyan-400 rounded-full px-2 py-1 border border-cyan-800"
                >
                  Mostrar mais ({chip.length - chipShown})
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <RankingAppearanceCard />

      <NotificationSchedulesCard />

      <ImportNotificationToggleCard />

      <ImportColumnsCard />

      <HiddenScreensCard />

      <AccessCard />

      <DangerZoneCard />
    </div>
  );
}

/** Ocultar telas pouco usadas (store_settings.hidden_screens, migration 0116).
 * Vale para a loja toda. A tela oculta some do menu e dos cards do ADM e o
 * endereço dela volta para o Início — assim ela nem chega a abrir nem a carregar
 * dados. Nada é apagado; é só desmarcar para a tela voltar. Início, ADM,
 * Importar, Configurações e Suporte não entram na lista, para ninguém se trancar. */
function HiddenScreensCard() {
  const { profile } = useAuth();
  const hidden = useHiddenScreens();
  const update = useUpdateStoreSettings(profile?.store_id);

  function toggle(key: string) {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
    update.mutate({ hidden_screens: next });
  }

  // Só as telas da área ADM moram aqui; Ranking/Dinâmicas/Conquistas/UVC/Tutoriais
  // se ocultam do menu em ADM > Nomes das Categorias.
  const grupos: { titulo: string; itens: HideableScreen[] }[] = [
    { titulo: 'Área ADM', itens: HIDEABLE_SCREENS.filter((x) => x.grupo === 'adm') },
  ];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h3 className="text-cyan-400 font-semibold">🙈 Ocultar telas</h3>
        {hidden.length > 0 && (
          <button
            onClick={() => update.mutate({ hidden_screens: [] })}
            disabled={update.isPending}
            className="text-xs text-cyan-400 rounded-full px-2 py-1 border border-cyan-800 disabled:opacity-50"
          >
            Mostrar todas
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500 mb-3">
        Telas da área ADM que você não usa somem dos cards e o endereço abre direto o Início. Nada é apagado — desmarque para voltar.
      </p>
      <div className="flex flex-col gap-3">
        {grupos.map((g) => (
          <div key={g.titulo}>
            <div className="text-[11px] uppercase tracking-wide text-slate-500 mb-1.5">{g.titulo}</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {g.itens.map((x) => {
                const off = hidden.includes(x.key);
                return (
                  <button
                    key={x.key}
                    onClick={() => toggle(x.key)}
                    disabled={update.isPending}
                    title={off ? 'Oculta — clique para mostrar' : 'Visível — clique para ocultar'}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs truncate disabled:opacity-60 ${
                      off ? 'bg-cyan-500 text-slate-950 font-medium' : 'border border-slate-700 text-slate-300'
                    }`}
                  >
                    {off ? '🚫 ' : ''}
                    {x.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-slate-600 mt-3">
        Sempre visíveis: Início, ADM, Importar, Configurações e Suporte. Categorias, Ranking, Dinâmicas, Conquistas, UVC e Tutoriais se ocultam do menu em ADM &gt; Nomes das Categorias.
      </p>
    </div>
  );
}

/** ADM screen for notification_schedules: when the automatic "vendas de
 * hoje" push to every collaborator fires (see dispatch_sales_notifications
 * in supabase/migrations/0039_notifications_dispatch.sql, which runs on
 * pg_cron every 5 minutes and checks these rows). Purely CRUD over the
 * schedule — the actual sales computation and delivery live server-side. */
function NotificationSchedulesCard() {
  const { profile } = useAuth();
  const { data: schedules } = useNotificationSchedules();
  const createSchedule = useCreateNotificationSchedule(profile?.store_id);
  const updateSchedule = useUpdateNotificationSchedule();
  const deleteSchedule = useDeleteNotificationSchedule();

  const [hora, setHora] = useState('12:00');
  const [dias, setDias] = useState<DiaKey[]>([...DIA_KEYS]);

  function toggleDia(dia: DiaKey) {
    setDias((prev) => (prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia]));
  }

  function handleAdd() {
    if (dias.length === 0) return;
    createSchedule.mutate({ hora, dias });
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="text-amber-400 font-semibold mb-1 flex items-center gap-1.5">
        🔔 Notificações automáticas de vendas
        <HelpTip
          helpKey="configuracoes.notificacoes"
          fallback="Defina o horário e os dias em que o sistema avisa a equipe sobre as vendas do dia."
        />
      </h3>
      <p className="text-xs text-slate-500 mb-3">
        Nos horários abaixo, cada colaborador recebe uma notificação no app com o total de vendas do dia em cada categoria.
      </p>

      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="text-xs text-slate-400">
          Horário
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="input mt-1" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {DIA_KEYS.map((dia) => (
            <button
              key={dia}
              type="button"
              onClick={() => toggleDia(dia)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
              style={
                dias.includes(dia)
                  ? { borderColor: '#ffb700', background: '#ffb700', color: '#231a02' }
                  : { borderColor: '#334155', color: '#94a3b8', background: 'transparent' }
              }
            >
              {DIA_LABELS[dia].slice(0, 3)}
            </button>
          ))}
        </div>
        <button
          onClick={handleAdd}
          disabled={dias.length === 0}
          className="rounded-lg bg-cyan-500 text-slate-950 font-medium px-4 py-2 text-sm disabled:opacity-50"
        >
          + Adicionar horário
        </button>
      </div>

      {!schedules || schedules.length === 0 ? (
        <p className="text-sm text-slate-500 py-2 text-center">Nenhum horário configurado ainda.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {schedules.map((s) => {
            const scheduleDias = (Array.isArray(s.dias) ? (s.dias as string[]) : []) as DiaKey[];
            return (
              <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/60 border border-slate-800 px-3 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium font-mono">{s.hora.slice(0, 5)}</div>
                  <div className="text-[11px] text-slate-500 truncate">{scheduleDias.map((d) => DIA_LABELS[d]?.slice(0, 3) ?? d).join(', ')}</div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => updateSchedule.mutate({ id: s.id, patch: { ativo: !s.ativo } })}
                    className="text-[11px] rounded-lg border px-2 py-1"
                    style={s.ativo ? { borderColor: '#14ff00', color: '#14ff00' } : { borderColor: '#334155', color: '#94a3b8' }}
                  >
                    {s.ativo ? 'Ativo' : 'Pausado'}
                  </button>
                  <button onClick={() => deleteSchedule.mutate(s.id)} className="text-slate-500 hover:text-rose-400 text-sm px-1">
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** ADM screen for store_settings.notify_on_sales_import: a second,
 * independent trigger for the same push pipeline as NotificationSchedulesCard
 * above — instead of (or alongside) a fixed horário, this one fires right
 * after every spreadsheet import, one personalized sales summary per
 * collaborator who appears in it that day (see the sales_notify_on_import
 * trigger in supabase/migrations/0041_notifications_on_sales_import.sql).
 * Both can be on at once; this toggle only controls the import-triggered one. */
function ImportNotificationToggleCard() {
  const { profile } = useAuth();
  const { data: storeSettings } = useStoreSettings();
  const updateSettings = useUpdateStoreSettings(profile?.store_id);

  if (!storeSettings) return null;
  const enabled = storeSettings.notify_on_sales_import;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="text-amber-400 font-semibold mb-1">📥 Notificação automática ao importar vendas</h3>
      <p className="text-xs text-slate-500 mb-3">
        Toda vez que uma planilha de vendas for importada, cada colaborador que aparece nela recebe na hora um resumo
        pessoal das vendas do dia, filtrado pelas categorias do próprio setor. Funciona junto com os horários
        programados acima — pode deixar os dois ligados, só um deles, ou nenhum.
      </p>
      <button
        onClick={() => updateSettings.mutate({ notify_on_sales_import: !enabled })}
        disabled={updateSettings.isPending}
        className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        style={enabled ? { borderColor: '#14ff00', color: '#14ff00' } : { borderColor: '#334155', color: '#94a3b8' }}
      >
        {enabled ? 'Ativado' : 'Desativado'}
      </button>
    </div>
  );
}

const IMPORT_FIELD_LABELS: Record<ImportField, string> = {
  data: 'Data',
  matricula: 'Matrícula',
  vendedor: 'Vendedor',
  codigo: 'Código do Produto',
  produto: 'Descrição do Produto',
  qtd: 'Quantidade Vendida',
  valor: 'Valor do Produto',
};
const IMPORT_FIELDS = Object.keys(IMPORT_FIELD_LABELS) as ImportField[];

/** Lets an ADM add extra spreadsheet header names the sales-import flow
 * recognizes for each field, on top of the built-in defaults shown below
 * each input as reference — an override never removes a default, it's tried
 * first (see autoMapColumns in importMapping.ts). Reachable both from here
 * and via the "Configurar colunas" shortcut on Importar Vendas. */
function ImportColumnsCard() {
  const { profile } = useAuth();
  const { data: overrides } = useImportFieldOverrides();
  const setOverride = useSetImportFieldOverride(profile?.store_id);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingField, setSavingField] = useState<ImportField | null>(null);

  useEffect(() => {
    if (!overrides) return;
    setDrafts((prev) => {
      const next = { ...prev };
      IMPORT_FIELDS.forEach((field) => {
        if (next[field] === undefined) next[field] = (overrides[field] ?? []).join(', ');
      });
      return next;
    });
  }, [overrides]);

  if (!overrides) return <PageLoading />;

  async function handleSave(field: ImportField) {
    const terms = (drafts[field] || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    setSavingField(field);
    try {
      await setOverride.mutateAsync({ field, terms });
    } finally {
      setSavingField(null);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="text-cyan-400 font-semibold mb-1">📋 Colunas reconhecidas na importação de vendas</h3>
      <p className="text-xs text-slate-500 mb-3">
        Além dos nomes de coluna já reconhecidos por padrão, adicione outros nomes que a planilha da sua loja usa —
        separados por vírgula. O sistema tenta esses nomes antes dos padrões.
      </p>
      <div className="flex flex-col gap-3">
        {IMPORT_FIELDS.map((field) => (
          <div key={field} className="flex flex-col gap-1">
            <label className="text-xs text-slate-300 font-medium">{IMPORT_FIELD_LABELS[field]}</label>
            <div className="text-[10px] text-slate-500">Padrão: {FIELD_NAMES[field].join(', ')}</div>
            <div className="flex items-center gap-2">
              <input
                value={drafts[field] ?? ''}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [field]: e.target.value }))}
                placeholder="nomes adicionais separados por vírgula"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-sm text-slate-100"
              />
              <button
                onClick={() => handleSave(field)}
                disabled={savingField === field}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                {savingField === field ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

const RANK_LABELS = ['1º lugar', '2º lugar', '3º lugar'] as const;

type DragMode =
  | { kind: 'circle-move'; rank: 0 | 1 | 2 }
  | { kind: 'circle-resize'; rank: 0 | 1 | 2 }
  | { kind: 'text-move'; rank: 0 | 1 | 2; field: 'value' | 'nome' };

/** "Varinha mágica" — Configurações → calibração do pódio do Ranking Geral:
 * upload de um fundo próprio (ou uso do padrão) e marcadores arrastáveis
 * sobre a prévia para posicionar o círculo da foto (arraste a alcinha para
 * redimensionar) e o texto de valor/nome de cada colocação, sem depender
 * das coordenadas fixas medidas na arte padrão em PodiumSplit.tsx. Salva em
 * store_settings.ranking_podium_bg_url/ranking_podium_spots — ambos nulos
 * mantém o comportamento atual (arte e posições padrão). */
function RankingAppearanceCard() {
  const { profile } = useAuth();
  const { data: storeSettings } = useStoreSettings();
  const updateSettings = useUpdateStoreSettings(profile?.store_id);
  const containerRef = useRef<HTMLDivElement>(null);

  const [draftBgUrl, setDraftBgUrl] = useState<string | null | undefined>(undefined);
  const [draftSpots, setDraftSpots] = useState<PodiumSpots | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [activeRank, setActiveRank] = useState<0 | 1 | 2>(0);
  const [drag, setDrag] = useState<DragMode | null>(null);

  useEffect(() => {
    if (!drag) return;
    function onMove(e: PointerEvent) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || !drag) return;
      const xPct = clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
      const yPct = clamp(((e.clientY - rect.top) / rect.height) * 100, 0, 100);
      setDraftSpots((prev) => {
        if (!prev) return prev;
        const spot = { ...prev[drag.rank] };
        if (drag.kind === 'circle-move') {
          spot.left = xPct;
          spot.top = yPct;
        } else if (drag.kind === 'circle-resize') {
          const centerXpx = rect.left + (spot.left / 100) * rect.width;
          const diameterPx = Math.abs(e.clientX - centerXpx) * 2;
          spot.diameter = clamp((diameterPx / rect.width) * 100, 4, 45);
        } else if (drag.field === 'value') {
          spot.valueLeft = xPct;
          spot.valueTop = yPct;
        } else {
          spot.nomeLeft = xPct;
          spot.nomeTop = yPct;
        }
        return { ...prev, [drag.rank]: spot };
      });
    }
    function onUp() {
      setDrag(null);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag]);

  if (!storeSettings) return null;

  const bgUrl = draftBgUrl !== undefined ? draftBgUrl : storeSettings.ranking_podium_bg_url;
  const spots = draftSpots ?? (storeSettings.ranking_podium_spots as unknown as PodiumSpots | null) ?? DEFAULT_PODIUM_SPOTS;
  const effectiveBg = bgUrl || podiumPremiumBg;

  function startDrag(mode: DragMode) {
    return (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDraftSpots((prev) => prev ?? spots);
      setDrag(mode);
    };
  }

  function updateActiveSpot(patch: Partial<PodiumRankSpot>) {
    setDraftSpots((prev) => {
      const base = prev ?? spots;
      return { ...base, [activeRank]: { ...base[activeRank], ...patch } };
    });
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile?.store_id) return;
    setUploading(true);
    try {
      const url = await uploadRankingPodiumBackground(profile.store_id, file);
      setDraftBgUrl(url);
    } catch (err) {
      alert(errorMessage(err, 'Falha ao enviar imagem.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleReset() {
    setDraftBgUrl(null);
    setDraftSpots(DEFAULT_PODIUM_SPOTS);
  }

  async function handleSave() {
    setSaving(true);
    setSavedFlash(false);
    try {
      await updateSettings.mutateAsync({
        ranking_podium_bg_url: bgUrl ?? null,
        ranking_podium_spots: spots as unknown as Json,
      });
      setDraftBgUrl(undefined);
      setDraftSpots(null);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="text-cyan-400 font-semibold mb-1">🪄 Aparência do Ranking</h3>
      <p className="text-xs text-slate-500 mb-3">
        Envie uma imagem de fundo própria para o pódio do Ranking Geral e arraste os marcadores para posicionar o
        círculo da foto de cada colocação (arraste a alcinha azul para redimensionar) e o texto de valor/nome. Use as
        abas abaixo para trocar entre 1º, 2º e 3º lugar.
      </p>

      <div className="flex gap-2 mb-2">
        {RANK_LABELS.map((label, i) => (
          <button
            key={label}
            onClick={() => setActiveRank(i as 0 | 1 | 2)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              activeRank === i ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 420,
          aspectRatio: PODIUM_BG_RATIO,
          backgroundImage: `url(${effectiveBg})`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          borderRadius: 12,
          border: '1px solid #334155',
          touchAction: 'none',
        }}
      >
        {([0, 1, 2] as const).map((rank) => {
          const spot = spots[rank];
          const active = rank === activeRank;
          return (
            <div key={rank}>
              <div
                onPointerDown={active ? startDrag({ kind: 'circle-move', rank }) : undefined}
                style={{
                  position: 'absolute',
                  left: `${spot.left}%`,
                  top: `${spot.top}%`,
                  width: `${spot.diameter}%`,
                  aspectRatio: '1/1',
                  transform: 'translate(-50%,-50%)',
                  borderRadius: '50%',
                  border: `2px ${active ? 'solid #22d3ee' : 'dashed rgba(255,255,255,.4)'}`,
                  background: active ? 'rgba(34,211,238,.15)' : 'transparent',
                  cursor: active ? 'move' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: 10, color: '#fff', fontWeight: 700, textShadow: '0 1px 2px rgba(0,0,0,.8)' }}>{rank + 1}º</span>
                {active && (
                  <div
                    onPointerDown={startDrag({ kind: 'circle-resize', rank })}
                    style={{
                      position: 'absolute',
                      right: -6,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      background: '#22d3ee',
                      border: '2px solid #0f172a',
                      cursor: 'ew-resize',
                    }}
                  />
                )}
              </div>

              <div
                onPointerDown={active ? startDrag({ kind: 'text-move', rank, field: 'value' }) : undefined}
                style={{
                  position: 'absolute',
                  left: `${spot.valueLeft}%`,
                  top: `${spot.valueTop}%`,
                  transform: 'translate(-50%,-50%)',
                  fontSize: 10,
                  fontWeight: 700,
                  color: active ? '#22d3ee' : 'rgba(255,255,255,.5)',
                  background: 'rgba(15,23,42,.7)',
                  borderRadius: 4,
                  padding: '1px 4px',
                  cursor: active ? 'move' : 'default',
                  whiteSpace: 'nowrap',
                }}
              >
                Valor
              </div>

              <div
                onPointerDown={active ? startDrag({ kind: 'text-move', rank, field: 'nome' }) : undefined}
                style={{
                  position: 'absolute',
                  left: `${spot.nomeLeft}%`,
                  top: `${spot.nomeTop}%`,
                  transform: 'translate(-50%,-50%)',
                  fontSize: 10,
                  fontWeight: 700,
                  color: active ? '#facc15' : 'rgba(255,255,255,.5)',
                  background: 'rgba(15,23,42,.7)',
                  borderRadius: 4,
                  padding: '1px 4px',
                  cursor: active ? 'move' : 'default',
                  whiteSpace: 'nowrap',
                }}
              >
                Nome
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs text-slate-400 max-w-md mt-3">
        <label>
          Tamanho do valor
          <input
            type="range"
            min={2}
            max={7}
            step={0.1}
            value={spots[activeRank].valueSize}
            onChange={(e) => updateActiveSpot({ valueSize: Number(e.target.value) })}
            className="w-full"
          />
        </label>
        <label>
          Largura do valor
          <input
            type="range"
            min={10}
            max={45}
            step={1}
            value={spots[activeRank].valueMaxWidth}
            onChange={(e) => updateActiveSpot({ valueMaxWidth: Number(e.target.value) })}
            className="w-full"
          />
        </label>
        <label>
          Tamanho do nome
          <input
            type="range"
            min={1.5}
            max={5}
            step={0.1}
            value={spots[activeRank].nomeSize}
            onChange={(e) => updateActiveSpot({ nomeSize: Number(e.target.value) })}
            className="w-full"
          />
        </label>
        <label>
          Largura do nome
          <input
            type="range"
            min={10}
            max={35}
            step={1}
            value={spots[activeRank].nomeMaxWidth}
            onChange={(e) => updateActiveSpot({ nomeMaxWidth: Number(e.target.value) })}
            className="w-full"
          />
        </label>
      </div>

      <div className="flex items-center gap-2 flex-wrap mt-3">
        <label className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer">
          {uploading ? 'Enviando…' : '🖼️ Enviar imagem de fundo'}
          <input type="file" accept="image/*" hidden onChange={handleUpload} disabled={uploading} />
        </label>
        <button onClick={handleReset} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800">
          ↩️ Restaurar padrão
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-cyan-500 text-slate-950 font-medium px-4 py-1.5 text-xs disabled:opacity-50"
        >
          {saving ? 'Salvando…' : '💾 Salvar calibração'}
        </button>
        {savedFlash && <span className="text-xs text-emerald-400">Calibração salva!</span>}
      </div>
    </div>
  );
}

const DELETE_TARGETS: { key: BulkDeletableTable; label: string; supportsMonth: boolean }[] = [
  { key: 'sales', label: 'Vendas', supportsMonth: true },
  { key: 'products', label: 'Produtos', supportsMonth: false },
  { key: 'collaborators', label: 'Colaboradores', supportsMonth: false },
  { key: 'goals', label: 'Metas', supportsMonth: false },
  { key: 'dynamics', label: 'Dinâmicas', supportsMonth: false },
];

/** Lets the ADM set/change a login username as an alternative to the
 * e-mail used at signup — same self-service pattern as
 * CollaboratorConfiguracoesPage's own username card, but for the store's
 * admin account (update_own_admin_username, migration 0066). The e-mail on
 * file keeps working for login and stays the only way to recover a
 * forgotten password; this only adds a second, easier-to-type identifier
 * that resolves to the same account (see resolve_admin_email + LoginPage). */
function AccessCard() {
  const { profile, refreshProfile } = useAuth();
  const updateUsername = useUpdateOwnAdminUsername();
  const [usernameDraft, setUsernameDraft] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile && !usernameDraft) setUsernameDraft(profile.username ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.username]);

  function handleSave() {
    setSaved(false);
    updateUsername.mutate(usernameDraft.trim(), {
      onSuccess: async () => {
        await refreshProfile();
        setSaved(true);
      },
    });
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="font-semibold mb-1 text-sm">Acesso</h3>
      <p className="text-xs text-slate-500 mb-3">
        Escolha um nome de usuário para entrar no lugar do e-mail. O e-mail cadastrado continua funcionando e é o
        único jeito de recuperar a senha caso você a esqueça — sua senha não muda.
      </p>
      <div className="flex gap-2 max-w-md">
        <input
          value={usernameDraft}
          onChange={(e) => {
            setUsernameDraft(e.target.value);
            setSaved(false);
          }}
          placeholder="ex: kleyton.silva"
          className="input flex-1"
          maxLength={32}
        />
        <button
          onClick={handleSave}
          disabled={updateUsername.isPending || !usernameDraft.trim() || usernameDraft.trim() === (profile?.username ?? '')}
          className="rounded-md bg-cyan-500 text-slate-950 px-4 py-1.5 text-sm font-medium disabled:opacity-50"
        >
          {updateUsername.isPending ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
      {updateUsername.error && (
        <p className="text-xs text-rose-400 mt-2">
          {errorMessage(updateUsername.error, 'Não foi possível salvar.')}
        </p>
      )}
      {saved && !updateUsername.error && <p className="text-xs text-emerald-400 mt-2">✓ Nome de usuário atualizado.</p>}
    </div>
  );
}

/** Destructive-action card: pick a data type (and, for Vendas, a month) and
 * permanently delete the matching rows. Every other admin bulk-delete in
 * the app only ever removes a small, explicitly-selected set of rows; this
 * one can wipe an entire category, so it always shows an exact row count
 * before asking for confirmation. */
function DangerZoneCard() {
  const now = new Date();
  const [target, setTarget] = useState<BulkDeletableTable>('sales');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [allPeriods, setAllPeriods] = useState(false);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [showReauth, setShowReauth] = useState(false);
  const bulkDelete = useBulkDeleteTable(target, target);

  const targetInfo = DELETE_TARGETS.find((t) => t.key === target)!;
  const scoped = targetInfo.supportsMonth && !allPeriods;
  const from = scoped ? monthFirstISO(year, month) : undefined;
  const to = scoped ? monthLastISO(year, month) : undefined;

  function resetPreview() {
    setPreviewCount(null);
    setResult(null);
  }

  async function handleCheck() {
    setChecking(true);
    setResult(null);
    try {
      const count = await countRowsInRange(target, targetInfo.supportsMonth ? 'data_iso' : undefined, from, to);
      setPreviewCount(count);
    } catch (e) {
      setResult(errorMessage(e, 'Falha ao verificar.'));
    } finally {
      setChecking(false);
    }
  }

  const periodo = scoped ? ` de ${monthName(month)}/${year}` : '';

  function handleDeleteClick() {
    if (previewCount === null) {
      handleCheck();
      return;
    }
    if (previewCount === 0) {
      setResult('Nada para excluir.');
      return;
    }
    setShowReauth(true);
  }

  async function handleConfirmedDelete() {
    setShowReauth(false);
    setDeleting(true);
    setResult(null);
    try {
      const deletedCount = await bulkDelete.mutateAsync({ dateColumn: targetInfo.supportsMonth ? 'data_iso' : undefined, from, to });
      setResult(`${deletedCount} registro(s) excluído(s).`);
      setPreviewCount(null);
    } catch (e) {
      setResult(errorMessage(e, 'Falha ao excluir.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-rose-900/60 bg-rose-950/10 p-4">
      <h3 className="text-rose-400 font-semibold mb-1">⚠️ Excluir dados</h3>
      <p className="text-xs text-slate-500 mb-3">
        Remove permanentemente dados salvos no sistema — vendas, produtos, colaboradores, metas e dinâmicas. Verifique a
        quantidade antes de confirmar; não é possível desfazer.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3 max-w-xl">
        <label className="text-xs text-slate-400">
          Tipo de dado
          <select
            value={target}
            onChange={(e) => {
              setTarget(e.target.value as BulkDeletableTable);
              resetPreview();
            }}
            className="input mt-1"
          >
            {DELETE_TARGETS.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {targetInfo.supportsMonth && (
          <>
            <label className="text-xs text-slate-400">
              Mês
              <select
                disabled={allPeriods}
                value={month}
                onChange={(e) => {
                  setMonth(Number(e.target.value));
                  resetPreview();
                }}
                className="input mt-1 disabled:opacity-50"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i}>
                    {monthName(i)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Ano
              <input
                type="number"
                disabled={allPeriods}
                value={year}
                onChange={(e) => {
                  setYear(Number(e.target.value));
                  resetPreview();
                }}
                className="input mt-1 disabled:opacity-50"
              />
            </label>
          </>
        )}
      </div>

      {targetInfo.supportsMonth && (
        <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
          <input
            type="checkbox"
            checked={allPeriods}
            onChange={(e) => {
              setAllPeriods(e.target.checked);
              resetPreview();
            }}
          />
          Todos os períodos (excluir tudo, sem filtro de mês)
        </label>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={handleCheck}
          disabled={checking}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          {checking ? 'Verificando…' : 'Verificar quantidade'}
        </button>
        {previewCount !== null && <span className="text-xs text-amber-400">{previewCount} registro(s) encontrado(s)</span>}
        <button
          onClick={handleDeleteClick}
          disabled={deleting}
          className="rounded-lg bg-rose-600 text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
        >
          {deleting ? 'Excluindo…' : '🗑️ Excluir'}
        </button>
      </div>
      {result && <p className="text-xs text-slate-400 mt-2">{result}</p>}
      {showReauth && (
        <ReauthModal
          message={`Isso exclui permanentemente ${previewCount} registro(s) de ${targetInfo.label}${periodo}. Confirme sua senha para continuar.`}
          onConfirm={handleConfirmedDelete}
          onCancel={() => setShowReauth(false)}
        />
      )}
    </div>
  );
}
