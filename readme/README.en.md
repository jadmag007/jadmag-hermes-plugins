<h1 align="center">Jadmag plugins</h1>

<p align="center"><a href="https://github.com/jadmag007/jadmag-hermes-plugins/blob/main/README.md">Русский</a> | <b>English</b></p>

User plugins for the Hermes desktop app.

- `openrouter-cheap/` — status-bar chip: 10 cheapest OpenRouter programming models ($/M in/out/cache). Click a row to copy its slug.
- `apelsinka-meter/` — unified status-bar meter: session tokens, cache cost, session cost, OpenRouter balance, context fill. Click for a short summary: session cost, cache spend, context fill, balance.
- `openrouter-usage/` — OpenRouter usage dashboard page (credits, activity by cost or by tokens) + provider routing editor. Single file, no backend: the regular key is auto-pulled from your Hermes .env; the management key is entered via the gear button on the page. See its `NOTICE` and `README.md`.

## Install

Automatically (recommended): download `install.bat` and `install.ps1` from the repository root and run `install.bat`. It downloads the latest version from GitHub, installs/updates the plugins (previous versions are kept in a backup under `%LOCALAPPDATA%\hermes\backups\`) and reminds you to restart Hermes. Running it again updates to the newest version.

Desktop plugins: copy the plugin folder into `%LOCALAPPDATA%\hermes\desktop-plugins\` and restart Hermes.

## Languages

Plugins follow the Hermes UI language automatically. English and Russian bundles ship with every plugin; other UI languages fall back to English.
