/**
 * openrouter-cheap
 * Чип в статус-баре: 10 самых дешёвых моделей OpenRouter (категория programming).
 * Клик по названию модели копирует её slug в буфер обмена — для ручного
 * добавления (hermes config set model.default <slug> | /model | model picker).
 */
import { jsx } from 'react/jsx-runtime'
import { useCallback, useState } from 'react'
import {
  host,
  useQuery,
  Popover,
  PopoverTrigger,
  PopoverContent,
  writeClipboardText,
  usePluginI18n
} from '@hermes/plugin-sdk'


const EN = {
  loading: 'Loading catalog…', loadFailed: e => 'Could not load: ' + e, retry: 'Try again',
  empty: 'Empty catalog response.', rowTitle: (s, n) => `Copy slug: ${s} — ${n}`,
  heading: '10 cheapest · programming', hint: 'cheapest first · click a row → slug to clipboard',
  colModel: 'model (slug)', colIn: '$/M in ↑', colOut: '$/M out', colCache: 'cache',
  copied: s => 'Copied: ' + s, copyFailed: s => 'Could not copy: ' + s,
  prices: 'prices', pricesMissing: ' · some models unavailable', data: 'data', dateLocale: 'en-US',
  refresh: '⟳ refresh', triggerTitle: '10 cheapest OpenRouter models — click a row to copy its slug'
}
const RU = {
  loading: 'Загружаю каталог…', loadFailed: e => 'Не удалось загрузить: ' + e, retry: 'Повторить',
  empty: 'Пустой ответ каталога.', rowTitle: (s, n) => `Копировать slug: ${s} — ${n}`,
  heading: '10 самых дешёвых · programming', hint: 'сначала самые дешёвые · клик по строке → slug в буфер',
  colModel: 'модель (slug)', colIn: '$/M in ↑', colOut: '$/M out', colCache: 'кэш',
  copied: s => 'Скопировано: ' + s, copyFailed: s => 'Не удалось скопировать: ' + s,
  prices: 'цены', pricesMissing: ' · у части моделей цена недоступна', data: 'данные', dateLocale: 'ru-RU',
  refresh: '⟳ обновить', triggerTitle: '10 самых дешёвых моделей OpenRouter — клик по строке копирует slug'
}
const LOCALES = { en: EN, ru: RU }

const CATALOG_URL =
  'https://openrouter.ai/api/frontend/v1/public/catalog/models/find?categories=programming&order=pricing-low-to-high'
const FALLBACK_URL = 'https://openrouter.ai/api/v1/models'
const LIMIT = 10

/** Зашитый резерв: каталог OpenRouter отдаёт 403 без браузерных заголовков,
 *  а прокси может быть выключен — чип обязан показать список всегда.
 *  Цены — $ за 1M токенов, ctx — токенов. Правки вручную по мере надобности. */
const SEED = [
  { slug: 'meta/muse-ember-1.1', prompt: 0, completion: 0, ctx: 1048576 },
  { slug: 'nvidia/nemotron-3-ultra-550b-a55b', prompt: 0, completion: 0, ctx: 1000000 },
  { slug: 'z-ai/glm-5.2', prompt: 0.0069, completion: 2.61, ctx: 1048576 },
  { slug: 'upstage/solar-mini-4-5', prompt: 0.01, completion: 0.04, ctx: 524288 },
  { slug: 'deepseek/deepseek-v4.1-flash-1017', prompt: 0.02, completion: 0.2, ctx: 1048576 },
  { slug: 'qwen/qwen4-35b-a3b', prompt: 0.024, completion: 0.144, ctx: 1048576 },
  { slug: 'thinkingmachines/inkling-2-mini', prompt: 0.0241, completion: 0.0965, ctx: 1048576 },
  { slug: 'qwen/qwen3.8-27b', prompt: 0.034, completion: 1.25, ctx: 1024000 },
  { slug: 'tencent/hy4-flash', prompt: 0.035, completion: 0.1405, ctx: 1048576 },
  { slug: 'z-ai/glm-5.3-flash', prompt: 0.0356, completion: 0.0784, ctx: 1048576 }
].map(r => Object.assign({ name: r.slug, seed: true }, r))

/** Дети всегда в props; key вынимаем отдельно — jsx() третьим аргументом берёт key. */
const el = (type, props, children) => {
  const p = Object.assign({}, props || {})
  const key = p.key
  delete p.key
  if (children !== undefined) p.children = children
  return key === undefined ? jsx(type, p) : jsx(type, p, key)
}

function num(v) {
  const n = typeof v === 'number' ? v : parseFloat(v)
  return Number.isFinite(n) ? n : null
}

/** prompt-цена приходит как $ за токен → $ за 1M токенов */
function pricePerM(tokens) {
  const n = num(tokens)
  return n === null ? null : n * 1e6
}

function fmtPrice(perM) {
  if (perM === null || perM === undefined) return '-'
  if (perM === 0) return 'free'
  if (perM < 0.01) return '$' + perM.toFixed(4)
  if (perM < 1) return '$' + perM.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
  return '$' + perM.toFixed(2)
}

function pickList(payload) {
  const raw = Array.isArray(payload?.data?.models)
    ? payload.data.models
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.models)
        ? payload.models
        : []
  const seen = new Set()
  const rows = []
  for (const m of raw) {
    const slug = String(m?.slug || m?.id || '').trim()
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    const pricing = m?.endpoint?.pricing || m?.pricing || {}
    rows.push({
      slug,
      name: m?.short_name || m?.name || slug,
      prompt: pricePerM(pricing.prompt),
      completion: pricePerM(pricing.completion),
      ctx:
        m?.context_length ||
        m?.endpoint?.context_length ||
        m?.top_provider?.context_length ||
        null
    })
  }
  rows.sort((a, b) => {
    const pa = a.prompt === null ? Number.POSITIVE_INFINITY : a.prompt
    const pb = b.prompt === null ? Number.POSITIVE_INFINITY : b.prompt
    return pa - pb
  })
  return rows.slice(0, LIMIT)
}

async function getJson(url, timeoutMs) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    credentials: 'omit',
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout
      ? AbortSignal.timeout(timeoutMs || 10000)
      : undefined
  })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res.json()
}

function pickPricing(map, slug) {
  const cands = [slug]
  if (!slug.endsWith(':free')) cands.push(slug + ':free')
  const base = slug.replace(/-(\d{8})$/, '')
  if (base !== slug) cands.push(base, base + ':free')
  const paid = (pr) => ['prompt', 'completion'].some((k) => Number(pr?.[k]) > 0)
  for (const c of cands) {
    const pr = map.get(c)
    if (pr && !paid(pr)) return pr
  }
  for (const c of cands) {
    const pr = map.get(c)
    if (pr && paid(pr)) return pr
  }
  for (const c of cands) if (map.has(c)) return map.get(c)
  return null
}

async function loadCheapModels() {
  /* 1) каталог: первые 10 в сортировке pricing-low-to-high (порядок и позиции
   *    берём как на странице; здесь цен нет);
   * 2) цены: публичный API /api/v1/models (prompt/completion/input_cache_read в $/токен). */
  const cat = await getJson(CATALOG_URL, 8000)
  const raw = Array.isArray(cat?.data?.models)
    ? cat.data.models
    : Array.isArray(cat?.data)
      ? cat.data
      : []
  const top = raw.slice(0, LIMIT)
  if (!top.length) throw new Error('пустой каталог')

  let priceMap = null
  const src = 'api/v1/models'
  try {
    const pr = await getJson(FALLBACK_URL + '?pricing=default', 12000)
    const arr = Array.isArray(pr?.data) ? pr.data : []
    priceMap = new Map()
    for (const m of arr) {
      const slug = String(m?.id || m?.slug || '').trim()
      if (!slug || priceMap.has(slug)) continue
      priceMap.set(slug, m?.pricing || m?.endpoint?.pricing || {})
    }
  } catch (_) {
    priceMap = null
  }

  if (typeof console !== 'undefined') console.log('[oc] catalog', top.length, 'prices', src, 'slugs', top.slice(0, 10).map((m) => m.slug).join(' | '))
  return top.map((m, i) => {
    const pricing = (priceMap && pickPricing(priceMap, m.slug)) || {}
    const known = Object.keys(pricing).length > 0
    return {
      slug: m.slug,
      name: m.name || m.slug,
      position: i + 1,
      prompt: known ? pricePerM(pricing.prompt) : null,
      completion: known ? pricePerM(pricing.completion) : null,
      cache: known && (pricing.input_cache_read !== undefined || pricing.cached !== undefined) ? pricePerM(pricing.input_cache_read !== undefined ? pricing.input_cache_read : pricing.cached) : null,
      ctx: m.context_length || null,
      missing: !known,
      source: src
    }
  })
}

/** Канонический путь копирования приложения (Electron IPC -> Clipboard API),
 *  затем textarea-фолбэк: в webview navigator.clipboard может быть запрещён. */
async function copyText(text) {
  const t = String(text || '')
  if (!t) return false
  try {
    await writeClipboardText(t)
    return true
  } catch (_) {
    /* ниже фолбэки */
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(t)
      return true
    }
  } catch (_) {
    /* ниже фолбэк */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = t
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '-1000px'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch (_) {
    return false
  }
}

// Цвет чипа в статус-баре: нейтральный серый из темы, как стандартные чипы Hermes.
// Чтобы включить акцент темы, заменить на 'var(--ui-accent)'.
const CHIP_COLOR = 'var(--ui-text-tertiary)';

const s = {
  chip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    height: '20px',
    padding: '0 7px',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '11px',
    lineHeight: '18px',
    color: CHIP_COLOR,
    background: 'transparent'
  },
  /* Ширину задаёт PopoverContent (356px, max-width 92vw в CheapChip) — компактно:
   * max-content растягивал fixed-layout таблицу до самого длинного slug.
   * Подложке SDK по умолчанию w-72=288px, и блок шире неё вылезал за фон. */
  box: {
    boxSizing: 'border-box',
    padding: '10px 12px',
    overflow: 'hidden'
  },
  head: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '2px 8px',
    marginBottom: '6px'
  },
  title: { fontSize: '12px', fontWeight: 600 },
  hint: { fontSize: '10px', color: 'var(--muted-foreground)' },
  /* tableLayout: fixed — иначе nowrap-ячейки раздувают таблицу шире поповера. */
  table: {
    width: '100%',
    tableLayout: 'fixed',
    borderCollapse: 'collapse',
    fontSize: '11px'
  },
  th: {
    textAlign: 'left',
    fontWeight: 500,
    color: 'var(--muted-foreground)',
    padding: '2px 4px',
    borderBottom: '1px solid var(--border)'
  },
  thNum: {
    textAlign: 'right',
    fontWeight: 500,
    color: 'var(--muted-foreground)',
    padding: '2px 4px',
    borderBottom: '1px solid var(--border)'
  },
  row: { cursor: 'copy' },
  /* Фиксированные ширины колонок (tableLayout: fixed иначе игнорируется):
   *  узкие — цены/ctx, остальное забирает slug с эллипсисом. */
  colNum: { width: '16px' },
  colPrice: { width: '52px' },
  colCache: { width: '42px' },
  tdNum: { padding: '3px 4px', opacity: 0.55, width: '16px' },
  tdName: {
    padding: '3px 4px',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  tdPrice: {
    padding: '3px 4px',
    textAlign: 'right',
    whiteSpace: 'nowrap',
    overflow: 'hidden'
  },
  status: {
    marginTop: '6px',
    fontSize: '10px',
    minHeight: '13px',
    color: 'var(--muted-foreground)'
  },
  err: { marginTop: '6px', fontSize: '11px', color: 'var(--muted-foreground)' },
  btn: {
    marginTop: '6px',
    fontSize: '11px',
    padding: '3px 8px',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer'
  }
}



/* colgroup задаёт ширины колонок для tableLayout: fixed. */
const COLS = el('colgroup', { key: 'cols' }, [
  el('col', { key: 'n', style: s.colNum }),
  el('col', { key: 'm' }),
  el('col', { key: 'i', style: s.colPrice }),
  el('col', { key: 'o', style: s.colPrice }),
  el('col', { key: 'c', style: s.colCache })
])

function CheapPanel() {
  const t = usePluginI18n('openrouter-cheap')
  const HEAD = el('thead', { key: 'thead' }, el('tr', {}, [
      el('th', { key: 'n', style: s.th }),
      el('th', { key: 'm', style: s.th, children: t('colModel') }),
      el('th', { key: 'i', style: s.thNum, children: t('colIn') }),
      el('th', { key: 'o', style: s.thNum, children: t('colOut') }),
      el('th', { key: 'c', style: s.thNum, children: t('colCache') })
    ]))
  const [copied, setCopied] = useState('')
  const q = useQuery({
    queryKey: ['openrouter-cheap'],
    queryFn: loadCheapModels,
    staleTime: 5 * 60 * 1000,
    retry: 0
  })
  const rows = Array.isArray(q.data) ? q.data : []
  const seeded = rows.length > 0 && rows[0].seed === true

  const onCopy = useCallback(async slug => {
    const ok = await copyText(slug)
    setCopied(ok ? t('copied', slug) : t('copyFailed', slug))
    try {
      if (ok) host.notify({ kind: 'success', message: t('copied', slug) })
      else host.notifyError(t('copyFailed', slug))
    } catch (_) {
      /* тост не критичен */
    }
  }, [t])

  let rowsNode
  if (q.isLoading || q.isPending) {
    rowsNode = el('div', { key: 'load', style: s.err, children: t('loading') })
  } else if (q.error) {
    rowsNode = el('div', { key: 'err' }, [
      el('div', {
        key: 'e',
        style: s.err,
        children: t('loadFailed', String(q.error.message || q.error))
      }),
      el('button', {
        key: 'r',
        type: 'button',
        style: s.btn,
        onClick: () => q.refetch(),
        children: t('retry')
      })
    ])
  } else if (!rows.length) {
    rowsNode = el('div', { key: 'empty', style: s.err, children: t('empty') })
  } else {
    rowsNode = el('table', { key: 'rows', style: s.table }, [
      COLS,
      HEAD,
      el('tbody', { key: 'rows' }, rows.map((r, i) =>
        el(
          'tr',
          {
            key: r.slug,
            style: s.row,
            title: t('rowTitle', r.slug, r.name),
            onClick: () => onCopy(r.slug),
            onMouseEnter: e => {
              e.currentTarget.style.background = 'var(--accent)'
            },
            onMouseLeave: e => {
              e.currentTarget.style.background = ''
            }
          },
          [
            el('td', { key: 'n', style: s.tdNum, children: String(i + 1) }),
            el('td', { key: 's', style: s.tdName, children: r.slug }),
            el('td', { key: 'p', style: s.tdPrice, children: fmtPrice(r.prompt) }),
            el('td', { key: 'o', style: s.tdPrice, children: fmtPrice(r.completion) }),
            el('td', { key: 'c', style: s.tdPrice, children: fmtPrice(r.cache) })
          ]
        )
      ))
    ])
  }

  return el('div', { style: s.box }, [
    el('div', { key: 'h', style: s.head }, [
      el('div', { key: 't', style: s.title, children: t('heading') }),
      el('div', {
        key: 'y',
        style: s.hint,
        children: t('hint')
      })
    ]),
    el('div', { key: 'b' }, [rowsNode]),
    el('div', { key: 'st', style: s.status }, [
      copied
        ? copied
        : t('prices') + ': ' + (rows[0]?.source || '—') +
          (rows.length && rows[0].missing ? t('pricesMissing') : '') +
          ' · ' + t('data') + ': ' + new Date().toLocaleDateString(t('dateLocale')),
      el('button', {
        key: 'ref',
        type: 'button',
        style: s.btn,
        onClick: () => q.refetch(),
        disabled: q.isLoading
      }, t('refresh'))
    ])
  ])
}

function CheapChipRoot() {
  const t = usePluginI18n('openrouter-cheap')
  const [open, setOpen] = useState(false)
  return el(
    Popover,
    { open, onOpenChange: setOpen },
    [
      el(
        PopoverTrigger,
        {
          key: 'trigger',
          style: s.chip,
          title: t('triggerTitle')
        },
        [
          el('span', { key: 'i', children: '⚡' }),
          el('span', { key: 'l', children: 'cheap 10' })
        ]
      ),
      open
        ? el(PopoverContent, { key: 'content', side: 'top', align: 'end', style: { width: '356px', maxWidth: '92vw' } }, [
            el(CheapPanel, { key: 'panel' })
          ])
        : null
    ]
  )
}

export default {
  id: 'openrouter-cheap',
  name: 'OpenRouter cheap models',
  register(ctx) {
    ctx.i18n.register(LOCALES)
    ctx.register({
      id: 'chip',
      area: 'statusBar.right',
      order: 121,
      render: () => jsx(CheapChipRoot, {})
    })
  }
}
