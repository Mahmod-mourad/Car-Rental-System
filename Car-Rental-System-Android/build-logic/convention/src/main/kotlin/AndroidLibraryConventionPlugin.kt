import com.android.build.api.dsl.LibraryExtension
import org.gradle.api.JavaVersion
import org.gradle.api.Plugin
import org.gradle.api.Project
import org.gradle.kotlin.dsl.configure
import org.gradle.kotlin.dsl.dependencies

/**
 * An Android library with Compose (core/designsystem, and the base of every
 * feature): SDK levels, Java 17, the quality checks, and JUnit 5 unit tests.
 */
class AndroidLibraryConventionPlugin : Plugin<Project> {
    override fun apply(target: Project) {
        with(target) {
            pluginManager.apply("com.android.library")
            pluginManager.apply("org.jetbrains.kotlin.plugin.compose")
            pluginManager.apply("carrental.quality")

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
                add("implementation", platform(libs.findLibrary("androidx-compose-bom").get()))
                listOf(
                    "androidx-compose-ui",
                    "androidx-compose-material3",
                    "androidx-compose-ui-tooling-preview",
                ).forEach { add("implementation", libs.findLibrary(it).get()) }
                add("debugImplementation", libs.findLibrary("androidx-compose-ui-tooling").get())

                add("testImplementation", platform(libs.findLibrary("junit-bom").get()))
                add("testImplementation", libs.findLibrary("junit-jupiter").get())
                add("testRuntimeOnly", libs.findLibrary("junit-platform-launcher").get())
            }
        }
    }
}
