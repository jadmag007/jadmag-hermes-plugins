<h1 align="center">Jadmag plugins</h1>

<p align="center"><b>Русский</b> | <a href="https://github.com/jadmag007/jadmag-hermes-plugins/blob/main/readme/README.en.md">English</a></p>

Пользовательские плагины для приложения Hermes desktop.

- `openrouter-cheap/` — чип в статус-баре: 10 самых дешёвых programming-моделей OpenRouter ($/M вход/выход/кэш). Клик по строке копирует slug.
- `apelsinka-meter/` — единый счётчик в статус-баре: токены сессии, стоимость кэша, расход сессии, баланс OpenRouter, заполнение контекста. Клик — полная сводка.
- `openrouter-usage/` — страница расхода OpenRouter (кредиты, активность) + редактор маршрутизации провайдеров. Одним файлом, без бэкенда: ключи вписываются на странице плагина. См. `NOTICE` и `README.md` внутри.

## Установка

Автоматически (рекомендуется): скачайте `install.bat` и `install.ps1` из корня репозитория и запустите `install.bat`. Он сам скачает свежую версию с GitHub, установит/обновив плагины (предыдущие версии сохранит в бэкап в `%LOCALAPPDATA%\hermes\backups\`) и напомнит перезапустить Hermes. Повторный запуск — обновление до актуальной версии.

Desktop-плагины: скопируйте папку плагина в `%LOCALAPPDATA%\hermes\desktop-plugins\` и перезапустите Hermes.
Для `openrouter-usage` также нужен агентный бэкенд: скопируйте `openrouter-usage/agent/` в `~/.hermes/plugins/openrouter-usage/`.

## Языки

Плагины следуют языку интерфейса Hermes автоматически. В каждый плагин входят английский и русский словари; для прочих языков интерфейса используется английский.
