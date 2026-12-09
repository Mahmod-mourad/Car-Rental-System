// Loads every plugin once, in the root class loader, so modules share one
// copy. Configuration lives in build-logic/, not here.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.ktlint) apply false
}
