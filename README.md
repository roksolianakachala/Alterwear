# Alterwear

Вебсервіс прокату костюмів. Костюм тут є комплектом із окремих речей, і кожна річ має свій розмір, стан і календар зайнятості.

## Технології

- **Сайт:** React, Vite, Tailwind CSS, TanStack Query, React Hook Form
- **Сервер:** NestJS, Drizzle ORM, Swagger
- **База та вхід:** PostgreSQL і Supabase Auth
- **Оформлення:** кнопки, панелі, стрічка й перемикач теми зроблені за мотивами [Magic UI](https://magicui.design) (ліцензія MIT)
- **Спільне:** TypeScript, схеми Zod, pnpm workspaces

## Перший запуск

Потрібні Node.js 24 або новіший і pnpm (`npm install -g pnpm`).

Якщо PowerShell відповідає, що виконання скриптів вимкнено, пишіть `pnpm.cmd` замість `pnpm`, а `npm.cmd` замість `npm`.

```powershell
pnpm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

База працює в окремому терміналі. Docker не потрібен.

```powershell
pnpm db:start
```

У другому терміналі створіть таблиці, додайте тестові дані й запустіть сайт із сервером:

```powershell
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Сайт: http://localhost:5173
- Документація API: http://localhost:3000/api/docs

Надалі вистачає `pnpm db:start` і `pnpm dev`.

## Вхід через Supabase

Без цих налаштувань працює все, крім входу.

1. Створіть проєкт на https://supabase.com.
2. Впишіть Project URL у `SUPABASE_URL` (`apps/api/.env`) та `VITE_SUPABASE_URL` (`apps/web/.env`).
3. Впишіть ключ Publishable у `VITE_SUPABASE_PUBLISHABLE_KEY` (`apps/web/.env`).
4. У Supabase відкрийте Authentication, URL Configuration і вкажіть Site URL `http://localhost:5173`.
5. Перезапустіть `pnpm dev`.

### Вхід через Google

Кнопка «Продовжити з Google» з'являється на сайті сама, щойно провайдера ввімкнено в Supabase. Змінних на Render і Vercel додавати не треба.

1. У Google Cloud, Google Auth Platform, заповніть Branding, в Audience виберіть External і опублікуйте застосунок.
2. У Clients створіть клієнт типу Web application. Authorized JavaScript origins: адреса сайту. Authorized redirect URIs: `<Project URL>/auth/v1/callback`.
3. У Supabase, Authentication, Providers, Google, увімкніть провайдера та впишіть Client ID і Client Secret.
4. У Supabase, Authentication, URL Configuration, додайте в Redirect URLs адресу `<сайт>/login`, для розробки ще `http://localhost:5173/login`.

Акаунти з однаковою поштою Supabase об'єднує в один, тому роль і броні зберігаються. Не вимикайте підтвердження пошти (Confirm email): без нього хтось міг би зайняти чужу адресу раніше за власника.

Щоб користувач став адміністратором, він має зареєструватися й увійти на сайті, а потім:

```powershell
pnpm db:admin name@example.com
```

Менеджерів адміністратор призначає вже на сайті.

## Розгортання

Обидва сервіси беруть код із гілки `development` і оновлюються після кожного push.

- **Сервер:** Render, налаштування в `render.yaml`. Перед запуском сервер сам оновлює таблиці, а порожню базу наповнює каталогом.
- **Сайт:** Vercel, налаштування в `vercel.json`.
- **База та вхід:** Supabase, підключення через Session pooler.
- **Щоб сервер не засинав:** база кожні 10 хвилин звертається до `/health/ready` за розкладом `alterwear-keep-awake` (pg_cron і pg_net). Його вмикає сам сервер під час запуску на Render. Вимкнути можна в SQL Editor: `select cron.unschedule('alterwear-keep-awake');`, а щоб він не повернувся, приберіть виклик `keepServerAwake` з `prepare-cloud.ts`.

| Де | Змінна | Значення |
| --- | --- | --- |
| Render | `DATABASE_URL` | рядок Session pooler із Supabase |
| Render | `DATABASE_PASSWORD` | пароль бази |
| Render | `SUPABASE_URL` | Project URL |
| Render | `WEB_ORIGIN` | адреса сайту на Vercel |
| Render | `ADMIN_EMAIL` | пошта, з якою зареєструється перший адміністратор |
| Render | `BREVO_API_KEY`, `MAIL_FROM` | ключ API Brevo й підтверджена там адреса відправника, щоб надсилати листи |
| Render | `VISION_API_KEY` | ключ API Groq, щоб одягати манекен за фото |
| Vercel | `VITE_API_URL` | адреса сервера на Render |
| Vercel | `VITE_SUPABASE_URL` | Project URL |
| Vercel | `VITE_SUPABASE_PUBLISHABLE_KEY` | ключ Publishable |

## Команди

| Команда | Що робить |
| --- | --- |
| `pnpm dev` | Запускає сайт і сервер для розробки |
| `pnpm build` | Збирає проєкт |
| `pnpm start` | Запускає зібраний сервер |
| `pnpm test` | Запускає тести на окремій тимчасовій базі |
| `pnpm lint`, `pnpm typecheck` | Перевіряють код |
| `pnpm db:manager <пошта>` | Робить користувача менеджером |
| `pnpm db:admin <пошта>` | Робить користувача адміністратором |
| `pnpm db:demo` | Додає вигадані оренди для графіків, `pnpm db:demo --remove` прибирає їх |
| `pnpm db:generate` | Створює міграцію після зміни `schema.ts` |

## Структура

```
apps/web/src      app, pages, widgets, features, entities, shared (Feature-Sliced Design)
apps/api/src      auth, db, health, modules (модульний моноліт)
apps/api/drizzle  SQL-міграції
packages/shared   схеми Zod, спільні для сайту й сервера
```
