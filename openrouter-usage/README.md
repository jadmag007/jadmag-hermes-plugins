**Русский** | [English](https://github.com/jadmag007/jadmag-hermes-plugins/blob/main/openrouter-usage/readme/README.en.md)

# openrouter-usage

Дашборд расхода OpenRouter для Hermes одним файлом: кредиты/баланс, активность
и редактор маршрутизации провайдеров. Отдельный бэкенд не нужен — плагин ходит
напрямую на openrouter.ai.

Структура:
- `plugin.js` — единственный файл плагина (страница `/openrouter`, пункт сайдбара, команда Ctrl+K), английский/русский.

Ключи: впишите обычный и management-ключи в разделе «API-ключи» на странице
плагина один раз. Они хранятся локально в приложении и отправляются только на
openrouter.ai. Обычный ключ нужен для кредитов, management — для активности
и маршрутизации.

Об исходной работе Philipp (Kartax) под MIT см. `NOTICE`.
