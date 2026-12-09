// The /health check: the first feature through all five layers, and the
// screen the app opens on until there is a home screen.
plugins {
    alias(libs.plugins.carrental.android.feature)
}

android {
    namespace = "com.rafqio.carrental.feature.health"
}
