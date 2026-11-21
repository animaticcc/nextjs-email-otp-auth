# Next.js Email OTP Auth

Открытый стартер/шаблон для **Passwordless Email OTP авторизации** на **Next.js 16** (App Router): вход и автоматическая регистрация пользователей по одноразовому 6-значному коду на электронную почту без паролей.

## Возможности

- **Passwordless вход и авто-регистрация** — новый пользователь создаётся автоматически при первом успешном подтверждении кода (`prisma.user.upsert`).
- **Безопасное хранение OTP** — 6-значный код хешируется через `bcrypt` перед записью в PostgreSQL.
- **Защита от перебора и спама**:
  - время жизни кода (TTL): **10 минут**;
  - максимум **5 попыток** ввода неверного кода;
  - интервал повторной отправки (cooldown): **60 секунд** (HTTP `429`).
- **Проверка домена почты** — перед генерацией кода выполняется проверка DNS MX-записей домена получателя (`hasMxRecord` с таймаутом 5 сек).
- **Dev-режим «из коробки» через Ethereal Email** — если `SMTP_HOST` не задан, автоматически создаётся тестовый аккаунт через `nodemailer.createTestAccount()`, а OTP-код и ссылка предпросмотра письма выводятся в консоль сервера.
- **Современный UI без Radix** — компоненты `shadcn/ui` в стиле `base-nova` на `@base-ui/react`, валидация форм через `react-hook-form` (`Controller`) + `zod` v4 + `Field`.

## Стек технологий

- **Framework:** Next.js 16 (App Router, `src/` directory, Turbopack), React 19, TypeScript
- **Styling & UI:** Tailwind CSS v4, `shadcn/ui` (`base-nova`) на `@base-ui/react`, `input-otp`, `sonner`, `lucide-react`
- **Forms & Validation:** `react-hook-form` (`Controller`), `zod` v4, `@hookform/resolvers`
- **Database:** PostgreSQL + Prisma ORM v7 (`prisma-client-js`, `@prisma/adapter-pg`, `pg`, `prisma.config.ts`)
- **Authentication:** `next-auth` v4 (`CredentialsProvider`, JWT-сессии с полями `id`, `email`, `role`)
- **Email & Security:** `nodemailer`, `bcrypt`, `dns.resolveMx`

## Структура проекта

```text
├── prisma/
│   └── schema.prisma                  # Модели User (с enum Role) и EmailCode
├── prisma.config.ts                   # Конфигурация Prisma v7 (dotenv + DATABASE_URL)
├── .env.example                       # Шаблон переменных окружения
└── src/
    ├── app/
    │   ├── api/auth/
    │   │   ├── [...nextauth]/route.ts # Обработчик NextAuth GET/POST
    │   │   └── send-code/route.ts     # Генерация, хеширование и отправка OTP
    │   ├── layout.tsx                 # Корневой layout с SessionProvider и Toaster
    │   └── page.tsx                   # Демо-страница входа / профиля / выхода
    ├── components/
    │   ├── login-dialog.tsx           # Двухшаговая модалка (Email → 6-значный OTP)
    │   ├── session-provider.tsx       # Клиентская обёртка SessionProvider
    │   └── ui/                        # Компоненты shadcn/ui (base-nova / @base-ui/react)
    ├── lib/
    │   ├── auth/
    │   │   ├── auth.ts                # Конфиг NextAuth (authorize + session callback)
    │   │   ├── email.ts               # MX-проверка и отправка письма (SMTP / Ethereal)
    │   │   └── schemas.ts             # Zod v4 схемы (emailSchema, codeSchema, authSchema)
    │   ├── prisma.ts                  # Singleton PrismaClient с @prisma/adapter-pg
    │   └── utils.ts                   # Утилита cn()
    └── types/
        └── next-auth.d.ts             # Расширение типов User, Session и JWT
```

## Как работает авторизация

1. **Запрос кода (`POST /api/auth/send-code`)**:
   - Валидирует email через `emailSchema` (`zod` v4, приведение к нижнему регистру).
   - Проверяет существование MX-записей домена через `hasMxRecord`.
   - Проверяет кулдаун (не чаще 1 раза в 60 секунд для одного email).
   - Генерирует случайный 6-значный код, хеширует его (`bcrypt`) и сохраняет/обновляет запись в таблице `EmailCode` с `attempts = 0` и `expiresAt = +10 мин`.
   - Отправляет HTML-письмо через настроенный SMTP или через Ethereal Email в режиме разработки.
2. **Подтверждение и вход (`signIn("credentials")` → `src/lib/auth/auth.ts`)**:
   - Проверяет email и 6-значный код через `authSchema`.
   - Находит запись `EmailCode` и проверяет, что код не истёк и число попыток `< 5`.
   - Сравнивает код через `bcrypt.compare`. При ошибке увеличивает счётчик `attempts`.
   - При успехе создаёт или возвращает пользователя (`prisma.user.upsert`), удаляет использованный `EmailCode` и выпускает JWT-сессию с `id`, `email` и `role`.

## Быстрый старт

### 1. Клонирование и установка зависимостей

```bash
git clone https://github.com/<your-username>/nextjs-email-otp-auth.git
cd nextjs-email-otp-auth
npm install
```

### 2. Настройка переменных окружения

Скопируйте `.env.example` в `.env`:

```bash
cp .env.example .env
```

Заполните переменные в `.env`:

| Переменная | Обязательна | Описание |
| --- | --- | --- |
| `DATABASE_URL` | Да | Строка подключения PostgreSQL (например, `postgresql://user:password@localhost:5432/auth_db?schema=public`) |
| `NEXTAUTH_URL` | Да | URL приложения (для локальной разработки `http://localhost:3000`) |
| `NEXTAUTH_SECRET` | Да | Секретный ключ для подписи JWT-сессий NextAuth |
| `APP_NAME` | Нет | Имя отправителя в заголовке `From` письма (по умолчанию `Auth App`) |
| `SMTP_HOST` | Нет (dev) | Хост SMTP-сервера. Если не задан — включается тестовый режим **Ethereal Email** |
| `SMTP_PORT` | При SMTP | Порт SMTP (`465` для SSL, `587` для STARTTLS) |
| `SMTP_USER` | При SMTP | Логин / адрес отправителя SMTP |
| `SMTP_PASS` | При SMTP | Пароль SMTP |

### 3. База данных и миграция Prisma

Убедитесь, что у вас запущен PostgreSQL (локальный сервер, Docker или локальная БД Prisma Postgres через `npx prisma dev`).

Примените первую миграцию и сгенерируйте Prisma Client:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 4. Запуск в режиме разработки

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Локальное тестирование полного флоу

1. На главной странице нажмите **«Войти по Email»**.
2. Введите существующий домен почты (например, адрес на `@gmail.com` или другой реальный домен с MX-записью) и нажмите **«Получить код»**.
3. Если `SMTP_HOST` не задан, посмотрите в консоль сервера `npm run dev` — там появятся:
   ```text
   [Auth] OTP код для user@gmail.com: 123456
   [Auth] Ethereal Preview URL: https://ethereal.email/message/...
   ```
4. Введите 6-значный код в модальном окне и нажмите **«Проверить код»**.
5. После успешной проверки модальное окно закроется, а на главной странице отобразятся ваш email, `ID`, `Роль` и кнопка **«Выйти»**.
6. Проверьте также граничные случаи:
   - Повторный запрос кода раньше чем через 60 секунд возвращает статус `429`.
   - 5 неверных попыток ввода блокируют текущий код до запроса нового.
   - Несуществующий домен почты отклоняется на этапе проверки MX-записи.

## Скрипты

```bash
npm run dev       # Запуск dev-сервера
npm run build     # Production-сборка
npm run start     # Запуск production-сервера
npm run lint      # Проверка ESLint
npx tsc --noEmit  # Проверка типов TypeScript
```

## Лицензия

MIT
