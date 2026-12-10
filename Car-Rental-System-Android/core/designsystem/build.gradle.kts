// The app's look: color, spacing, shape, and motion tokens taken from the web
// app's theme, and CarRentalTheme, which every screen is drawn inside.
plugins {
    alias(libs.plugins.carrental.android.compose)
}

android {
    namespace = "com.rafqio.carrental.core.designsystem"
}
