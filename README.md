# Komora

**Komora** — система для ведення спільних списків покупок у реальному часі та обліку домашніх продуктових запасів із контролем строків придатності.

- **Веб-версія (`apps/web`)** — планування списків, керування коморою, учасниками та запрошеннями.
- **Мобільний застосунок (`apps/mobile`)** — режим «у магазині» з великими елементами відмітки, сканер штрихкодів (Open Food Facts), темна тема та налаштування push-сповіщень.
- **Спільний пакет (`packages/shared`)** — Zod-схеми валідації, правила одиниць виміру, перевірка строків придатності, офлайн-черга, клієнт Open Food Facts з rate limiting.
- **Бекенд (`supabase/`)** — PostgreSQL-міграції, Row Level Security (RLS), Realtime, транзакційні RPC (`move_to_pantry`, `accept_invite`, `create_household`), тригер автопоповнення та Edge Function щоденної перевірки строків.

---

## Технологічний стек

- **Мова:** TypeScript
- **Web:** Next.js 14 (App Router), React 18, Tailwind CSS
- **Mobile:** React Native, Expo (Expo Router, `expo-camera`, `expo-notifications`)
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Edge Functions)
- **Валідація та тести:** Zod, Vitest
- **Монорепозиторій:** npm workspaces (`package-lock.json`)

---

## Структура репозиторію

```text
Komora/
├── apps/
│   ├── web/
│   │   └── src/
│   │       ├── app/          # Маршрути: /login, /register, /reset-password, /invite/[token], /households/**
│   │       ├── components/   # HouseholdShell, MoveToPantryModal, ConfigWarning
│   │       └── lib/          # Supabase-клієнт та кастомні хуки (useListItems, usePantry, useMembers...)
│   └── mobile/
│       ├── app/              # Expo Router: (tabs) [Списки, Комора, Дім], login, list/[listId], scanner, notifications
│       ├── components/       # InStoreItemRow (режим «у магазині»)
│       └── lib/              # Supabase-клієнт, темна тема, контекст домогосподарства, Realtime-хуки
├── packages/
│   └── shared/
│       └── src/
│           ├── schemas/      # Zod-схеми форм і типи сутностей
│           ├── units/        # Правила одиниць виміру та конвертації + модульні тести
│           ├── expiry/       # Визначення статусу та пошук прострочених/близьких до строку + тести
│           ├── barcode.ts    # Open Food Facts API з клієнтським rate limiting
│           ├── offlineQueue.ts # Черга офлайн-змін
│           └── errors.ts     # Локалізація помилок Supabase українською
├── supabase/
│   ├── migrations/           # SQL-міграції, обмеження CHECK, тригери, RPC, RLS та Realtime
│   └── functions/
│       └── check-expiring-items/ # Edge Function для щоденних push-сповіщень
├── docs/screenshots/         # Превʼю інтерфейсу (режим «у магазині» та комора)
├── .env.example
└── package.json
```

---

## Локальний запуск (AC-14)

1. Встановіть залежності та створіть `.env`:

   ```bash
   npm run setup
   ```

2. Заповніть `.env` даними вашого проєкту Supabase (а також скопіюйте відповідні змінні у `apps/web/.env.local` та `apps/mobile/.env`).

3. Застосуйте міграції бази даних через Supabase CLI:

   ```bash
   supabase db push
   ```

4. Запустіть веб-клієнт або мобільний застосунок:

   ```bash
   npm run web
   npm run mobile
   ```

5. Запуск модульних тестів та перевірки типів:

   ```bash
   npm test
   npm run typecheck
   npm run build
   ```

---

## Змінні середовища (AC-10)

| Змінна | Де використовується | Опис |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `apps/web` | URL проєкту Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/web` | Публічний ключ Supabase |
| `NEXT_PUBLIC_APP_URL` | `apps/web` | Базовий URL веб-застосунку для посилань-запрошень |
| `EXPO_PUBLIC_SUPABASE_URL` | `apps/mobile` | URL проєкту Supabase |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/mobile` | Публічний ключ Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Function **лише** | Сервісний ключ (налаштовується через `supabase secrets set`, не потрапляє в клієнт) |

---

## Схема даних (AC-04)

```mermaid
erDiagram
  households ||--o{ household_members : "має"
  households ||--o{ invites : "має"
  households ||--o{ lists : "містить"
  households ||--o{ pantry_items : "зберігає"
  lists ||--o{ list_items : "містить (CASCADE)"

  households {
    uuid id PK
    text name
    uuid created_by
  }
  household_members {
    uuid household_id PK,FK
    uuid user_id PK,FK
    text role "owner | member"
  }
  invites {
    uuid id PK
    text token UK
    uuid household_id FK
    timestamptz expires_at
  }
  lists {
    uuid id PK
    uuid household_id FK
    text name
  }
  list_items {
    uuid id PK
    uuid list_id FK
    text name
    numeric quantity "> 0"
    text unit "шт|кг|г|л|мл|пачка"
    text category
    boolean checked
    uuid checked_by
  }
  pantry_items {
    uuid id PK
    uuid household_id FK
    text name
    numeric quantity ">= 0"
    text unit "шт|кг|г|л|мл|пачка"
    date expires_on ">= 2000-01-01"
    numeric min_quantity ">= 0"
    text barcode "8 або 13 цифр"
  }
```

### Ключові RPC та тригери

- `create_household(p_name)` — створює домогосподарство, призначає автора `owner` і додає стартовий список.
- `move_to_pantry(item_id, expires_on)` — однією транзакцією переносить куплений товар зі списку в комору.
- `accept_invite(token)` — перевіряє токен і строк дії запрошення, додає користувача як `member`.
- `trg_pantry_auto_replenish` — автоматично додає товар у список покупок, коли `quantity <= min_quantity`.

---

## Скриншоти інтерфейсу (AC-09)

### Режим «у магазині» (Mobile)

![Режим «у магазині»](docs/screenshots/in-store-mode.svg)

### Комора: запаси та строки придатності (Web)

![Комора](docs/screenshots/pantry.svg)

---

## Розгортання (Hobby / Free)

Усі компоненти проєкту розраховані на безкоштовні тарифні плани:

- **Web (Vercel Hobby — Free):** підключіть репозиторій у Vercel (конфігурація вже в `vercel.json`), додайте змінні `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL`.
- **Backend (Supabase Free):** застосуйте міграції (`supabase db push`), задеплойте Edge Function (`supabase functions deploy check-expiring-items`) та задайте секрет `SUPABASE_SERVICE_ROLE_KEY` через `supabase secrets set`. Таблиці `list_items` і `pantry_items` автоматично додаються до публікації Realtime у міграції.
- **Mobile (Expo EAS — Free):** збірка виконується на безкоштовному плані (`eas build --platform all` у `apps/mobile`), push-сповіщення працюють через безкоштовний Expo Push API.
- **Штрихкоди (Open Food Facts — Free):** відкритий API без ключів і платної підписки, з обмеженням частоти запитів на клієнті.
