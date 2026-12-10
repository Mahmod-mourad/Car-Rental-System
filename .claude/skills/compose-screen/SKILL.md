---
name: compose-screen
description: Build a Jetpack Compose screen with stateless content, the four states, design tokens only, accessibility, previews, and screenshot tests. Use when creating or changing any Compose screen or shared component.
---

# Compose screen

The visual rules are `~/.claude/standards/design-system.md`. This is how a
screen is put together so it is testable and consistent.

## Shape

```kotlin
@Composable
internal fun CarDetailsScreen(viewModel: CarDetailsViewModel = hiltViewModel(), onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    CarDetailsContent(state = state, onEvent = viewModel::onEvent, onBack = onBack)
}

@Composable
internal fun CarDetailsContent(state: CarDetailsUiState, onEvent: (CarDetailsEvent) -> Unit, onBack: () -> Unit) {
    when (state) {
        CarDetailsUiState.Loading -> LoadingState()
        CarDetailsUiState.Empty -> EmptyState(R.string.car_details_gone, action = { onBack() })
        is CarDetailsUiState.Error -> ErrorState(state.message, onRetry = { onEvent(Retry) }.takeIf { state.canRetry })
        is CarDetailsUiState.Success -> CarDetailsBody(state.car, onEvent)
    }
}
```

- `XScreen` is the only place that knows about the ViewModel. `XContent`
  takes plain state and lambdas, so previews and tests need no Hilt.
- The name `XRoute` is taken: it's the `@Serializable` navigation destination
  in the feature's `XNavigation.kt`, the feature's one public surface.
- `collectAsStateWithLifecycle`, never `collectAsState`, so collection stops
  in the background.
- No `remember { mutableStateOf }` for anything that must survive rotation or
  that the ViewModel needs. Local UI state (a text field's focus, an expanded
  card) is fine.

## Four states, always

Loading, empty, error, success. The empty state says what's empty and what to
do next ("No bookings yet. Browse cars"). The error state uses the message from
the ViewModel (`android-errors`), with retry when it can help. Lists keep their
content when a refresh fails; that's a snackbar, not an error screen.

## Tokens only

Colors from `MaterialTheme.colorScheme`, type from `MaterialTheme.typography`,
spacing and radii from the design system's token object. No `Color(…)`, no
`Color.Red`, no raw `16.dp` or `14.sp` in a feature module. The Konsist rule
"features draw with design tokens" fails the build on them (Detekt's
`MagicNumber` misses `private val Gap = 16.dp`). `0.dp` and
`Color.Transparent` pass. When a token is missing, add it to
`core/designsystem`, don't inline it.

Dark theme comes from the same tokens. Check both in previews.

When you set a color scheme, set every role a stock component reads
(containers, `surfaceDim`/`surfaceBright`, error and tertiary containers), or
Material's baseline purple shows up. Then test contrast for text and outlines
on every surface level, not only `surface`. A filled text field or card sits
on `surfaceContainerHighest` and draws its focused label in `primary` and its
error label in `error`, so a shade that passes on white can fail there.

## Accessibility

- Every icon-only button has a `contentDescription` from `strings.xml`.
  Decorative images pass `null`.
- Touch targets are at least 48 dp (`Modifier.minimumInteractiveComponentSize()`).
- Group a card's parts with `Modifier.semantics(mergeDescendants = true)` so
  TalkBack reads it as one item.
- Text scales: test at 200% font size. Fixed-height containers around text are
  the usual break.
- Never convey state by color alone. "Unavailable" is a label, not only grey.

## Strings

Every user-facing string lives in `strings.xml`, including content
descriptions and error messages, even when the app ships in one language.
Prices and dates format through `NumberFormat`/`DateTimeFormatter` with the
user's locale, never string concatenation.

## Lists

`LazyColumn` with a stable `key` per item and `contentType` when item types
mix. Paging lists use `collectAsLazyPagingItems()` and handle `loadState` for
the first page (full-screen states) and the append (footer).

## Previews and screenshots

One `@PreviewLightDark` per state, fed with fake state. Roborazzi records
those same states as screenshot tests; CI's `verifyRoborazziDebug` fails on any
unintended change. Re-record on purpose with `recordRoborazziDebug` and say so
in the PR.

What breaks screenshot tests, learned the hard way:
- **A spinner hangs the test.** An infinite animation never lets the screen go
  idle. Use `createComposeRule()`, set `mainClock.autoAdvance = false`, then
  `advanceTimeBy` a fixed step before capturing, so the frame is the same
  every run. Give the test task a timeout so a hang fails instead.
- **A blank render passes.** A blank image matches a blank reference. Assert
  the state's message is displayed before capturing.
- **Shoot 200% text** for the state with the longest copy, not only one.
- **`ui-test-manifest` is `testImplementation`.** As `debugImplementation` it
  puts an exported empty activity in the app's debug APK.
- **Robolectric's Android jar comes through Gradle,** into a folder passed as
  `robolectric.dependency.dir`, so it is locked and checksummed instead of
  downloaded at test time. That folder's path must not contain a space.
- **References recorded on a Mac may differ on Linux CI.** Prove one CI run
  passes before trusting them; record on Linux if not. Don't loosen the
  threshold to make it pass.

## Before calling it done

Run the app on the emulator, open the screen, and look at it: light, dark,
200% text, airplane mode. A screenshot of each in the report beats saying it
works.
