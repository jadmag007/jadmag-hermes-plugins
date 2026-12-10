# openrouter-usage (fork / форк)

OpenRouter usage dashboard for Hermes: credits/balance page, activity, and a
provider routing editor. This is a maintained fork — see `NOTICE` for the
original MIT-licensed backend by Philipp (Kartax).

Дашборд расхода OpenRouter для Hermes: страница кредитов/баланса, активность
и редактор маршрутизации провайдеров. Это поддерживаемый форк — об исходном
бэкенде под MIT (Philipp, Kartax) см. `NOTICE`.

Layout / Структура:
- `agent/` — backend plugin (dashboard API routes), copy of the original, unmodified except packaging.
  Бэкенд-плагин (API-роуты дашборда) — копия оригинала без изменений, кроме упаковки.
- `desktop/plugin.js` — desktop plugin (page `/openrouter`, sidebar entry, Ctrl+K command), English/Russian.
  Desktop-плагин (страница `/openrouter`, пункт сайдбара, команда Ctrl+K), английский/русский.
