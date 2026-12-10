import { jsx } from 'react/jsx-runtime';
import { host, useValue, useQuery, usePluginI18n } from '@hermes/plugin-sdk';

// Единая панель «Апельсинки» в статус-баре.
//
// Было три чипа (🍊 токены, 🍊Σ деньги, 💳 баланс из openrouter-usage) плюс
// бренд-метка — теперь один: токены, кэш (объём и его цена), расход сессии,
// остаток баланса и заполнение контекста. Всё остальное — по клику.
//
// ВАЖНО: focusedUsage — НАКОПИТЕЛЬНЫЕ счётчики сессии (tui_gateway `_get_usage`:
// session_input_tokens / session_output_tokens / session_prompt_tokens), между
// ходами не сбрасываются.
//
// Деньги — три источника по убыванию точности:
//   1) `/session-cost` (state.db: cost_usd + cost_status) — факт, когда фронт
//      работает с перезапущенным бэкендом и агентская хука кладёт в учёт цену
//      из ответа OpenRouter (usage.cost);
//   2) `/prices?model=…` — тариф за 1M токенов, оценка по токенам;
//   3) gateway-метод `model.options` — те же цены строками («$0.0372»), если
//      бэкенд-роутер плагина недоступен (404 у старого веб-сервера).
// Причина пустых цифр видна по строке `[apelsinka-meter] diag` в desktop.log —
// диагностика включается флагом globalThis.__apelsinkaMeterDebug = true.

const ID = 'apelsinka-meter';
const COST_POLL_MS = 15000;

const EN = {
  numLocale: 'en-US', warnPrice: '⚠price', cachePart: (n, c) => `cache ${n}/${c}`, balancePart: r => 'left ' + r,
  scopeSession: 'session', scopeRun: 'this run',
  costLine: (a, note, calls, scope) => `Session cost: ${a}${note}, ${calls} requests · tokens (${scope}) · catalog prices`,
  costActual: 'provider actual', costEstimate: 'Hermes estimate',
  inLine: (n, p) => `  in ${n} tok. × ${p} per 1M`, cacheLine: (n, p) => `  cache ${n} tok. × ${p} per 1M`,
  cacheWrite: (n, p) => ` + write ${n} tok. × ${p}`, cacheShare: pct => ` (${pct}% of cost)`,
  outLine: (n, p) => `  out ${n} tok. × ${p} per 1M`, byModelHead: 'By model and task:',
  byModelRow: (c, m, tag, calls) => `  ${c} — ${m}${tag} · ${calls} req.`, reasonPart: n => `, reasoning ${n}`,
  ctxLine: pct => `Context: ${pct}%`, ctxOf: (a, b) => ` (${a} of ${b})`,
  balanceFull: (r, u, t) => `OpenRouter balance: ${r} left, ${u} spent of ${t}`, balanceErr: e => 'OpenRouter balance: ' + e,
  priceChanges: n => `Price changes: ±${n} (click for list)`,
  sessionTitle: s => 'Session' + (s ? ' · ' + s : ''), modelLine: m => 'Model: ' + m, modelEmpty: 'Model: —',
  pricesTitle: (src, a, b, c) => `Prices per 1M (${src}): in ${a}, out ${b}, cache ${c}`,
  srcCatalog: 'catalog', srcList: 'model list', freeModel: 'Free model', pricesEmpty: 'Prices: —',
  balanceTitle: (r, t) => `Balance: ${r} left of ${t}`, balanceEmpty: 'Balance: —', clickSummary: 'Click for full summary',
  notifyTitle: 'Session cost', noChanges: 'No price changes since the last snapshot.',
  upHead: 'Price increases:', downHead: 'Price decreases:', fieldInput: 'input', fieldOutput: 'output', fieldCache: 'cache'
};
const RU = {
  numLocale: 'ru-RU', warnPrice: '⚠цена', cachePart: (n, c) => `кэш ${n}/${c}`, balancePart: r => 'ост. ' + r,
  scopeSession: 'сессия', scopeRun: 'этот запуск',
  costLine: (a, note, calls, scope) => `Расход сессии: ${a}${note}, ${calls} запросов · токены ${scope} · цены по каталогу`,
  costActual: 'факт по ответу провайдера', costEstimate: 'оценка Hermes',
  inLine: (n, p) => `  вход ${n} ток. × ${p} за 1M`, cacheLine: (n, p) => `  кэш ${n} tok. × ${p} за 1M`,
  cacheWrite: (n, p) => ` + запись ${n} ток. × ${p}`, cacheShare: pct => ` (${pct}% расхода)`,
  outLine: (n, p) => `  исход ${n} ток. × ${p} за 1M`, byModelHead: 'По моделям и задачам:',
  byModelRow: (c, m, tag, calls) => `  ${c} — ${m}${tag} · ${calls} запр.`, reasonPart: n => `, reasoning ${n}`,
  ctxLine: pct => `Контекст: ${pct}%`, ctxOf: (a, b) => ` (${a} из ${b})`,
  balanceFull: (r, u, t) => `Баланс OpenRouter: остаток ${r}, израсходовано ${u} из ${t}`, balanceErr: e => 'Баланс OpenRouter: ' + e,
  priceChanges: n => `Изменения цен: ±${n} (клик за списком)`,
  sessionTitle: s => 'Сессия' + (s ? ' · ' + s : ''), modelLine: m => 'Модель: ' + m, modelEmpty: 'Модель: —',
  pricesTitle: (src, a, b, c) => `Цены за 1M (${src}): вход ${a}, исход ${b}, кэш ${c}`,
  srcCatalog: 'каталог', srcList: 'список моделей', freeModel: 'Модель бесплатная', pricesEmpty: 'Цены: —',
  balanceTitle: (r, t) => `Баланс: остаток ${r} из ${t}`, balanceEmpty: 'Баланс: —', clickSummary: 'Клик — полная сводка',
  notifyTitle: 'Расход сессии', noChanges: 'Изменений цен с прошлого снимка нет.',
  upHead: 'Подорожали:', downHead: 'Подешевели:', fieldInput: 'вход', fieldOutput: 'исход', fieldCache: 'кэш'
};
const LOCALES = { en: EN, ru: RU };


const fmtK = n => (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n ?? 0));
const fmtM = n => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : fmtK(n ?? 0));

// Расход разговора на flash-модели — сотые доли цента: до $0.01 четыре знака.
const fmtUsd = v => {
  if (v == null || !Number.isFinite(v)) return '—';
  if (v >= 1) return '$' + v.toFixed(2);
  if (v >= 0.01) return '$' + v.toFixed(3);
  return '$' + v.toFixed(4);
};

const fmtPrice = v => {
  if (v == null) return '—';
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return 'free';
  if (n < 0.01) {
    let prec = 3;
    while (prec < 8 && Math.round(n * Math.pow(10, prec)) === 0) prec += 1;
    return '$' + n.toFixed(prec).replace(/0+$/, '').replace(/\.$/, '');
  }
  return '$' + n.toFixed(2);
};

const errText = e => (e && (e.message || String(e)) || '').slice(0, 160);

// ── цены ─────────────────────────────────────────────────────────────────────

async function restPrices(modelId) {
  if (!modelId) return null;
  const payload = await _ctx.rest(`/prices?model=${encodeURIComponent(modelId)}`, { timeoutMs: 30000 });
  if (!payload || payload.error || !payload.prices) return null;
  const p = payload.prices;
  if (p.free) return { free: true, input: 0, output: 0, cache: 0, source: 'rest' };
  const num = v => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const input = num(p.prompt);
  const output = num(p.completion);
  const cache = num(p.cache_read);
  if (input == null && output == null) return null;
  return { free: false, input: input ?? 0, output: output ?? 0, cache: cache ?? input ?? 0, source: 'rest' };
}

async function gatewayPrices(modelId) {
  if (!modelId) return null;
  const low = modelId.toLowerCase();
  const money = v => {
    if (v == null) return null;
    const t = String(v).trim();
    if (!t || /free/i.test(t)) return 0;
    const n = Number(t.replace(/[^0-9.eE+-]/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  const pick = payload => {
    const providers = (payload && payload.providers) || [];
    let loose = null;
    for (const p of providers) {
      const pr = (p && p.pricing) || {};
      if (pr[modelId]) return pr[modelId];
      for (const key of Object.keys(pr)) {
        const k = key.toLowerCase();
        if (!loose && (k === low || k.endsWith('/' + low))) loose = pr[key];
      }
    }
    return loose;
  };
  let row = pick(await host.request('model.options', {}));
  if (!row) row = pick(await host.request('model.options', { refresh: true }, 60000));
  if (!row) return null;
  if (row.free) return { free: true, input: 0, output: 0, cache: 0, source: 'gateway' };
  const input = money(row.input);
  const output = money(row.output);
  const cache = money(row.cache);
  if (input == null && output == null) return null;
  return { free: false, input: input ?? 0, output: output ?? 0, cache: cache ?? input ?? 0, source: 'gateway' };
}

// Оценка: вход × цена входа + чтение кэша × цена кэша + исход × цена исхода.
// usage.prompt — весь вход (вход + чтение + запись кэша), usage.input — только
// некэшированный, поэтому кэш = prompt − input.
function estimateCost(u, price) {
  if (!u || !price) return null;
  if (price.free) return 0;
  const input = u.input || 0;
  const output = u.output || 0;
  const cacheRead = (u.prompt || 0) > input ? (u.prompt || 0) - input : 0;
  return (input * price.input + cacheRead * price.cache + output * price.output) / 1e6;
}

const FIELD_KEYS = { prompt: 'fieldInput', completion: 'fieldOutput', cache_read: 'fieldCache' };
const sign = pct => (pct > 0 ? '+' : '') + pct + '%';

function detailsText(lines, changes, t) {
  const parts = lines.filter(Boolean);
  if (!changes || !changes.length) {
    parts.push(t('noChanges'));
    return parts.join('\n\n');
  }
  const up = changes.filter(c => c.pct > 0);
  const down = changes.filter(c => c.pct < 0);
  const fmt = c => `${c.model} · ${t(FIELD_KEYS[c.field] || c.field)} ${sign(c.pct)} (${fmtPrice(c.from)} → ${fmtPrice(c.to)})`;
  if (up.length) parts.push(t('upHead') + '\n' + up.slice(0, 6).map(fmt).join('\n'));
  if (down.length) parts.push(t('downHead') + '\n' + down.slice(0, 6).map(fmt).join('\n'));
  return parts.join('\n\n');
}

// ── панель ───────────────────────────────────────────────────────────────────

function MeterPanel() {
  const t = usePluginI18n(ID);
  const u = useValue(host.state.focusedUsage);
  const model = useValue(host.state.model);
  const storedSid = useValue(host.state.focusedStoredSessionId);
  const runtimeSid = useValue(host.state.focusedSessionId);
  const sid = storedSid || runtimeSid || '';

  const usageModel = u && (u.model || u.model_id || u.model_name);
  const modelId = model || usageModel || '';

  const qs = useQuery({
    queryKey: ['session-cost', sid],
    queryFn: () => _ctx.rest(`/session-cost?sid=${encodeURIComponent(sid)}`, { timeoutMs: 15000 }),
    refetchInterval: COST_POLL_MS,
    staleTime: 10000,
    retry: 0
  });
  const qp = useQuery({
    queryKey: ['model-price-num', modelId],
    queryFn: () => restPrices(modelId),
    refetchInterval: 1800000,
    staleTime: 600000,
    retry: 0
  });
  const qg = useQuery({
    queryKey: ['model-price-gw', modelId],
    queryFn: () => gatewayPrices(modelId),
    refetchInterval: 1800000,
    staleTime: 600000,
    retry: 0,
    enabled: Boolean(modelId) && !qp.data && !qp.isLoading
  });
  const qc = useQuery({
    queryKey: ['price-changes'],
    queryFn: () => _ctx.rest('/prices', { timeoutMs: 25000 }),
    refetchInterval: 1800000,
    staleTime: 1800000,
    retry: 0
  });
  const qb = useQuery({
    queryKey: ['or-balance'],
    queryFn: () => _ctx.rest('/balance', { timeoutMs: 20000 }),
    refetchInterval: 300000,
    staleTime: 120000,
    retry: 0
  });

  const db = qs.data && !qs.data.error ? qs.data : null;
  const price = qp.data || qg.data || null;
  const changes = (qc.data && qc.data.changes) || [];
  const balance = qb.data && !qb.data.error ? qb.data : null;

  const exact = db && db.cost_usd != null && db.calls ? Number(db.cost_usd) : null;
  const estimate = estimateCost(u, price);
  const cost = exact != null ? exact : estimate;
  const isExact = exact != null && db.cost_status === 'actual';

  // Токены — из той же строки, откуда деньги. Живые счётчики `focusedUsage`
  // начинаются с нуля при возобновлении старой сессии, а расход в db — за всю
  // её жизнь; смешивать нельзя (получалось «↑73k, $0.30»).
  const dbTok = db && (db.input || db.output || db.cache_read || db.cache_write)
    ? { input: db.input || 0, output: db.output || 0, cache_read: db.cache_read || 0, cache_write: db.cache_write || 0, calls: db.calls || 0, scope: t('scopeSession') }
    : null;
  const tok = dbTok || {
    input: (u && u.input) || 0,
    output: (u && u.output) || 0,
    cache_read: u && u.prompt ? Math.max(0, (u.prompt || 0) - (u.input || 0)) : 0,
    cache_write: 0,
    calls: (u && u.calls) || 0,
    scope: t('scopeRun')
  };

  // Кэш — отдельная (обычно главная) статья расхода: чтение по цене кэша,
  // запись — по цене входа.
  const cacheTokens = tok.cache_read;
  const cacheCost = price && !price.free && (cacheTokens || tok.cache_write)
    ? (cacheTokens * price.cache + tok.cache_write * price.input) / 1e6
    : null;

  // Диагностика: строка на смену источника денег — по ней видно, чего не хватает.
  try {
    const dbKey = db ? 'ok:' + db.cost_status : 'err:' + errText(qs.error || 'no-data');
    const prKey = price ? price.source + ':' + price.input + '/' + price.output + '/' + price.cache
      : 'err:' + errText(qp.error || qg.error || 'no-data');
    const sig = `v2|${modelId}|${dbKey}|${prKey}|${cost == null ? 'no-cost' : 'cost'}`;
    if (globalThis.__apelsinkaMeterSig !== sig) {
      globalThis.__apelsinkaMeterSig = sig;
      if (globalThis.__apelsinkaMeterDebug) console.error('[apelsinka-meter] diag', JSON.stringify({
        sid, modelId,
        usage: u ? { input: u.input, output: u.output, prompt: u.prompt, calls: u.calls } : null,
        tok: tok ? { scope: tok.scope, input: tok.input, output: tok.output, cache_read: tok.cache_read, calls: tok.calls } : null,
        db: dbKey, price: prKey, cost, isExact,
        restErr: errText(qp.error), gwErr: errText(qg.error),
        balance: balance ? balance.remaining : errText(qb.error)
      }));
    }
  } catch (e) { /* диагностика не должна ломать панель */ }

  const hasTokens = Boolean(u && (u.input || u.output || u.calls));
  const ctxPct = u && u.context_percent != null ? Math.round(u.context_percent) : null;

  const parts = [];
  if (tok.input || tok.output || tok.calls) {
    parts.push(`↑${fmtM(tok.input)} ↓${fmtM(tok.output)}`);
    if (cost == null) parts.push(t('warnPrice'));
    else parts.push((isExact ? '' : '≈') + fmtUsd(cost));
    if (cacheCost != null) parts.push(t('cachePart', fmtM(cacheTokens), fmtUsd(cacheCost)));
  }
  if (ctxPct != null) parts.push(`ctx ${ctxPct}%`);
  if (balance) parts.push(t('balancePart', fmtUsd(balance.remaining)));
  if (!parts.length) parts.push('—');

  const shortModel = modelId ? modelId.split('/').pop().replace(/-\d{8}$/, '') : '';

  const lines = [];
  if (tok.input || tok.output || tok.calls) {
    lines.push(t('costLine', (isExact ? '' : '≈') + fmtUsd(cost), db && db.cost_status ? ' (' + t(db.cost_status === 'actual' ? 'costActual' : 'costEstimate') + ')' : '', tok.calls || 0, tok.scope));
    lines.push(t('inLine', tok.input.toLocaleString(t('numLocale')), fmtPrice(price && price.input)));
    lines.push(t('cacheLine', cacheTokens.toLocaleString(t('numLocale')), fmtPrice(price && price.cache))
      + (tok.cache_write ? t('cacheWrite', tok.cache_write.toLocaleString(t('numLocale')), fmtPrice(price && price.input)) : '')
      + (cacheCost != null ? ' = ' + fmtUsd(cacheCost) + (cost > 0 ? t('cacheShare', Math.round((cacheCost / cost) * 100)) : '') : ''));
    lines.push(t('outLine', tok.output.toLocaleString(t('numLocale')), fmtPrice(price && price.output)));
    const rows = (db && db.by_model) || [];
    if (rows.length > 1) {
      lines.push(t('byModelHead'));
      for (const r of rows.slice(0, 6)) {
        const tag = r.task ? ` · ${r.task}` : '';
        lines.push(t('byModelRow', fmtUsd(r.cost_usd), r.model.split('/').pop(), tag, r.calls)
          + (r.reasoning ? t('reasonPart', r.reasoning.toLocaleString(t('numLocale'))) : ''));
      }
    }
    if (ctxPct != null) lines.push(t('ctxLine', ctxPct) + (u.context_used && u.context_max ? t('ctxOf', u.context_used.toLocaleString(t('numLocale')), u.context_max.toLocaleString(t('numLocale'))) : ''));
  }
  lines.push(balance
    ? t('balanceFull', fmtUsd(balance.remaining), fmtUsd(balance.usage), fmtUsd(balance.total))
    : t('balanceErr', errText(qb.error) || '—'));
  if (changes.length) lines.push(t('priceChanges', changes.length));

  const title = [
    t('sessionTitle', shortModel),
    modelId ? t('modelLine', modelId) : t('modelEmpty'),
    price && !price.free
      ? t('pricesTitle', price.source === 'rest' ? t('srcCatalog') : t('srcList'), fmtPrice(price.input), fmtPrice(price.output), fmtPrice(price.cache))
      : (price && price.free ? t('freeModel') : t('pricesEmpty')),
    balance ? t('balanceTitle', fmtUsd(balance.remaining), fmtUsd(balance.total)) : t('balanceEmpty'),
    t('clickSummary')
  ].join('\n');

  return jsx('span', {
    style: chipStyle,
    title,
    onClick: () => {
      try {
        host.notify({ kind: 'info', title: t('notifyTitle'), message: detailsText(lines, changes, t), detail: model || '' });
      } catch (e) { console.error('[apelsinka-meter] notify:', e); }
    },
    children: parts.join(' · ')
  });
}

// Цвет чипа в статус-баре: нейтральный серый из темы, как стандартные чипы Hermes.
// Чтобы включить акцент темы, заменить на 'var(--ui-accent)'.
const CHIP_COLOR = 'var(--ui-text-tertiary)';

const chipStyle = {
  color: CHIP_COLOR,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  userSelect: 'none',
  cursor: 'pointer',
  fontSize: '0.6875rem',
  whiteSpace: 'nowrap'
};

let _ctx = null;

export default {
  id: ID,
  name: 'Apelsinka meter',
  register(ctx) {
    ctx.i18n.register(LOCALES);
    _ctx = ctx;
    ctx.register({ id: 'panel', area: 'statusBar.right', order: 120, render: () => jsx(MeterPanel, {}) });
  }
};
