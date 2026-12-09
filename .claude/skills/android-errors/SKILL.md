---
name: android-errors
description: The Android app's error model, with a closed AppError type, Result returns, where each exception is caught, and how each kind reaches the user. Use when writing a repository, a use case, a ViewModel's error state, or anything that catches an exception in Kotlin.
---

# Android errors

The rule is `~/.claude/standards/error-handling.md`: expected failures are
values, bugs are exceptions, one closed set of kinds, one exhaustive mapper at
the edge. This is how it looks in the app.

## One closed type, in `core/common`

```kotlin
sealed interface AppError {
    data class Validation(val fields: Map<String, String>) : AppError
    data object Unauthorized : AppError      // 401: session is gone
    data object Forbidden : AppError         // 403
    data object NotFound : AppError          // 404
    data class Conflict(val reason: String?) : AppError  // 409
    data object RateLimited : AppError       // 429
    data object ExternalFailure : AppError   // 502, 503, 504
    data object Offline : AppError           // no route to the server
    data object Timeout : AppError           // server reachable, too slow
    data object Unexpected : AppError        // 500, bad JSON, the rest
}
```

The first eight match the server's table. `Offline` and `Timeout` exist only on
a client, and the user needs different words for each: "you're offline" is not
"the server is slow."

`Unexpected` carries no exception. A parse error's message holds a slice of
the response body, which on login means the token, and an `HttpException`
holds the request with its `Authorization` header. Inside an error value,
either one reaches every log line, crash report, and failed assertion that
prints it. The repository's `catch` logs the cause's class name and leaves the
message out, then returns `Unexpected`.

`Result<T, AppError>` here is the app's own `sealed interface Result<out T, out E>
{ Success(value: T), Failure(error: E) }` in `core/common`, not `kotlin.Result`,
which carries a `Throwable` and lets any exception through as "expected."

## Who catches what

| Layer | Job |
|---|---|
| Data source | Throws. Retrofit and Room are allowed to |
| Repository | Wraps every call in `apiCall` from `core/network`, the **only** `try` around HTTP. It maps `HttpException` by status, `SocketTimeoutException` → `Timeout`, any other `IOException` → `Offline` (except refused cleartext and SSL errors → `Unexpected`), `SerializationException` → `Unexpected`, and logs an `Unexpected`'s type or status, never its message. Nothing broader |
| Use case | Returns `Result`. Adds its own `Validation` or `Conflict` when a client rule says no |
| ViewModel | `when (error)` over every kind → `UiState.Error(message, canRetry)`. No `else` branch, so a new kind is a compile error |
| Screen | Shows the message and a retry when `canRetry`. Never the raw server text |

An endpoint that answers 204 is declared to return `Unit`. With a body type,
Retrofit throws on the empty body, and that bug is not caught. Check what the
server's 400 holds before filling `Validation.fields`: many servers send one
400 for failed request validation (often a list of messages, not fields) and
for business rules alike. Leave the fields empty until a form needs them.

Never `catch (e: Exception)` in a suspend function. It catches
`CancellationException` too, and a cancelled screen keeps running. If you truly
must, rethrow it first.

## Timeouts and retries

- Every call has a timeout: set connect, read, and write on the one OkHttp
  client in `core/network`, never left at the default. A free-tier server
  that sleeps can take most of a minute to wake on its first call; give that
  call a longer timeout or a "waking the server" message, not a silent spinner.
- Retry only what is safe to repeat: GETs, and writes the server makes
  idempotent (an idempotency key it checks). A booking or payment POST that
  timed out may have succeeded. Don't send it again; reload the user's
  bookings and show what's there.
- No automatic retry loops in the repository. The user retries from the error
  state, and the ViewModel ignores a second tap while a request is in flight.

## 401 is global

A 401 means the token is gone or expired, and with no refresh token nothing can
fix it on that call. An OkHttp interceptor clears the stored session on any 401.
The app's session `Flow` then emits `LoggedOut`, and the nav host sends the user
to login. The repository still returns `Unauthorized`, so the screen doesn't
spin while that happens.

## Fail closed

If the stored session can't be read (corrupt DataStore, decryption failure),
the user is logged out. They are never treated as logged in with a partial
session.

## Tests

For every repository: a MockWebServer test per status code the endpoint really
returns, plus malformed JSON and `SocketPolicy.DISCONNECT_AT_START`. For every
ViewModel: one test per error kind it can show, asserting the message and
`canRetry`.
