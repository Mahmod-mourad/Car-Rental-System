# Car Rental System

A car rental platform: a NestJS API over PostgreSQL/PostGIS, and a Next.js web
app in English, with Arabic in Settings. Customers browse a fleet, search by
location, book dates, and pay; staff manage vehicles, bookings and payments from
an admin dashboard.

[![CI](https://github.com/Mahmod-mourad/Car-Rental-System/actions/workflows/ci.yml/badge.svg)](https://github.com/Mahmod-mourad/Car-Rental-System/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js&logoColor=white)](https://nextjs.org)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-PostGIS-336791?logo=postgresql&logoColor=white)](https://postgis.net)
[![Docker](https://img.shields.io/badge/deploy-Docker-2496ED?logo=docker&logoColor=white)](https://docker.com)
[![JWT](https://img.shields.io/badge/auth-JWT-000000?logo=jsonwebtokens)](https://jwt.io)

- **API** — NestJS 11, TypeORM, PostgreSQL 16 with PostGIS, JWT auth, Swagger
- **Web** — Next.js 15, React 19, TypeScript, Tailwind, Radix UI, next-intl (English and RTL Arabic)

---

## Screenshots

### Home

![Home](docs/screenshots/home.png)

*The home page in English, which is what every visitor sees first.*

### Home in Arabic

![Home in Arabic](docs/screenshots/home-ar.png)

*The same page after choosing Arabic. The layout runs right to left.*

### Cars

![Cars](docs/screenshots/cars.png)

*The catalogue with filters — make, model, type, price, transmission, fuel and seats.*

### Car detail

![Car detail](docs/screenshots/car-detail.png)

*A vehicle's specs, daily rate, description and features.*

### Settings

![Settings](docs/screenshots/settings.png)

*Where you change the language. No account needed.*

### Swagger

![Swagger](docs/screenshots/swagger.png)

*The API documented in Swagger — auth, vehicles, bookings, payments, notifications and users.*

---

## Running it

You need Docker. One command:

```bash
docker compose up --build
```

That starts PostGIS, runs the migrations, seeds the database, and brings up
both apps:

| | |
|---|---|
| Web app | http://localhost:3000 |
| API | http://localhost:3001 |
| Swagger | http://localhost:3001/api |

### Demo accounts

Created by the seed. Local development only.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@carrental.local` | `Password123!` |
| Agent | `agent@carrental.local` | `Password123!` |
| Customer | `customer@carrental.local` | `Password123!` |

These are ordinary rows with real bcrypt hashes. The API has no special case
for them.

### Without Docker

```bash
make install          # dependencies for both apps
make env              # .env files from the examples
                      # start PostGIS yourself on 5432, then:
make migrate          # build the schema
make seed             # load demo data
make dev-backend      # API on :3001
make dev-frontend     # web app on :3000
```

`make help` lists everything.

The database has to be **PostGIS**, not plain PostgreSQL. The first migration
creates the extension and `vehicles.location` is a geometry column.

---

## What it does

**Browsing and search.** Filter by make, model, type, year, price, rating,
transmission, fuel, and seat count, or search across make and model. Sort by
price, rating, year or name. Radius search runs on PostGIS `ST_DWithin` against
each vehicle's stored point, so "cars within 20 km of the airport" is a real
query, not a bounding box.

**Booking.** Pick dates, a pickup and return branch, and give a licence number.
The API prices the rental from the vehicle's stored daily rate — the price is
never accepted from the browser. Overlapping dates are refused, and the check
runs inside a transaction holding a row lock on the vehicle, so two people
booking the same car at the same moment cannot both succeed.

**Payment.** A payment is opened against a booking for whatever is still owed.
It starts pending. No card processor is wired up, so an administrator confirms
receipt; only then does the booking count as paid, and the status is recomputed
from the payments that actually completed, so a refund reopens the balance.

**Notifications.** Booking events write a notification in the same transaction
as the booking itself, so a rolled-back booking cannot leave a notice behind
saying it worked.

**Admin.** Vehicles CRUD, booking status changes, and a dashboard over users,
bookings, payments and revenue. Revenue counts completed payments only.

---

## Languages

The web app opens in English, no matter what language the browser asks for.
To switch, open Settings (the gear in the header, or the menu on a phone) and
pick Arabic. The whole site changes right away, and the choice is saved in a cookie for a year.

All UI text lives in `Car-Rental-System-Frontend/messages/`, in `en.json` and
`ar.json`. Car descriptions, features and place names come from the database and
are shown as stored.

**To add a string:**

1. Add the key to `en.json` and `ar.json`.
2. Use it with `useTranslations`: `t("section.key")`.
3. Run `npm test` in the frontend folder. It fails if the two files don't match,
   an Arabic plural is missing a form, a key is unused, or Arabic text ends up
   in the code.

Put whole sentences in one key and fill the blanks with ICU placeholders, like
`{count, plural, one {# door} other {# doors}}`. Don't build sentences by
joining pieces.

**To add a language:**

1. Add its code to `locales` in `i18n/config.ts`. If it reads right to left,
   update `directionOf` too.
2. Add `messages/<code>.json` with every key from `en.json`.
3. Add a date and number tag in `hooks/use-format.ts`.
4. Add a row to `app/settings/language-setting.tsx` and its name to every
   message file.
5. If IBM Plex Sans doesn't cover the script, load a font in `app/layout.tsx`
   and point to it in `app/globals.css`.
6. Extend `tests/messages.test.mjs`, which only compares English and Arabic.

---

## Layout

```
Car-Rental-System-backend/
  src/
    auth/            registration, login, JWT strategy, guards
    vehicles/        catalogue, filters, PostGIS radius search
    bookings/        availability, pricing, overlap checks
    payments/        payment records and their state
    notifications/   per-user notifications
    reviews/         vehicle reviews (written but not registered in AppModule, so
                     the endpoints are not served; see Notes)
    users/           account administration
    database/
      entities/      TypeORM entities
      migrations/    the schema — every change lives here
      seeds/         demo data
    config/
      data-source.ts one config shared by the app and the TypeORM CLI

Car-Rental-System-Frontend/
  app/               routes (App Router)
  components/        UI
  contexts/          auth context
  i18n/              supported languages and how one is picked
  messages/          UI text, one file per language
  tests/             checks on the message files
  lib/
    api-client.ts    base URL, bearer token, error shape — one place
    cars.ts          } each maps the API's snake_case
    bookings.ts      } to the camelCase the UI uses,
    payments.ts      } and nothing else talks to fetch
    notifications.ts }
    admin.ts
```

---

## Development

```bash
make test      # both test suites
make lint      # both apps
make build     # production build of both
```

The API has 45 unit tests over pricing, availability, authorisation and the
notification transaction. CI runs those, then applies the migrations to a real
PostGIS database, reverts them, and applies them again — a migration that
cannot be rolled back is one you cannot deploy safely.

The web app has 6 tests on the message files. CI type-checks, lints, tests and
builds it. `next.config.mjs` does **not** ignore build errors.

### Migrations

The schema is owned by the migrations. `synchronize` is off everywhere,
including development, so the local schema and production's cannot drift apart.

```bash
npm run migration:run      # apply
npm run migration:revert   # roll back the last one
npm run migration:show     # what is applied
```

---

## Notes

**Reviews are not live.** The `reviews/` module (service, controller, DTOs and
the `reviews` table) exists in the source, but `ReviewsModule` is not imported by
`AppModule`, so no `/reviews` route is served and the web app does not use it.
Enabling it needs decisions first: who may reply to a review (the controller
allows the `owner` role, but vehicles are created by agents and admins), and
whether the review list is public (the controller currently scopes it to the
caller, and falls back to showing the reviewer's email when there is no profile).
It also has no tests.

**Rate limiting and security headers are not in place.** There is no throttling
on login or anywhere else, no `helmet`, and Swagger is served at `/api` in every
environment. See SECURITY.md.

Two things this project deliberately does not do:

**No card processing.** There is no Stripe or PayPal integration and no
pretence of one. Payments are recorded and confirmed by an administrator.

**No password reset.** It needs email delivery, which is not set up here.

See [SECURITY.md](SECURITY.md) for how authentication, authorisation and
pricing are handled, and [ARCHITECTURE.md](ARCHITECTURE.md) for the design
decisions behind them.

---

## License

MIT. See [LICENSE](LICENSE).
