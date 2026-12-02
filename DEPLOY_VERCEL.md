# Розгортання WorkNest на Vercel

Проєкт для розгортання — каталог **`Лаб_6/src`** (саме там лежать `app.js`,
`vercel.json` і `api/index.js`). Для роботи потрібна PostgreSQL-база;
найпростіший безкоштовний варіант — **Neon** (або Vercel Postgres).

## 1. Створити базу даних

1. Зареєструватися на [neon.com](https://neon.com) і створити проєкт.
2. Скопіювати **Connection string** (рядок виду
   `postgresql://user:password@host/db?sslmode=require`).
3. Застосувати схему та тестові дані:

```bash
psql "postgresql://..." -f Лаб_6/sql.sql
```

> Скрипт містить `DROP TABLE`, тому запускати його треба лише для нової
> порожньої бази. Він створює і таблицю `session` для сесій на Vercel.

## 2. Задеплоїти застосунок

```bash
cd Лаб_6/src
npx vercel login          # вхід через GitHub
npx vercel                # перший деплой (preview)
npx vercel --prod         # production-деплой
```

Під час першого запуску Vercel запитає налаштування — погодьтеся з
автовизначенням. **Root Directory** має бути `Лаб_6/src` (якщо деплоїте
з кореня репозиторію, вкажіть це в налаштуваннях проєкту).

## 3. Додати змінні середовища

У Vercel: **Project → Settings → Environment Variables** додайте:

| Змінна | Значення |
|---|---|
| `DATABASE_URL` | повний рядок підключення Neon |
| `DB_SSL` | `true` |
| `SESSION_SECRET` | довільний довгий секрет |
| `JWT_SECRET` | довільний довгий секрет для API |
| `JWT_EXPIRES_IN` | `8h` |
| `NODE_ENV` | `production` |

Після додавання змінних зробіть **Redeploy** (Deployments → … → Redeploy).

## 4. Перевірити

- Головна: `https://<project>.vercel.app/`
- Вхід: `https://<project>.vercel.app/login`
- API: `https://<project>.vercel.app/api/v1/health`
- Документація API: `https://<project>.vercel.app/api`

Тестові акаунти:

| Роль | Логін | Пароль |
|---|---|---|
| Адміністратор | `admin@worknest.ua` | `admin123` |
| Менеджер | `manager@worknest.ua` | `manager123` |
| Відвідувач | `visitor@worknest.ua` | `visitor123` |

## 5. Що вже налаштовано в коді

- `api/index.js` експортує Express-застосунок як Vercel Function;
- `vercel.json` включає шаблони Nunjucks і статичні файли у function bundle;
- `config/database.js` підтримує `DATABASE_URL` з SSL;
- сесії зберігаються в PostgreSQL через `connect-pg-simple`, тому вхід
  працює між різними serverless-інстансами;
- `app.js` не викликає `app.listen()` на Vercel (це робить платформа).

## 6. Якщо використовуєте не Neon

Підійде будь-який PostgreSQL із публічним доступом (Vercel Postgres,
Supabase, Railway). Головне — рядок `DATABASE_URL` і виконаний `sql.sql`.
Для Supabase зазвичай потрібен `DB_SSL=true`; для локальної бази —
`DB_SSL=false`.

## 7. Після деплою

Скопіюйте production-URL і вставте його у файл
`Пояснююча_Марцінко_КН2427Б.docx` у рядок «Покликання на робочий
вебзастосунок». Якщо хочете, надішліть URL — я оновлю документ.

## Поточне демо-посилання

Поки Vercel-деплой не виконано, у пояснювальній записці використовується
тимчасове посилання ngrok:

`https://viscous-gosling-dumpster.ngrok-free.dev`

Воно працює, поки на цьому комп'ютері запущені застосунок (порт 3050)
і сам ngrok. Після отримання постійного Vercel-URL замініть його у
`generate_documentation.py` (константа `APP_URL`) і перегенеруйте документ:

```bash
python3 generate_documentation.py
cd Звіти
soffice --headless --convert-to pdf --outdir . Пояснююча_Марцінко_КН2427Б.docx
```
