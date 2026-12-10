// OpenRouter Usage — desktop plugin for Hermes
// Reuses the Python backend of the installed `openrouter-usage` agent plugin
// (~/.hermes/plugins/openrouter-usage/dashboard/plugin_api.py):
//   GET /usage    -> credits + spend summary
//   GET /activity -> per-day/model breakdown (Management Key)
// Because this plugin's id is `openrouter-usage`, ctx.rest('/...') resolves to
// /api/plugins/openrouter-usage/... automatically.

import { useState, useMemo, useEffect, useRef } from 'react';
import { jsx, jsxs, Fragment } from 'react/jsx-runtime';
import {
  host,
  ROUTES_AREA, SIDEBAR_NAV_AREA, PALETTE_AREA,
  Button, Badge, Skeleton, Separator,
  ErrorState, EmptyState, Codicon, cn, usePluginI18n } from '@hermes/plugin-sdk'
const EN = {
  keyLabel: e => 'Key: ' + e, heroSub: 'Credits, spend and activity',
  errTitle: 'Could not reach OpenRouter', backendFailed: 'Backend request failed',
  remaining: 'Remaining credits', totalCredits: 'Total credits', lifetime: 'Lifetime usage', freeTier: 'free tier',
  today: 'Today', thisWeek: 'This week', thisMonth: 'This month', keyTotal: 'Key total',
  activityLast: p => 'Activity — last ' + p, reqPiece: n => n + ' requests · ',
  tokPiece: n => n + ' tokens · ', costPiece: n => n + ' cost',
  mgmtMissing: 'Management key required for activity — set ' + 'OPENROUTER_MANAGEMENT_API_KEY' + ' in ~/.hermes/.env and restart.',
  failed: 'failed', noActivity: 'No activity in this period',
  thModel: 'Model', thRequests: 'Requests', thTokens: 'Tokens', thCost: 'Cost',
  byDay: 'By day', byDayNote: "Today's usage appears here after the day completes (UTC).",
  thDate: 'Date', thReq: 'Req', thIn: 'In', thOut: 'Out',
  noChanges: 'No changes', saved: '✓ saved', saveFailed: e => '⚠ ' + (e || 'save failed'), unavailable: 'unavailable',
  routingTitle: 'Provider Routing', unsaved: 'unsaved changes', discard: 'Discard', saving: 'Saving…', save: 'Save',
  sortLabel: 'Sort', optThroughput: 'throughput', optPrice: 'price', optUptime: 'uptime',
  dataLabel: 'Data collection', allowLabel: 'allow', denyLabel: 'deny', requireParams: 'Require parameters',
  orderLabel: 'Order (priority)', addProviderPh: 'add provider slug…', addBtn: '+ Add',
  onlyLabel: 'only', ignoreLabel: 'ignore', addPh: 'add…',
  chipTitle: 'OpenRouter credits — open dashboard', paletteTitle: 'OpenRouter: Usage Dashboard'
};
const RU = {
  keyLabel: e => 'Ключ: ' + e, heroSub: 'Кредиты, расходы и активность',
  errTitle: 'Не удалось связаться с OpenRouter', backendFailed: 'Запрос к бэкенду не удался',
  remaining: 'Остаток кредитов', totalCredits: 'Всего кредитов', lifetime: 'Всего израсходовано', freeTier: 'бесплатный тариф',
  today: 'Сегодня', thisWeek: 'Эта неделя', thisMonth: 'Этот месяц', keyTotal: 'Итого по ключу',
  activityLast: p => 'Активность — последние ' + p, reqPiece: n => n + ' запросов · ',
  tokPiece: n => n + ' токенов · ', costPiece: n => n + ' — расход',
  mgmtMissing: 'Для активности нужен management-ключ — задайте ' + 'OPENROUTER_MANAGEMENT_API_KEY' + ' в ~/.hermes/.env и перезапустите.',
  failed: 'не удалось', noActivity: 'Нет активности за этот период',
  thModel: 'Модель', thRequests: 'Запросы', thTokens: 'Токены', thCost: 'Расход',
  byDay: 'По дням', byDayNote: 'Расход за сегодня появится здесь после окончания дня (UTC).',
  thDate: 'Дата', thReq: 'Запр.', thIn: 'Вход', thOut: 'Исход',
  noChanges: 'Нет изменений', saved: '✓ сохранено', saveFailed: e => '⚠ ' + (e || 'не удалось сохранить'), unavailable: 'недоступно',
  routingTitle: 'Маршрутизация провайдеров', unsaved: 'есть несохранённые изменения', discard: 'Отменить', saving: 'Сохраняю…', save: 'Сохранить',
  sortLabel: 'Сортировка', optThroughput: 'скорость', optPrice: 'цена', optUptime: 'аптайм',
  dataLabel: 'Сбор данных', allowLabel: 'разрешать', denyLabel: 'запрещать', requireParams: 'Требовать параметры',
  orderLabel: 'Порядок (приоритет)', addProviderPh: 'slug провайдера…', addBtn: '+ Добавить',
  onlyLabel: 'только', ignoreLabel: 'игнорировать', addPh: 'добавить…',
  chipTitle: 'Кредиты OpenRouter — открыть дашборд', paletteTitle: 'OpenRouter: дашборд расходов'
};
const LOCALES = { en: EN, ru: RU };
;

// `ctx` is provided by the host as the register(ctx) argument — not a named
// SDK export. It's captured in register() and used by the data hooks below.
let ctx;

// ---------- formatting helpers ----------

const fmtMoney = (n) =>
  n == null ? '—' : '$' + (Math.abs(n) >= 100 ? n.toFixed(2) : n.toFixed(n < 1 ? 4 : 2));

const fmtCompact = (n) => {
  if (n == null) return '—';
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(n);
};

const fmtDay = (d) => (d ? String(d).slice(5) : ''); // MM-DD

// ---------- theme-var driven inline styles (no hardcoded colors) ----------

// ---------- theme-var driven inline styles (no hardcoded colors) ----------

// One-time CSS: themed segmented control + hover states (uses app theme vars)
const ROUTING_CSS = `
.oru-seg { display: inline-flex; border: 1px solid var(--ui-stroke-secondary); border-radius: 8px; overflow: hidden; }
.oru-seg button {
  appearance: none; border: none; background: transparent; cursor: pointer;
  padding: 5px 14px; font-size: 12.5px; color: var(--ui-text-secondary);
  font-family: inherit; transition: background 120ms ease, color 120ms ease;
}
.oru-seg button + button { border-left: 1px solid var(--ui-stroke-secondary); }
.oru-seg button:hover { background: var(--ui-hover, rgba(128,128,128,0.12)); color: var(--ui-text); }
.oru-seg button.oru-seg-active { background: var(--ui-accent-subtle, var(--ui-accent)); color: var(--ui-accent-foreground, var(--ui-text)); font-weight: 600; }
.oru-input { background: transparent; border: 1px solid var(--ui-stroke-secondary); border-radius: 6px;
  padding: 4px 8px; font-size: 12px; color: var(--ui-text); outline: none; }
.oru-input:focus { border-color: var(--ui-accent); }
.oru-input::placeholder { color: var(--ui-text-tertiary); }
`;

function ensureRoutingCss() {
  if (typeof document === 'undefined' || document.getElementById('oru-routing-css')) return;
  const el = document.createElement('style');
  el.id = 'oru-routing-css';
  el.textContent = ROUTING_CSS;
  document.head.appendChild(el);
}

const s = {
  page: { padding: '24px 28px', maxWidth: 980, color: 'var(--ui-text)' },
  hero: { display: 'flex', gap: 24, alignItems: 'baseline', flexWrap: 'wrap', margin: '10px 0 4px' },
  heroBig: { fontSize: 34, fontWeight: 600, letterSpacing: '-0.5px' },
  heroSub: { color: 'var(--ui-text-secondary)', fontSize: 13 },
  statRow: { display: 'flex', gap: 28, flexWrap: 'wrap', margin: '18px 0 6px' },
  stat: { display: 'flex', flexDirection: 'column', gap: 2 },
  statLabel: { fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ui-text-tertiary)' },
  statValue: { fontSize: 18, fontWeight: 600 },
  section: { marginTop: 26 },
  sectionTitle: { fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ui-text-tertiary)', marginBottom: 8 },
  routingHead: {
    display: 'flex', alignItems: 'center', gap: 14,
    paddingBottom: 10, marginBottom: 14, borderBottom: '1px solid var(--ui-stroke-secondary)',
  },
  routingTitle: { fontSize: 15, fontWeight: 600, color: 'var(--ui-text)', textTransform: 'none', letterSpacing: 0 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 12.5 },
  th: { textAlign: 'left', padding: '6px 10px', color: 'var(--ui-text-tertiary)', fontWeight: 500, borderBottom: '1px solid var(--ui-stroke-secondary)' },
  td: { padding: '6px 10px', borderBottom: '1px solid var(--ui-stroke-secondary)', color: 'var(--ui-text-secondary)' },
  tdStrong: { padding: '6px 10px', borderBottom: '1px solid var(--ui-stroke-secondary)', color: 'var(--ui-text)', fontFamily: 'var(--ui-font-mono, monospace)', fontSize: 12 },
  barBg: { height: 6, borderRadius: 3, background: 'var(--ui-stroke-secondary)', width: 120, overflow: 'hidden' },
  barFg: { height: '100%', background: 'var(--ui-accent)', borderRadius: 3 },
  headRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  chipWrap: { display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' },
  errBox: { padding: '3px 8px', borderRadius: 6, border: '1px solid var(--ui-stroke-secondary)', color: 'var(--ui-text-secondary)', fontSize: 11 },
};

// ---------- data hooks (plain fetch + interval; no React Query dependency) ----------

function useBackend(path, intervalMs = 60_000) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const pathRef = useRef(path);
  pathRef.current = path;
  useEffect(() => {
    let alive = true;
    const tick = () => {
      ctx.rest(pathRef.current, { timeoutMs: 15000 })
        .then((data) => { if (alive) setState({ data, error: null, loading: false }); })
        .catch((e) => { if (alive) setState({ data: null, error: e, loading: false }); });
    };
    tick();
    const id = setInterval(tick, intervalMs);
    return () => { alive = false; clearInterval(id); };
  }, [path, intervalMs]);
  return state;
}

function useUsage() {
  return useBackend('/usage');
}

function useActivity(period) {
  return useBackend('/activity?period=' + period);
}

// ---------- small components ----------

function Stat({ label, value, sub }) {
  return jsx('div', { style: s.stat, children: [
    jsx('div', { style: s.statLabel, children: label }),
    jsx('div', { style: s.statValue, children: value }),
    sub ? jsx('div', { style: s.heroSub, children: sub }) : null,
  ] });
}

function Loading() {
  return jsx('div', { style: { display: 'grid', gap: 10, marginTop: 20 }, children: [200, 320, 260, 300].map((w, i) =>
    jsx(Skeleton, { key: i, style: { width: w, height: 16 } })) });
}

// ---------- the page ----------

function OpenRouterPage() {
  const t = usePluginI18n('openrouter-usage');
  const [period, setPeriod] = useState('7d');
  const usage = useUsage();
  const activity = useActivity(period);

  // Esc returns to wherever you were before opening this page
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (window.history.length > 1) window.history.back();
        else host.navigate('/');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const u = usage.data;
  const a = activity.data;
  const mgmtMissing = a && a.error && /management/i.test(a.error || '');

  const topModels = useMemo(() => {
    if (!a || !a.top_models) return [];
    const max = Math.max(...a.top_models.map((m) => m.cost || 0), 1e-9);
    return a.top_models.map((m) => ({ ...m, pct: (m.cost || 0) / max }));
  }, [a]);

  return jsx('div', { style: s.page, children: [
    // header
    jsx('div', { style: s.headRow, children: [
      jsx('div', { children: [
        jsx('div', { style: { fontSize: 18, fontWeight: 600 }, children: 'OpenRouter' }),
        jsx('div', { style: s.heroSub, children: u?.data?.label ? t('keyLabel', u.data.label) : t('heroSub') }),
      ] }),
    ] }),

    // provider routing editor (first section)
    jsx(ProviderRouting, {}),

    jsx(Separator, { style: { margin: '22px 0' } }),

    // usage data below
    usage.error || (u && u.error) ? jsx('div', { style: { marginTop: 20 }, children: jsx(ErrorState, {
      title: t('errTitle'),
      description: String((u && u.error) || usage.error?.message || t('backendFailed')),
    }) }) :
    !u ? jsx(Loading, {}) :
    jsx(Fragment, { children: [
      // credits hero
      jsx('div', { style: s.hero, children: [
        jsx('div', { children: [
          jsx('div', { style: s.statLabel, children: t('remaining') }),
          jsx('div', { style: s.heroBig, children: fmtMoney(u.remaining) }),
        ] }),
        jsx('div', { children: [
          jsx('div', { style: s.statLabel, children: t('totalCredits') }),
          jsx('div', { style: { fontSize: 18, fontWeight: 600, color: 'var(--ui-text-secondary)' }, children: fmtMoney(u.total_credits) }),
        ] }),
        jsx('div', { children: [
          jsx('div', { style: s.statLabel, children: t('lifetime') }),
          jsx('div', { style: { fontSize: 18, fontWeight: 600, color: 'var(--ui-text-secondary)' }, children: fmtMoney(u.total_usage) }),
        ] }),
        u.is_free_tier ? jsx(Badge, { children: t('freeTier') }) : null,
      ] }),
      jsx('div', { style: { ...s.barBg, width: '100%', marginTop: 8 }, children:
        jsx('div', { style: { ...s.barFg, width: Math.min(100, (u.total_usage / Math.max(u.total_credits, 1e-9)) * 100) + '%' } }) }),

      // spend stats
      jsx('div', { style: s.statRow, children: [
        jsx(Stat, { label: t('today'), value: fmtMoney(u.usage_daily) }),
        jsx(Stat, { label: t('thisWeek'), value: fmtMoney(u.usage_weekly) }),
        jsx(Stat, { label: t('thisMonth'), value: fmtMoney(u.usage_monthly) }),
        jsx(Stat, { label: t('keyTotal'), value: fmtMoney(u.usage_total) }),
      ] }),
    ] }),

    // activity section
    jsx('div', { style: s.section, children: [
      jsx('div', { style: { display: 'flex', alignItems: 'center', gap: 14 }, children: [
        jsx('div', { style: s.sectionTitle, children: t('activityLast', period) }),
        a && !a.error ? jsxs('span', { style: s.heroSub, children: [
          t('reqPiece', fmtCompact(a.total_requests)),
          t('tokPiece', fmtCompact(a.total_tokens)),
          t('costPiece', fmtMoney(a.total_cost)),
        ] }) : null,
        jsx('div', { style: { flex: 1 } }),
        ensureRoutingCss(),
        jsx('div', { className: 'oru-seg', children: [
          jsx('button', { key: '24h', className: period === '24h' ? 'oru-seg-active' : '', onClick: () => setPeriod('24h'), children: '24h' }),
          jsx('button', { key: '7d', className: period === '7d' ? 'oru-seg-active' : '', onClick: () => setPeriod('7d'), children: '7d' }),
        ] }),
      ] }),

      mgmtMissing ? jsx('div', { style: s.errBox, children: t('mgmtMissing') }) :
      activity.error || (a && a.error) ? jsx('div', { style: s.errBox, children: String((a && a.error) || activity.error?.message || t('failed')) }) :
      !a || !a.top_models || a.top_models.length === 0 ? jsx('div', { style: { marginTop: 10 }, children: jsx(EmptyState, { title: t('noActivity') }) }) :
      jsx(Fragment, { children: [
        // top models
        jsx('table', { style: s.table, children: [
          jsx('thead', { children: jsx('tr', { children: [t('thModel'), t('thRequests'), t('thTokens'), t('thCost'), ''].map((h, i) =>
            jsx('th', { key: i, style: s.th, children: h })) }) }),
          jsx('tbody', { children: topModels.map((m) =>
            jsx('tr', { key: m.model, children: [
              jsx('td', { style: s.tdStrong, children: m.model }),
              jsx('td', { style: s.td, children: fmtCompact(m.requests) }),
              jsx('td', { style: s.td, children: fmtCompact(m.tokens) }),
              jsx('td', { style: s.td, children: fmtMoney(m.cost) }),
              jsx('td', { style: s.td, children: jsx('div', { style: s.barBg, children: jsx('div', { style: { ...s.barFg, width: (m.pct * 100).toFixed(1) + '%' } }) }) }),
            ] })) }),
        ] }),

        jsx(Separator, { style: { margin: '16px 0' } }),

        // recent per-day entries
        jsx('div', { style: s.sectionTitle, children: t('byDay') }),
        jsx('div', { style: { ...s.heroSub, marginBottom: 6 }, children: t('byDayNote') }),
        jsx('table', { style: s.table, children: [
          jsx('thead', { children: jsx('tr', { children: [t('thDate'), t('thModel'), t('thReq'), t('thIn'), t('thOut'), t('thCost')].map((h, i) =>
            jsx('th', { key: i, style: s.th, children: h })) }) }),
          jsx('tbody', { children: (a.recent_entries || []).map((e, i) =>
            jsx('tr', { key: i, children: [
              jsx('td', { style: s.td, children: fmtDay(e.date) }),
              jsx('td', { style: s.tdStrong, children: e.model }),
              jsx('td', { style: s.td, children: e.requests }),
              jsx('td', { style: s.td, children: fmtCompact(e.prompt_tokens) }),
              jsx('td', { style: s.td, children: fmtCompact(e.completion_tokens) }),
              jsx('td', { style: s.td, children: fmtMoney(e.cost) }),
            ] })) }),
        ] }),
      ] }),
    ] }),
  ] });
}

// ---------- provider routing editor ----------

const ROUTING_KEYS = ['sort', 'only', 'ignore', 'order', 'require_parameters', 'data_collection'];

function ProviderRouting() {
  const t = usePluginI18n('openrouter-usage');
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);

  const load = () => {
    ctx.rest('/provider_routing', { timeoutMs: 20000 })
      .then((data) => { setState({ data, error: null, loading: false }); setDraft(data); })
      .catch((e) => setState({ data: null, error: e, loading: false }));
  };
  useEffect(load, []);

  const dirty = draft && state.data && ROUTING_KEYS.some((k) =>
    JSON.stringify(draft[k]) !== JSON.stringify(state.data[k]));

  const setField = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  const moveOrder = (i, dir) => {
    const arr = [...(draft.order || [])];
    const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setField('order', arr);
  };

  const save = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      const body = {};
      for (const k of ROUTING_KEYS) if (JSON.stringify(draft[k]) !== JSON.stringify(state.data[k])) body[k] = draft[k];
      if (Object.keys(body).length === 0) { setSaveMsg(t('noChanges')); setSaving(false); return; }
      const res = await ctx.rest('/provider_routing', { method: 'POST', body, timeoutMs: 30000 });
      if (res && res.error) setSaveMsg('⚠ ' + res.error + (res.details ? ': ' + JSON.stringify(res.details) : ''));
      else { setSaveMsg(t('saved')); load(); }
    } catch (e) {
      setSaveMsg(t('saveFailed', e?.message));
    } finally {
      setSaving(false);
    }
  };

  if (state.loading) return jsx(Loading, {});
  if (state.error || !state.data) return jsx('div', { style: s.errBox, children: 'provider_routing: ' + String(state.error?.message || t('unavailable')) });

  ensureRoutingCss();
  const Seg = ({ value, onChange, options }) => jsx('div', { className: 'oru-seg', children:
    options.map((o) => jsx('button', {
      key: o.value, className: value === o.value ? 'oru-seg-active' : '',
      onClick: () => onChange(o.value), children: o.label,
    })) });

  return jsx('div', { style: s.section, children: [
    jsx('div', { style: s.routingHead, children: [
      jsx('div', { style: s.routingTitle, children: t('routingTitle') }),
      dirty ? jsx(Badge, { children: t('unsaved') }) : null,
      jsx('div', { style: { flex: 1 } }),
      saveMsg ? jsx('span', { style: { fontSize: 12, color: 'var(--ui-text-secondary)' }, children: saveMsg }) : null,
      dirty ? jsx(Button, { size: 'sm', variant: 'secondary', onClick: () => setDraft(state.data), children: t('discard') }) : null,
      jsx(Button, { size: 'sm', disabled: !dirty || saving, onClick: save, children: saving ? t('saving') : t('save') }),
    ] }),

    // sort + data_collection + require_parameters
    jsx('div', { style: { display: 'flex', gap: 24, flexWrap: 'wrap', margin: '10px 0' }, children: [
      jsx('div', { children: [
        jsx('div', { style: s.statLabel, children: t('sortLabel') }),
        jsx(Seg, {
          value: draft.sort || 'throughput',
          onChange: (v) => setField('sort', v),
          options: [{ value: 'throughput', label: t('optThroughput') }, { value: 'price', label: t('optPrice') }, { value: 'uptime', label: t('optUptime') }],
        }),
      ] }),
      jsx('div', { children: [
        jsx('div', { style: s.statLabel, children: t('dataLabel') }),
        jsx(Seg, {
          value: draft.data_collection || 'deny',
          onChange: (v) => setField('data_collection', v),
          options: [{ value: 'allow', label: t('allowLabel') }, { value: 'deny', label: t('denyLabel') }],
        }),
      ] }),
      jsx('div', { children: [
        jsx('div', { style: s.statLabel, children: t('requireParams') }),
        jsx('input', {
          type: 'checkbox', checked: !!draft.require_parameters,
          onChange: (e) => setField('require_parameters', e.target.checked),
        }),
      ] }),
    ] }),

    // order list (up/down reorder)
    jsx('div', { style: { margin: '10px 0' }, children: [
      jsx('div', { style: s.statLabel, children: t('orderLabel') }),
      (draft.order || []).map((p, i) => jsx('div', { key: p + i, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' }, children: [
        jsx('span', { style: { ...s.td, borderBottom: 'none', fontFamily: 'var(--ui-font-mono, monospace)', fontSize: 12 }, children: p }),
        jsx('div', { style: { flex: 1 } }),
        jsx(Button, { size: 'sm', variant: 'ghost', disabled: i === 0, onClick: () => moveOrder(i, -1), children: '↑' }),
        jsx(Button, { size: 'sm', variant: 'ghost', disabled: i === (draft.order || []).length - 1, onClick: () => moveOrder(i, 1), children: '↓' }),
        jsx(Button, { size: 'sm', variant: 'ghost', onClick: () => setField('order', draft.order.filter((_, j) => j !== i)), children: '✕' }),
      ] })),
      jsx('form', { style: { display: 'flex', gap: 8, marginTop: 6 }, onSubmit: (e) => {
        e.preventDefault();
        const v = e.target.elements.p.value.trim();
        if (v && !(draft.order || []).includes(v)) setField('order', [...(draft.order || []), v]);
        e.target.reset();
      }, children: [
        jsx('input', { name: 'p', className: 'oru-input', placeholder: t('addProviderPh'), style: { width: 200 } }),
        jsx(Button, { size: 'sm', variant: 'ghost', type: 'submit', children: t('addBtn') }),
      ] }),
    ] }),

    // only / ignore tag lists
    jsx('div', { style: { display: 'flex', gap: 32, flexWrap: 'wrap' }, children: ['only', 'ignore'].map((k) =>
      jsx('div', { key: k, children: [
        jsx('div', { style: s.statLabel, children: t(k === 'only' ? 'onlyLabel' : 'ignoreLabel') }),
        (draft[k] || []).map((p) => jsx('span', { key: p, style: {
          display: 'inline-flex', alignItems: 'center', gap: 4, margin: '2px 6px 2px 0',
          padding: '2px 8px', borderRadius: 10, border: '1px solid var(--ui-stroke-secondary)', fontSize: 11,
        }, children: [
          p,
          jsx('span', { style: { cursor: 'pointer', color: 'var(--ui-text-tertiary)' }, onClick: () =>
            setField(k, draft[k].filter((x) => x !== p)), children: '✕' }),
        ] })),
        jsx('form', { style: { display: 'inline-flex', gap: 6 }, onSubmit: (e) => {
          e.preventDefault();
          const v = e.target.elements.p.value.trim();
          if (v && !(draft[k] || []).includes(v)) setField(k, [...(draft[k] || []), v]);
          e.target.reset();
        }, children: [
          jsx('input', { name: 'p', className: 'oru-input', placeholder: t('addPh'), style: { width: 100 } }),
        ] }),
      ] }) ) }),
  ] });
}

// ---------- statusbar chip ----------

function CreditsChip() {
  const t = usePluginI18n('openrouter-usage');
  const q = useUsage();
  const u = q.data;
  const label = q.loading ? '…' : q.error || !u || u.error ? '⚠' : fmtMoney(u.remaining);
  return jsx('div', {
    style: { ...s.chipWrap, fontSize: 11, color: 'var(--ui-text-secondary)' },
    onClick: () => host.navigate('/openrouter'),
    title: t('chipTitle'),
    children: [
      jsx(Codicon, { name: 'credit-card', size: 13 }),
      jsx('span', { children: label }),
    ],
  });
}

// ---------- registration ----------

export default {
  id: 'openrouter-usage',
  name: 'OpenRouter Usage',
  register(c) {
    ctx = c;
    c.i18n.register(LOCALES);

    // Full page
    c.register({
      id: 'page',
      area: ROUTES_AREA,
      data: { path: '/openrouter' },
      render: () => jsx(OpenRouterPage, {}),
    });

    // Sidebar row under the native Usage entry
    c.register({
      id: 'nav',
      area: SIDEBAR_NAV_AREA,
      data: { path: '/openrouter', label: 'OpenRouter', codicon: 'credit-card', position: 'after:usage' },
    });

    // Ctrl+K command
    c.register({
      id: 'cmd-open',
      area: PALETTE_AREA,
      data: { title: c.i18n.t('paletteTitle') },
      run: () => host.navigate('/openrouter'),
    });

    // Чип баланса в статус-баре убран: остаток OpenRouter показывает единая
    // панель «Апельсинки» (плагин apelsinka-meter), чтобы внизу не дублировалось
    // одно и то же число. Страница /openrouter, строка в сайдбаре и команда в
    // палитре остаются здесь.
  },
};
