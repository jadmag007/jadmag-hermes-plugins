# Hermes desktop plugins

User plugins for the Hermes desktop app.

- `openrouter-cheap/` — status-bar chip: 10 cheapest OpenRouter programming models ($/M in/out/cache). Click a row to copy its slug.
- `apelsinka-meter/` — unified status-bar meter: session tokens, cache cost, session cost, OpenRouter balance, context fill. Click for a full summary.
- `openrouter-usage/` — OpenRouter usage dashboard page (credits, activity) + provider routing editor. Fork: see its `NOTICE` and `README.md`.

## Install

Desktop plugins: copy the plugin folder into `%LOCALAPPDATA%\hermes\desktop-plugins\` and restart Hermes.
`openrouter-usage` also needs its agent backend: copy `openrouter-usage/agent/` into `~/.hermes/plugins/openrouter-usage/`.

## Languages

Plugins follow the Hermes UI language automatically. English and Russian bundles ship with every plugin; other UI languages fall back to English.
