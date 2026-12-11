[Русский](https://github.com/jadmag007/jadmag-hermes-plugins/blob/main/openrouter-usage/README.md) | **English**

# openrouter-usage

OpenRouter usage dashboard for Hermes in a single file: credits/balance,
activity, and a provider routing editor. No separate backend needed — the
plugin talks to openrouter.ai directly.

Layout:
- `plugin.js` — the only plugin file (page `/openrouter`, sidebar entry, Ctrl+K command), English/Russian.

Keys: the regular key is auto-pulled from your Hermes .env when set there;
enter the management key manually via the gear button at the top right
(the keys panel is collapsed by default and opens only when a key is missing).
Keys are stored locally in the app and sent only to openrouter.ai. The regular
key covers credits; the management key unlocks activity and routing. The
provider routing editor is likewise collapsed by default (section heading).
Free models appear in the statistics at $0. The activity table can be switched between cost ($) and tokens — sorting and bars follow the selected metric.

See `NOTICE` for the original MIT-licensed work by Philipp (Kartax).
