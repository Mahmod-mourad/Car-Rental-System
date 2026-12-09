# Project: Car Rental Android (native Android app, Kotlin + Jetpack Compose)

The customer app for the car rental system: browse and search cars, book them,
record payments, leave reviews, read notifications. It is a second client of the
NestJS API in `../Car-Rental-System-backend/`, next to the Next.js web app in
`../Car-Rental-System-Frontend/`. Customers only; owner and admin screens stay
on the web. minSdk 26, English by default, every string in `strings.xml`.

The plan, phases, and open decisions are in `../docs/android-plan.md`. Read it
before starting a phase.

## This API, specifically

- Read the request and response shapes from the Nest controller and DTO in
  `../Car-Rental-System-backend/src/<feature>/`, or Swagger at
  `http://localhost:3001/api`. The web client's `lib/*.ts` mappers show the
  same mapping, but the backend is the source of truth.
- JSON is snake_case. `decimal` columns (prices, ratings) arrive as strings.
- The login response carries `access_token` (a JWT, valid one day) and the
  user's `role`. No refresh token: a 401 logs the user out.
- A booking on overlapping dates comes back 409. It's `AppError.Conflict`
  with its own message ("those dates were just taken"), not a generic error.
- List endpoints take `page` and `limit`.
- Vehicle images are URLs. There is no upload and no push; notifications are
  fetched when their screen opens.
- `dev` flavor: `http://10.0.2.2:3001` (the emulator's localhost). `prod`:
  the Render URL, which can take ~50 s to wake on the first call.
- Design follows the web app's look (`../Car-Rental-System-Frontend/`,
  Tailwind theme and `components/ui`), carried over as tokens in
  `core/designsystem`, not copied pixel for pixel.

## Claude setup in this monorepo

`.claude/` sits at the repo root, so the hooks run whichever app you edit. The
Stop hook calls `gradle-gate.sh` with `ANDROID_ROOT=Car-Rental-System-Android`;
a turn with no Kotlin change skips Gradle entirely. The REA MCP server's adb
tools can install the APK, launch it, and take a screenshot: use them to look
at a screen before calling it done.

## Structure

Feature-first: one Gradle module per feature, the layers as packages inside it.

```
app/                      MainActivity, NavHost, Hilt entry, build types and flavors
build-logic/              convention plugins: SDK levels, Compose, Detekt, ktlint, Kover
core/
  common/                 Result, AppError, Money, DateRange. Pure Kotlin, no Android
  network/                OkHttp, Retrofit, auth interceptor, HTTP → AppError
  database/               Room database, DAOs shared across features
  datastore/              session and settings
  designsystem/           theme, tokens, shared components
  testing/                fakes, MainDispatcherRule, MockWebServer helpers
feature/<feature>/        ui/  presentation/  usecase/  domain/  data/
konsist-test/             the layer rules, run as unit tests
gradle/libs.versions.toml every dependency version, nowhere else
```

## Commands
```bash
./gradlew assembleDebug
./gradlew :feature:<feature>:testDebugUnitTest
./gradlew detekt ktlintCheck :konsist-test:test   # what the Stop hook runs
./gradlew ktlintFormat
./gradlew recordRoborazziDebug                    # re-record screenshots, on purpose only
./gradlew verifyRoborazziDebug
./gradlew :app:assembleRelease                    # R8 on; run before every release
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Every version is locked (STRICT) and every artifact's sha256 is pinned in
`gradle/verification-metadata.xml`, so a changed version fails the build
until both are rewritten. The update commands, in order, are at the top of
the root `build.gradle.kts`.

## Layers: the app is the UI of the five

The whole app is the **UI** layer of the system in
`~/.claude/standards/architecture.md`. It never decides a price, an
availability, or a permission. It shows what the API returned.

Inside the app the same shape repeats, and `konsist-test/` enforces it:

```text
ui/            Composables. Render state, send events          → presentation, domain
presentation/  ViewModel: validate, call ONE use case, map     → usecase, domain
usecase/       operator fun invoke(): Result<T, AppError>      → domain
domain/        models, value objects, repository interfaces    → nothing
data/          DTOs, mappers, Retrofit, DAOs, repository impls → domain
```

- Every class in a feature module is `internal` except `XNavigation.kt`
  (the `@Serializable XRoute` and its `NavGraphBuilder` extension). Features
  use each other only through navigation.
- `core/*` never imports a feature.
- How to build a feature through these: `android-feature`. Errors:
  `android-errors`. Caching: `android-offline-data`. Screens:
  `compose-screen`. Shipping: `android-release`.

## Workflow: one feature, start to commit

Every step names the skill, agent, or tool that does it. Skipping one is how
the gaps it covers ship.

1. **Understand.** Read the endpoint's Nest controller and DTO. For anything
   touching more than a few files, the `architect` agent plans it first; for
   a decision that's hard to reverse, `tech-spec` writes it down. Check
   current library APIs with Context7, not memory.
2. **Branch.** `feat/android-<feature>` off main. Never work on main.
3. **Build it test-first.** `android-feature` for the order (data → domain →
   use case → ViewModel → screen), `tdd` for the loop, `android-errors`,
   `android-offline-data`, and `compose-screen` at their layers. Run
   `./gradlew :feature:<feature>:testDebugUnitTest` as you go.
4. **Gate.** The Stop hook runs Detekt, ktlint, Konsist, file size, and the
   changed modules' tests. A failure means fix the code, never the check.
5. **Look at it.** `android-verify`: emulator, four conditions, logcat. No
   screenshot, not done.
6. **Review.** `code-reviewer` and `android-reviewer` on the diff, in
   parallel. Add `security-auditor` for auth, payments, or personal data, and
   `supply-chain-auditor` for any new dependency. Fix every HIGH; answer
   every QUESTION.
7. **Ship check.** Before calling a phase done: the full CI set locally
   (`./gradlew detekt ktlintCheck lint :konsist-test:test test
   :app:assembleRelease`), plus the `release-gate` agent if it is installed.
8. **Commit and PR,** when asked, on the feature branch: `commit-pr` for the
   message, `pr` for the description. No AI attribution lines.

Keep context small: one feature per session, `/compact` between layers, and
send wide searches to `codebase-explorer` instead of reading twenty files
into the main conversation.

## Conventions

- **State:** one `StateFlow<UiState>` per ViewModel, sealed `UiState` with
  loading, empty, error, success. One-off effects through a `Channel`.
  `collectAsStateWithLifecycle` in the UI.
- **Coroutines:** `viewModelScope` in ViewModels, injected dispatchers
  elsewhere. Never `GlobalScope`, never `runBlocking` outside tests, never
  `catch (e: Exception)` around a suspend call (it swallows cancellation).
- **DI:** Hilt. Bind interfaces in a `@Module` inside the module that owns
  the implementation.
- **Network:** kotlinx.serialization with `ignoreUnknownKeys = true`, so the
  server can add fields without breaking installed apps. `@SerialName` on every
  field. DTOs never leave `data/`.
- **Money:** `BigDecimal` from the moment it's parsed. Never `Double`.
- **Strings:** every user-facing string in `strings.xml`. Formatting with the
  user's locale.
- **Size limits are errors:** 250 lines per file, 40 per function, complexity
  10 (ADR 004). Detekt and `check-size.sh` fail the turn.

## Rules
- Commit only when asked, on a feature branch, never on main.
- NEVER add a dependency without asking. It goes in `libs.versions.toml`
  and through the `supply-chain-auditor` agent.
- NEVER put a secret in the app. Anything in the APK is public.
- NEVER read or print the keystore, `keystore.properties`, or
  `local.properties`.
- NEVER let a DTO, `HttpException`, or Room entity cross out of `data/`.
- NEVER decide on the client what the server must enforce. Hide the button,
  but the API is the check.
- NEVER assume the emulator stands in for a real device for performance,
  camera, or push.
- Any API change stays backward compatible: installed apps live for months.
  See `android-release`.

## Before you finish
Let the Stop hook run. Then say: which layers you touched and their tests,
whether you ran it on the emulator (screenshot), what the screen shows offline,
and whether a release build is needed to verify an R8-sensitive change
(serialization, reflection, enums on the wire).

## Standards
The engineering standards for this project live in `~/.claude/standards/`. They are
the reference — read the relevant file, do not guess the rule:

`architecture.md` · `database.md` · `testing.md` · `security.md` ·
`access-control.md` · `supply-chain.md` · `error-handling.md` ·
`observability.md` · `git-pr.md` · `code-review.md` · `design-system.md` ·
`definition-of-done.md`

These are also the repo's coding standards for the `code-review` skill: point its
Standards reviewer at this folder.

Read `architecture.md` before starting a feature (five layers, size limits),
`database.md` before any migration or schema change, `security.md` and
`access-control.md` before anything touching auth, money, or personal data,
`supply-chain.md` before adding a dependency or touching CI, and `testing.md`
before deciding what to test.

Nothing in this file repeats a standard. It only records what is specific to *this*
project — if a rule would be true in three other repos, it belongs in the standards.

The ones that fail the Stop hook or CI here, so you don't learn them by being blocked:
- Five layers, calls go down only: UI → API controller → business service → data
  layer → database. Never skip one, never call up.
- 250 lines per file, 40 per function, complexity 10 (tests: 400-line files). Split
  at a seam (`refactor`), never down the middle.
- Every endpoint declares one permission; role names live only in the permission
  matrix (`rbac`). An endpoint taking an id has a test where another owner gets 404.
- A security check that errors says no. No `catch` that returns an empty default.
- A new dependency is a human decision; run the `supply-chain-auditor` agent on it.
