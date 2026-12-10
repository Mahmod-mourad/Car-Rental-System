package com.rafqio.carrental.feature.auth.ui

import android.content.Context
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.Density
import androidx.test.core.app.ApplicationProvider
import com.github.takahirom.roborazzi.RobolectricDeviceQualifiers
import com.github.takahirom.roborazzi.captureRoboImage
import com.rafqio.carrental.core.designsystem.CarRentalTheme
import com.rafqio.carrental.feature.auth.R
import com.rafqio.carrental.feature.auth.domain.FieldProblem
import com.rafqio.carrental.feature.auth.presentation.FormStatus
import com.rafqio.carrental.feature.auth.presentation.LogInUiState
import com.rafqio.carrental.feature.auth.presentation.RegisterUiState
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The login and register forms in each state that changes what's on screen,
 * light and dark, plus 200% text, as references in src/test/screenshots.
 * Same rules as the health screenshots: the clock is paused and moved a fixed
 * step (the busy spinner never stops), and each shot asserts a message is on
 * screen first, so a blank render can't pass.
 */
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = RobolectricDeviceQualifiers.Pixel7)
internal class AuthScreenshotTest(
    private val shot: Shot,
) {
    class Shot(
        val name: String,
        @param:StringRes val message: Int,
        val dark: Boolean = false,
        val fontScale: Float = 1f,
        val content: @Composable () -> Unit,
    ) {
        override fun toString() = name
    }

    @get:Rule
    val compose = createComposeRule()

    @Test
    fun screenshot() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, shot.fontScale)) {
                CarRentalTheme(darkTheme = shot.dark) { shot.content() }
            }
        }
        compose.mainClock.advanceTimeBy(CLOCK_STEP_MILLIS)
        val context = ApplicationProvider.getApplicationContext<Context>()
        compose.onNodeWithText(context.getString(shot.message)).assertIsDisplayed()
        compose.onRoot().captureRoboImage("src/test/screenshots/auth_${shot.name}.png")
    }

    companion object {
        private const val CLOCK_STEP_MILLIS = 500L

        private val logInProblems =
            LogInUiState(
                emailProblem = FieldProblem.Required,
                passwordProblem = FieldProblem.Required,
            )
        private val logInFailed =
            LogInUiState(email = "nour@example.com", status = FormStatus.Failed(R.string.auth_error_wrong_details))
        private val registerProblems =
            RegisterUiState(
                email = "nour",
                password = "short",
                emailProblem = FieldProblem.NotAnEmail,
                passwordProblem = FieldProblem.TooShort,
            )
        private val registerFailed =
            RegisterUiState(email = "nour@example.com", status = FormStatus.Failed(R.string.auth_error_email_taken))

        @Composable
        private fun LogIn(
            state: LogInUiState,
            accountCreated: Boolean = false,
        ) = LogInContent(state, accountCreated, onEvent = {}, onRegister = {})

        @Composable
        private fun Register(state: RegisterUiState) = RegisterContent(state, onEvent = {}, onLogIn = {})

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun shots(): List<Array<Any>> =
            listOf(
                Shot(
                    "login_editing_light",
                    R.string.auth_go_register,
                ) { LogIn(LogInUiState(email = "nour@example.com")) },
                Shot("login_editing_dark", R.string.auth_go_register, dark = true) {
                    LogIn(LogInUiState(email = "nour@example.com"))
                },
                Shot("login_problems_light", R.string.auth_problem_email_required) { LogIn(logInProblems) },
                Shot("login_problems_dark", R.string.auth_problem_email_required, dark = true) { LogIn(logInProblems) },
                Shot("login_failed_light", R.string.auth_error_wrong_details) { LogIn(logInFailed) },
                Shot("login_account_created_light", R.string.auth_account_created) {
                    LogIn(LogInUiState(), accountCreated = true)
                },
                Shot("login_waking_light", R.string.auth_waking) { LogIn(LogInUiState(status = FormStatus.Waking)) },
                Shot(
                    "login_problems_font200",
                    R.string.auth_problem_email_required,
                    fontScale = 2f,
                ) { LogIn(logInProblems) },
                Shot("register_editing_light", R.string.auth_go_log_in) { Register(RegisterUiState()) },
                Shot("register_editing_dark", R.string.auth_go_log_in, dark = true) { Register(RegisterUiState()) },
                Shot("register_problems_light", R.string.auth_problem_email_shape) { Register(registerProblems) },
                Shot(
                    "register_problems_dark",
                    R.string.auth_problem_email_shape,
                    dark = true,
                ) { Register(registerProblems) },
                Shot("register_failed_light", R.string.auth_error_email_taken) { Register(registerFailed) },
                Shot("register_problems_font200", R.string.auth_problem_email_shape, fontScale = 2f) {
                    Register(registerProblems)
                },
            ).map { arrayOf(it) }
    }
}
