plugins {
    alias(libs.plugins.carrental.android.application)
}

android {
    namespace = "com.rafqio.carrental"

    defaultConfig {
        applicationId = "com.rafqio.carrental"
        versionCode = 1
        versionName = "0.1.0"
    }
}

dependencies {
    // Resolved here as okhttp-android (an AAR with its own R8 rules), not the
    // okhttp-jvm the module itself builds against, so lock and verify it here.
    implementation(project(":core:network"))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui.tooling.preview)
    debugImplementation(libs.androidx.compose.ui.tooling)
}
