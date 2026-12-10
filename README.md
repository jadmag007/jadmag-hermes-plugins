# Hermes desktop plugins / Плагины рабочего стола Hermes

User plugins for the Hermes desktop app.
Пользовательские плагины для приложения Hermes desktop.

- `openrouter-cheap/` — status-bar chip: 10 cheapest OpenRouter programming models ($/M in/out/cache). Click a row to copy its slug.
  Чип в статус-баре: 10 самых дешёвых programming-моделей OpenRouter ($/M вход/выход/кэш). Клик по строке копирует slug.
- `apelsinka-meter/` — unified status-bar meter: session tokens, cache cost, session cost, OpenRouter balance, context fill. Click for a full summary.
  Единый счётчик в статус-баре: токены сессии, стоимость кэша, расход сессии, баланс OpenRouter, заполнение контекста. Клик — полная сводка.
- `openrouter-usage/` — OpenRouter usage dashboard page (credits, activity) + provider routing editor. Fork: see its `NOTICE` and `README.md`.
  Страница расхода OpenRouter (кредиты, активность) + редактор маршрутизации провайдеров. Форк: см. `NOTICE` и `README.md` внутри.

## Install / Установка

Desktop plugins: copy the plugin folder into `%LOCALAPPDATA%\hermes\desktop-plugins\` and restart Hermes.
Desktop-плагины: скопируйте папку плагина в `%LOCALAPPDATA%\hermes\desktop-plugins\` и перезапустите Hermes.
`openrouter-usage` also needs its agent backend: copy `openrouter-usage/agent/` into `~/.hermes/plugins/openrouter-usage/`.
Для `openrouter-usage` также нужен агентный бэкенд: скопируйте `openrouter-usage/agent/` в `~/.hermes/plugins/openrouter-usage/`.

## Languages / Языки

Plugins follow the Hermes UI language automatically. English and Russian bundles ship with every plugin; other UI languages fall back to English.
Плагины следуют языку интерфейса Hermes автоматически. В каждый плагин входят английский и русский словари; для прочих языков интерфейса используется английский.
