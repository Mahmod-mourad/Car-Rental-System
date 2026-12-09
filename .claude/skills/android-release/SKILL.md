---
name: android-release
description: Shipping an Android app safely, covering versioning, the force-update switch, R8 and what it breaks, signing, Play tracks and staged rollout, dependency locking, and keeping API changes compatible with old app versions. Use before a first release, when changing build types or signing, when an API change could affect installed apps, or when release builds crash and debug builds don't.
---

# Android release

The web can roll back. An app can't. A bad build stays on phones until people
update, and some never do. Everything here exists because of that.

## The force-update switch comes first

Before the first public release, the app reads a minimum supported version
from the API (an `/app-config` style endpoint) on start. Below it, the app
shows one screen: update, with a link to the store. Build it before you need it.
The day you need it, it is too late to ship.

It fails open on purpose. If the config call fails, the app runs. A down config
endpoint must not brick every install.

## Old versions are real users

Any API change stays backward compatible for as long as the oldest supported
version is installed: add fields, never rename or remove one, never change a
type. Unknown JSON fields are ignored on the client
(`Json { ignoreUnknownKeys = true }`), so the server can add freely. Removing
something takes two releases: stop using it in the app, raise the minimum
version, then delete it on the server.

## Versions

`versionCode` is an integer that only ever goes up; derive it in the build
(for example from the CI run number), never by hand. `versionName` is semver
for humans. Tag the commit `v<versionName>`.

## R8

Release builds are minified. Most "crashes in release only" bugs are R8
removing or renaming something used by reflection: serialization, Retrofit
interfaces, Room, enum names sent to the API.

- kotlinx.serialization and Retrofit ship their own keep rules; check the
  versions still do before upgrading.
- Enum values that go over the wire use `@SerialName`, never `.name`, which R8
  can rename.
- CI builds `assembleRelease` on every PR, so a missing rule fails there.
- Run the release build on the emulator before a release, not just debug.

## Signing

- Use Play App Signing. Google holds the app signing key; you hold an upload
  key, which can be reset if lost. A lost app signing key means a new app.
- The upload keystore and its passwords never enter the repo. They live in the
  CI secret store and are read from environment variables in
  `signingConfigs`. `keystore.properties` and `*.jks` are in `.gitignore`.
- Debug builds use the default debug key. Never sign a debug build with the
  upload key.

## Tracks

internal → closed testing → production with staged rollout (5%, 20%, 50%,
100%). Watch crash-free users and ANRs in Play Console (or Crashlytics or
Sentry) for a day at each step. Halt the rollout if either drops. A halt stops
new installs; it doesn't fix installed ones, which is why the switch above
exists.

## Build types and flavors

- `debug`: cleartext HTTP allowed through a debug-only network security
  config, for `10.0.2.2` (the emulator's view of localhost).
- `release`: HTTPS only, `debuggable false`, logs stripped.
- Base URLs come from `buildConfigField`, per flavor. Nothing in the APK is
  secret; anyone can unzip it. An API key that must stay secret belongs on the
  server.

## Dependencies

Turn on Gradle dependency locking in the convention plugin, for every module:

```kotlin
dependencyLocking {
    lockAllConfigurations()
    lockMode = LockMode.STRICT
}
```

Then `gradle.lockfile` pins every transitive version, osv-scanner in CI can
read them, and STRICT fails the build when a module has no lock state or
resolves something else. That's the Gradle form of a frozen install. CI checks
that STRICT is set and the lockfiles are committed.

After changing a version, rewrite the locks and commit them with the change:
`./gradlew <every module>:dependencies --write-locks`, or one `resolveAndLockAll`
task in build-logic that resolves every configuration. Every version lives in
`gradle/libs.versions.toml`, never inline in a module. A new dependency goes
through the `supply-chain-auditor` agent.

## Before a release, say

- The `versionCode` and `versionName`, and that the tag matches.
- That the release build ran on an emulator and on a real low-end device.
- Whether any API change in this release needs a minimum-version bump.
- The rollout percentage you are starting at.
