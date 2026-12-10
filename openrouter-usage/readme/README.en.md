[Русский](https://github.com/jadmag007/jadmag-hermes-plugins/blob/main/openrouter-usage/README.md) | **English**

# openrouter-usage

OpenRouter usage dashboard for Hermes in a single file: credits/balance,
activity, and a provider routing editor. No separate backend needed — the
plugin talks to openrouter.ai directly.

Layout:
- `plugin.js` — the only plugin file (page `/openrouter`, sidebar entry, Ctrl+K command), English/Russian.

Keys: enter your regular and management keys once in the "API keys" section on
the plugin page. They are stored locally in the app and sent only to
openrouter.ai. The regular key covers credits; the management key unlocks
activity and routing.

See `NOTICE` for the original MIT-licensed work by Philipp (Kartax).
