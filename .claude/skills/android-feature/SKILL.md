---
name: android-feature
description: Build an Android feature in Kotlin and Compose through the app's layers in order (data, domain, use case, ViewModel, screen) with a test at each layer before the next. Use when adding or changing any Android screen or flow that calls an API, before writing the first file. The Android counterpart of layered-feature.
---

# Android feature

`layered-feature` is the order and the checklist. This skill says how each step
looks in a Kotlin/Compose app. Read the "Five layers" section of
`~/.claude/standards/architecture.md` first if you haven't this session.

## Where the app sits

The whole app is the **UI** layer of the system's five. So the app never
decides a price, an availability, or a permission. It shows what the API
returns. Hiding a button the user can't use is UX, never the check.

Inside the app, the same shape repeats:

| Package | Plays | Its one job | Never |
|---|---|---|---|
| `ui/` | UI | Render `UiState`, send events up | Call a use case, hold a rule, a raw color or dp |
| `presentation/` | Controller | Validate input, call **one** use case, map `Result` to `UiState` | A business `if`, Retrofit, Room |
| `usecase/` | Service | `operator fun invoke`: load through repositories, apply client rules, return `Result` | Android, HTTP, JSON |
| `domain/` | Domain | Models, value objects (`Money`, `DateRange`), repository interfaces | Any import outside Kotlin's stdlib |
| `data/` | Data layer | DTOs, mappers, Retrofit services, DAOs, repository impls; exceptions become `AppError` | A decision, a DTO or `HttpException` escaping upward |

Konsist (`konsist-test/`) fails the build on a wrong import. Every class in a
feature module is `internal` except its `*Navigation.kt` entry point, so the
compiler stops other features from reaching in.

## Before the first file

Answer in a few lines:

1. Which endpoints, with their exact request and response JSON. Read the
   backend controller and DTO, not the web client's guess at them.
2. Which roles can reach the screen, and what a 403 looks like for the rest.
3. Every failure the user can hit, and the `AppError` each becomes
   (`android-errors`). A 409 on a booking is not the same screen as a timeout.
4. What the screen shows offline with a cold cache (`android-offline-data`).
5. What happens when it runs twice at once, or out of order: a double-tapped
   Book or Pay button, a retry after a timeout that did reach the server, a
   stale response landing after a newer one, someone else's id in the route.
   Disable the button while a write is in flight, and never retry a write
   unless the server makes it idempotent (`android-errors`).

If you can't answer 1, 3, or 5, read more code or ask. Don't guess a JSON field.

## Build bottom-up

**1. Data.** DTO with `@SerialName` for every snake_case field. Decimal strings
parse to `BigDecimal` in the mapper, never in UI. Mapper is a pure function
`fun Dto.toDomain(): Model`. Repository impl catches `IOException`,
`HttpException`, `SerializationException` and nothing broader.
*Done when* a MockWebServer test covers 200, the 4xx the endpoint really
returns, malformed JSON, and no network, and each one comes back as the right
`Result`.

**2. Domain.** Only if there is a real rule or a value object. A model the
API returns as-is doesn't need a domain class of its own; the mapper's output
is enough. Value objects validate in their factory.
*Done when* plain JUnit tests cover every rule, with `now` passed in.

**3. Use case.** One class named `<Verb><Noun>UseCase`, one `invoke`, returns `Result<T, AppError>`. Takes
repository interfaces from `domain/`, gets them injected. If the use case only
forwards one repository call, it still exists: it is where the next rule lands.
*Done when* tests with fake repositories cover success and each error kind.

**4. ViewModel.** One `StateFlow<UiState>`, events in through one
`onEvent(UiEvent)`. One-off effects (navigate, snackbar) through a `Channel`,
not state. `UiState` is a sealed interface: `Loading`, `Empty`, `Error`,
`Success`, plus anything the screen really has.
*Done when* Turbine tests show the state sequence for success, each error, and
retry, with `StandardTestDispatcher`.

**5. Screen.** Follow `compose-screen`. Stateless `XContent(state, onEvent)`
plus a thin `XScreen` that wires the ViewModel. The `@Serializable XRoute`
destination and the `NavGraphBuilder.xScreen()` extension go in
`XNavigation.kt`, the only public file in the module.
*Done when* a Compose test drives the error and empty states, and Roborazzi
has recorded all four.

**A test that checks something did NOT happen.** `advanceUntilIdle()` never
runs work in `backgroundScope`, and a real DataStore or Room writes on its own
IO thread. So a test that a launched write *didn't* happen passes either way.
Put the class under test in the test's own scope (`this` inside `runTest`),
give it a fake store that runs on the test scheduler, and break the code once
to watch the test fail.

## Never

- Skip a layer "for one read." A ViewModel calling a repository skips the use
  case, where the next rule would have gone.
- Treat a `when (role)` in a screen as the check on what someone may do.
  Hiding a button by role is fine as UX; the API still decides, and the
  screen handles its 403.
- Share a DTO between features. Each feature maps what it needs.
- `GlobalScope`, `runBlocking` outside tests, or a hardcoded `Dispatchers.IO`
  (inject it).

## Report

```
Layers touched: data, use case, presentation, ui
Endpoints: GET /vehicles/:id, GET /vehicles/similar/:id
Error kinds handled: NotFound, Offline, Timeout, Unexpected
Tests: VehicleRepositoryTest (5), GetVehicleUseCaseTest (3), VehicleDetailsViewModelTest (4), screenshots (4)
Checked on emulator: yes, screenshot attached / no, why
Not done: <anything, and why>
```
