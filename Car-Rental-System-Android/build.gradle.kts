import org.gradle.api.artifacts.dsl.LockMode

// Dependency locking, the Gradle form of `npm ci` (supply-chain.md). Every
// configuration resolves to exactly what its gradle.lockfile pins, and STRICT
// fails a configuration with no lock state at all. The hashes are pinned
// separately in gradle/verification-metadata.xml.
//
// After changing a version, in this order (build-logic first: the main build
// can't even configure until build-logic resolves under its own lock):
//   1. ./gradlew -p build-logic :convention:dependencies --write-locks --no-configuration-cache
//   2. ./gradlew --write-locks --write-verification-metadata sha256 --no-configuration-cache \
//        lockAll detekt ktlintCheck :konsist-test:test test assembleDebug :app:lint :app:assembleRelease
// Step 2 runs the CI task set itself, because AGP resolves configurations
// (androidApis, for one) that `dependencies` never lists. Keep its task list
// equal to the CI job's. Commit the lockfiles and the metadata with the change.

// The plugins below resolve into this classpath.
buildscript {
    configurations.classpath {
        resolutionStrategy.activateDependencyLocking()
    }
    dependencyLocking { lockMode.set(LockMode.STRICT) }
}

// Loads every plugin once, in the root class loader, so modules share one
// copy. Configuration lives in build-logic/, not here.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.hilt) apply false
    alias(libs.plugins.ksp) apply false
    alias(libs.plugins.ktlint) apply false
}

// Here, not in a convention plugin, so a module can't opt out by applying
// a different plugin, or none.
subprojects {
    dependencyLocking {
        lockAllConfigurations()
        lockMode.set(LockMode.STRICT)
    }
}

tasks.register("lockAll") {
    group = "help"
    description = "With --write-locks: gives every listed configuration a lock state."
    dependsOn("buildEnvironment", "dependencies")
    dependsOn(subprojects.map { "${it.path}:dependencies" })
}
