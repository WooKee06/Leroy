# Деплой фронта (app.avelonstore.ru)

> ⚠️ Фронт раздаётся **статики с VPS через nginx**, а не с Vercel.
> Пуш в GitHub сам по себе **не деплоит** прод. `vercel.json` в репо —
> легаси, проект с Vercel не связан.

## Процедура

```bash
npm run build
rsync -a --delete dist/ root@38.180.105.236:/opt/apps/leroy-front/dist/
```

Nginx-конфиг: `/etc/nginx/sites-available/leroy-front-443`
(root — `/opt/apps/leroy-front/dist`, SPA-fallback на `index.html`,
`/assets/` — immutable-кэш на год).

## Проверка после деплоя

```bash
# новый хеш бандла появился на проде:
curl -s https://app.avelonstore.ru/ | grep -o 'assets/index-[^"]*\.js'
# в бандле есть строки из свежего коммита:
curl -s https://app.avelonstore.ru/assets/index-<ХЕШ>.js | grep -c "<строка из коммита>"
```

Перед Cloudflare кэш не мешает: HTML отдаётся с
`cache-control: no-cache, must-revalidate`.
