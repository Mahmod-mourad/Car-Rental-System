// The session: token, user id, and role, kept in DataStore with the token
// encrypted by a key that never leaves the Android Keystore.
plugins {
    alias(libs.plugins.carrental.android.library)
    alias(libs.plugins.carrental.hilt)
}

android {
    namespace = "com.rafqio.carrental.core.datastore"
}

dependencies {
    api(project(":core:common"))
    implementation(libs.androidx.datastore.preferences)

    testImplementation(libs.kotlinx.coroutines.test)
}
