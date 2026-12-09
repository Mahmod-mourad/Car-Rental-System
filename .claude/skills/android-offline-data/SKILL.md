---
name: android-offline-data
description: Caching API data in Room so an Android screen works on a cold start with no network, with one source of truth, refresh rules, paging with RemoteMediator, and what is never cached. Use when a screen lists or shows server data, adds a Room table, or uses Paging.
---

# Android offline data

Offline is the normal case on a phone: a tunnel, a lift, a cheap data plan.
Before a screen ships, answer: **what does it show with no network and a cold
cache?** "A spinner forever" is not an answer.

## One source of truth

For data the user browses (lists, details), Room is the source of truth and the
network only refreshes it:

```
Screen ← ViewModel ← use case ← repository.observe(): Flow<T>  ← Room
                                 repository.refresh(): Result     → API → Room
```

The repository exposes a `Flow` from the DAO and a `suspend fun refresh()`. The
ViewModel collects the flow and calls `refresh()` on start and on pull-to-
refresh. A failed refresh with rows already on screen is a snackbar, not an
error screen.

Not everything is cached:

| Data | Cache? | Why |
|---|---|---|
| Catalog lists, details, reviews | Yes, Room | Browsable offline, cheap to be a bit stale |
| The user's own bookings | Yes, Room, refreshed on every open | They want to see a booking in the car park with no signal |
| Prices, availability, a booking quote | **No** | Stale price is a wrong price. Always ask the server, show `Offline` if you can't |
| Session token | DataStore, encrypted | Not a cache. See `android-errors`, "Fail closed" |
| Anything a write depends on | No | The server decides; the client never books from cached availability |

## Writes

The default is **online only**: a write with no network returns `Offline` and
the screen says so. Queue a write for later only when the user would expect it
(a draft review, say), and then the queued write has one written-down conflict
rule. Never queue a booking or a payment: by the time it sends, the world has
changed.

## Paging

Long lists use Paging 3 with a `RemoteMediator` writing into Room, and the
`PagingSource` reading from Room. That gives offline scrolling of what was
loaded before. Key the remote page on the API's own `page`/`limit` and store
it in a `remote_keys` table.

## Staleness

Store `fetchedAt` on cached rows. Show "updated 2 h ago" when the refresh
failed, so the user can judge. Drop cached rows older than the rule for that
table on startup, so the cache can't grow without bound.

## Migrations

Room schema changes ship with a `Migration` and an exported schema JSON in the
repo, tested with `MigrationTestHelper`. `fallbackToDestructiveMigration` is
acceptable only for pure caches, and must be written down as a decision. A
user's own drafts are never pure cache.

## Test

- DAO tests on an in-memory database.
- Repository test: cached rows emit first, then refreshed rows; a failed
  refresh leaves the cached rows in place.
- On the emulator, before calling it done: open the screen, airplane mode,
  kill the app, open again. Say in the report what it showed.
