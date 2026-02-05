# Деплой Flawlessme на Vercel

## 1. База данных (Neon)

1. Зайдите на [neon.tech](https://neon.tech) и войдите (или зарегистрируйтесь через GitHub).
2. Создайте новый проект (например, `flawlessme`).
3. На странице проекта скопируйте **Connection string** (например, `postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`).

## 2. Локальный запуск (перед деплоем)

```bash
# Уже выполнено: npm install

# Создайте .env в корне проекта:
cp .env.example .env
```

Откройте `.env` и заполните:

- **DATABASE_URL** — вставьте Connection string из Neon.
- **JWT_SECRET** — любая длинная случайная строка (например, сгенерируйте: `openssl rand -base64 32`).

Затем примените схему БД, создайте роли и запустите приложение:

```bash
npx prisma db push
npm run db:seed   # создаёт роли: Owner, Admin, Moderator, Member, Guest
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000), зарегистрируйтесь и проверьте работу.

## 3. Репозиторий на GitHub

Если ещё не создан репозиторий:

```bash
git init
git add .
git commit -m "Flawlessme: платформа задач и отчётности"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/flawlessme-tasks.git
git push -u origin main
```

(Замените `ВАШ_ЛОГИН/flawlessme-tasks` на свой репозиторий.)

## 4. Подключение к Vercel

1. Зайдите на [vercel.com](https://vercel.com) и войдите через GitHub.
2. Нажмите **Add New** → **Project**.
3. Импортируйте репозиторий `flawlessme-tasks` (или как вы его назвали).
4. **Environment Variables** — добавьте:
   - **DATABASE_URL** — тот же Connection string из Neon (Production, Preview, Development).
   - **JWT_SECRET** — та же строка, что и локально (или новая для продакшена).
5. Нажмите **Deploy**.

Сборка выполнит `prisma generate`, `prisma db push` и `next build`. После первого деплоя **обязательно** выполните один раз `npm run db:seed` (локально с DATABASE_URL) или через Prisma Studio — чтобы создать роли (Owner, Admin, Member и др.). Иначе регистрация не заработает. Первый зарегистрированный пользователь получит роль Owner автоматически.

## 5. (Опционально) Интеграция Neon в Vercel

Вместо ручного копирования DATABASE_URL можно:

1. В Vercel: **Storage** → **Create Database** → выбрать **Neon** (или **Marketplace** → Neon).
2. Подключить базу к проекту — переменная **DATABASE_URL** подставится автоматически.
3. Остаётся добавить только **JWT_SECRET** и задеплоить.

## 6. Деплой через Vercel CLI (альтернатива)

```bash
npm i -g vercel
vercel login
vercel
```

При первом запуске `vercel` выберите проект (или создайте новый), затем в Dashboard Vercel добавьте переменные **DATABASE_URL** и **JWT_SECRET**. После этого выполните `vercel --prod` для продакшен-деплоя.

## 7. Дальнейшие деплои

При каждом `git push` в ветку `main` Vercel будет автоматически пересобирать и деплоить проект.
