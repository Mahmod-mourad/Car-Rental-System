import com.android.build.api.dsl.LibraryExtension
import org.gradle.api.JavaVersion
import org.gradle.api.Plugin
import org.gradle.api.Project
import org.gradle.kotlin.dsl.configure
import org.gradle.kotlin.dsl.dependencies
import org.gradle.kotlin.dsl.project

/**
 * A feature module (feature/<name>): an Android library with Compose, Hilt,
 * the core modules every feature uses, and JUnit 5 unit tests.
 */
class AndroidFeatureConventionPlugin : Plugin<Project> {
    override fun apply(target: Project) {
        with(target) {
            pluginManager.apply("com.android.library")
            pluginManager.apply("org.jetbrains.kotlin.plugin.compose")
            pluginManager.apply("org.jetbrains.kotlin.plugin.serialization")
            pluginManager.apply("carrental.quality")
            pluginManager.apply("carrental.hilt")

            extensions.configure<LibraryExtension> {
                compileSdk {
                    version = release(Sdk.COMPILE) { minorApiLevel = Sdk.COMPILE_MINOR }
                }
                defaultConfig {
                    minSdk = Sdk.MIN
                }
                compileOptions {
                    sourceCompatibility = JavaVersion.toVersion(Sdk.JVM)
                    targetCompatibility = JavaVersion.toVersion(Sdk.JVM)
                }
                buildFeatures {
                    compose = true
                }
                testOptions {
                    unitTests.all { it.useJUnitPlatform() }
                }
            }
            configureKotlin()

            dependencies {
                add("implementation", project(":core:common"))
                add("implementation", project(":core:network"))
                add("implementation", libs.findLibrary("kotlinx-serialization-json").get())
                add("implementation", platform(libs.findLibrary("androidx-compose-bom").get()))
                listOf(
                    "androidx-compose-ui",
                    "androidx-compose-material3",
                    "androidx-compose-ui-tooling-preview",
                    "androidx-lifecycle-runtime-compose",
                    "androidx-lifecycle-viewmodel-compose",
                    "androidx-hilt-lifecycle-viewmodel-compose",
                ).forEach { add("implementation", libs.findLibrary(it).get()) }
                add("debugImplementation", libs.findLibrary("androidx-compose-ui-tooling").get())

                add("testImplementation", platform(libs.findLibrary("junit-bom").get()))
                add("testImplementation", libs.findLibrary("junit-jupiter").get())
                add("testRuntimeOnly", libs.findLibrary("junit-platform-launcher").get())
                add("testImplementation", libs.findLibrary("kotlinx-coroutines-test").get())
                add("testImplementation", libs.findLibrary("okhttp-mockwebserver").get())
            }
        }
    }
}
