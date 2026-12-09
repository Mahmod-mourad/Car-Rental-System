# Android client: plan

A native Android app (Kotlin, Jetpack Compose) for the car rental system. It
talks to the existing NestJS API in `Car-Rental-System-backend/`. It does not
replace the web app. It is a second client of the same API.

Status: agreed 2026-12-09. Phase 0 in progress.

---

## Where the app sits in the five layers

The system-wide rule comes from claude-stacks
(`_core/standards/architecture.md`, "Five layers"):

```
UI  →  API controller  →  business service  →  data layer  →  database
```

The whole Android app is the **UI** layer of that picture. That fixes its
biggest rule: **the app never decides a price, an availability, or a
permission.** It shows what the API says. Hiding a button the user can't use is
a UX nicety. It is never the security check.

Inside the app we keep the same discipline, with the same shape:

| App layer | Plays the role of | Its one job | Never |
|---|---|---|---|
| **Screen** (Compose) | UI | Render `UiState`, send user events up | Call a use-case or repository, hold logic, hardcode a color or size |
| **ViewModel** | Controller (edge) | Validate input, call **one** use-case, map its `Result` to `UiState` | Hold a business `if`, touch Retrofit or Room |
| **Use case** (+ domain) | Business service | One class per use-case: load through repositories, apply client-side rules, return `Result<T, AppError>` | Know about Android, HTTP, or JSON |
| **Repository** | Data layer | Call data sources, map DTO/entity to plain domain types, turn exceptions into a typed `AppError` | Make a business decision, let a DTO or `HttpException` escape upward |
| **Data source** | Database | Retrofit service, Room DAO, DataStore | Anything but I/O |

`domain/` holds pure Kotlin: `Money`, `DateRange`, `BookingStatus`. No Android
imports, no coroutine dispatchers, and no reading the clock. The caller passes
`now` in.

### Errors

Following `error-handling.md`: one closed `sealed interface AppError` for the
whole app, the same kinds as the server's table (Validation, Unauthorized,
Forbidden, NotFound, Conflict, RateLimited, ExternalFailure, Unexpected), plus
the two a client gets that a server doesn't: `Offline` and `Timeout`.

- The repository is the only place that catches `IOException` and
  `HttpException`, and it maps them by status code.
- The ViewModel maps `AppError` to UI text with an exhaustive `when`. A new
  kind with no mapping is a compile error.
- A 401 clears the session and returns the user to login. The API has no
  refresh tokens, so retrying can't help. This matches the web client.
- Fail closed: if the session can't be read, the user is logged out, not
  treated as logged in.

### Feature-first modules

Top-level modules are features. The layers are packages inside each feature.
Every class in a feature module is `internal` except its navigation entry
point. That gives us "one public entry point per feature" from the compiler,
with no lint rule needed.

```
Car-Rental-System-Android/
  app/                    # MainActivity, NavHost, Hilt setup, flavors
  build-logic/            # convention plugins (one place for SDK levels, Compose, Detekt)
  core/
    common/               # Result, AppError, Money, DateRange (pure Kotlin)
    network/              # OkHttp, Retrofit, auth interceptor, error mapping
    database/             # Room
    datastore/            # session token
    designsystem/         # theme, tokens, shared components
    testing/              # fakes, test dispatchers, MockWebServer helpers
  feature/
    auth/  cars/  booking/  payments/  reviews/  notifications/  profile/
      └─ ui/  presentation/  usecase/  domain/  data/
```

### Enforced, not suggested

A layer rule that only lives in this file is a suggestion.

- **Konsist** architecture tests play the role `.dependency-cruiser.cjs` plays
  in `backend-node`: `ui` never imports `data`, `domain` imports nothing from
  Android, and so on. They run in the Stop hook and in CI.
- **Detekt** enforces the size limits from ADR 004 (250 lines per file, 40 per
  function, complexity 10) as errors, not warnings.
- **ktlint** for formatting, run on every edited file by the PostToolUse hook.

---

## Stack

Kotlin, Jetpack Compose with Material 3, Hilt, Retrofit + OkHttp +
kotlinx.serialization, Coroutines and Flow, Room, DataStore, Paging 3, Coil,
and Navigation Compose with type-safe routes. Tests use JUnit, MockK, Turbine,
MockWebServer, Compose UI tests, and Roborazzi for screenshots.

Versions get pinned in `gradle/libs.versions.toml` in Phase 1, checked against
the current docs (Context7) at that point, not from memory.

`minSdk 26`, English by default. Every user-facing string goes in
`strings.xml` from day one, so adding Arabic later is a translation job, not a
refactor.

---

## Wiring to the API

| API fact | What the app does |
|---|---|
| JSON is `snake_case` | `@SerialName` on DTOs. DTOs never leave the repository |
| `decimal` columns arrive as strings | Parsed to `BigDecimal`/`Money` in the mapper, once |
| JWT, one day, no refresh | Token in DataStore, attached by an interceptor; any 401 logs out |
| Five roles (`admin`, `owner`, `customer`, `agent`, `user`) | Role comes from the login response; screens show or hide by role as UX only |
| Overlapping booking is rejected under a row lock | 409 → `AppError.Conflict` → "Those dates were just taken" with a retry, not a generic error |
| List endpoints take `page` and `limit` | Paging 3 `PagingSource` |
| No image upload, no push | Vehicle images are URLs. Notifications are polled when the screen opens |
| Render free plan cold-starts in ~50 s | Longer timeouts on the first call, a "waking the server" state with retry |

Build flavors: `dev` points at `http://10.0.2.2:3001` (the emulator's view of
localhost), and `prod` points at the Render URL. Cleartext HTTP is allowed in
the `dev` network security config only.

### Backend changes this needs

Small, and each one ships as its own PR in the backend:

1. **`GET /bookings/quote?vehicleId&startDate&endDate`** returns the price
   the server would charge. Without it, the app has to multiply daily rate by
   days to show a price before booking, which is a second copy of the pricing
   rule. The web app would use it too.
2. **`GET /app-config`** returns `minSupportedVersion`. This is the
   force-update switch. On mobile a bad release stays on phones until people
   update, so the switch has to exist before the first release, not after we
   need it (lesson from the `rn-release` skill).

---

## Claude Code setup

### claude-stacks

`team-claude-setup/claude-stacks` is the copy in use. `~/.claude` agents,
skills, and standards are linked to it (`install-core.sh --link`), which also
brought in `layered-feature`, `rbac`, `supply-chain-auditor`,
`error-handling.md`, and `access-control.md`.

### The `mobile-android` pack

There was no Android pack, only `mobile-react-native`. Following the library's
maintenance rule, it was built in the library (branch
`feat/mobile-android-pack`, ADR 007) and installed here with
`new-project.sh --stack android`, so the next Android project starts from it
too. The shared hooks also learned Kotlin: before this, a `.kt` change never
ran the quality gate.

In this monorepo, `.claude/` sits at the repo root and the Stop hook runs
`gradle-gate.sh` with `ANDROID_ROOT=Car-Rental-System-Android`. The pack's CI
jobs and Dependabot config join the root `.github/` in Phase 1, once there is a
Gradle project for them to build.

- `CLAUDE.md` template: layers, module map, commands, the NEVER list.
- `settings.json`: an allow-list for `./gradlew` tasks, `adb`, and `emulator`.
- Hooks: `quality-gate.sh` runs Detekt, ktlint, Konsist, and the unit tests of
  changed modules. `format-file.sh` runs ktlint on the edited `.kt` file.
- `configs/`: `detekt.yml` with the ADR 004 limits, Konsist test template,
  `.editorconfig`.
- `ci/github-actions.yml`: build, lint, unit tests, screenshot tests.
- Skills. Kept small on purpose, since every skill description is read every
  session:
  - `android-feature`: how `layered-feature` maps onto the app's layers, with the done-check at each one.
  - `android-errors`: `Result`, `AppError`, and the mappers.
  - `android-offline-data`: Room as the cache, what each screen shows offline. A port of `rn-offline-data`.
  - `android-release`: signing, R8, versioning, force update, Play tracks. A port of `rn-release`.
  - `compose-screen`: four states (loading, empty, error, success), design tokens, accessibility.

Already available and used as-is: `tdd`, `codebase-design`, `domain-modeling`,
`diagnosing-bugs`, `code-review`, `grilling`, `impeccable` (it has a native
Android reference), and the `_core` agents once the links are fixed. Use
`release-gate` before every phase is called done.

### MCP

| Server | Used for |
|---|---|
| REA (already connected) | Its adb tools install the APK, launch the app, take screenshots, and read logcat. Claude checks each screen on the emulator itself |
| Context7 (`.mcp.json`) | Current Compose, AGP, and Hilt docs. Android APIs change fast, so memory is not good enough |
| GitHub | Not added: needs a token, and `gh` already covers PRs and CI |
| Semgrep | Runs in CI. Locally it needs the `semgrep` CLI first |

---

## Phases

Each phase is one branch and one PR, reviewed with `code-review` and checked
with `release-gate` before merging.

0. **Setup.** Install Android Studio and an emulator. Fix the claude-stacks
   links (done). Build the `mobile-android` pack and install it into this repo
   (done). Add `.mcp.json` (done).
1. **Foundation.** Gradle project, convention plugins, version catalog,
   `core/*` modules, design system, the error model, Konsist and Detekt in the
   gate, and an Android job in `.github/workflows/ci.yml`. Ends with an app that
   opens, calls `/health`, and shows the result.
2. **Auth.** Register, login, profile view and edit, session, and logout on
   401.
3. **Cars.** Home (featured, latest, popular brands), list with paging and
   filters (type, transmission, fuel, brand, price range), details with an
   image carousel, similar cars, and reviews. Room cache, so a cold open with no
   network still shows the last list.
4. **Booking.** Date range picker that greys out booked days, the server quote
   (backend change 1), create booking, my bookings, cancel, and handling the
   409.
5. **Payments, reviews, notifications.** Record a payment (no card gateway, an
   admin confirms it), total paid per booking, write a review, notifications
   with read and read-all.
6. **Release.** Force update (backend change 2), R8, signing, dark mode,
   accessibility pass, Play internal testing track. The prod API URL is not in
   the repo: a release build takes it as `-Pcarrental.apiBaseUrl=https://.../`
   and falls back to `https://api.invalid/`, so a build without it can never
   reach a wrong server. Before the first real release, either commit the
   Render URL (it is not a secret) or make a missing value fail the release
   task. Also run one minified build end to end against an https server: the
   debug run can't exercise R8 on the JSON decode.

---

## Decisions

- **Scope:** customer only. Owner and admin stay on the web.
- **Design:** start from the web app's look (its Tailwind theme and
  `components/ui`), carried over as tokens in `core/designsystem`.
- **Language:** English by default, strings in resources from day one.
- **Library:** `team-claude-setup/claude-stacks` is the one in use.
