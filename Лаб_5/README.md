# Лабораторна робота 5. Захищена область керування

Панель керування, повний CRUD адміністратора, обмеження менеджера своєю локацією, перевірки цілісності.

## Запуск

```bash
createdb worknest
psql -d worknest -f sql.sql
cd src
npm install
npm start
```

Застосунок: `http://localhost:3000`.

## Тестові акаунти

| Роль | Логін | Пароль |
|---|---|---|
| Адміністратор | `admin@worknest.ua` | `admin123` |
| Менеджер | `manager@worknest.ua` | `manager123` |
| Відвідувач | `visitor@worknest.ua` | `visitor123` |

Детальніше — у кореневому `README.md`.
