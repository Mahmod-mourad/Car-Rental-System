package com.rafqio.carrental.feature.auth.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextReplacement
import com.rafqio.carrental.core.designsystem.CarRentalTheme
import com.rafqio.carrental.feature.auth.domain.FieldProblem
import com.rafqio.carrental.feature.auth.presentation.LogInEvent
import com.rafqio.carrental.feature.auth.presentation.LogInUiState
import com.rafqio.carrental.feature.auth.presentation.RegisterEvent
import com.rafqio.carrental.feature.auth.presentation.RegisterUiState
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * The link between a field's own text and the ViewModel, which the
 * ViewModel tests can't see: what reaches onEvent, what a new field shows,
 * where focus goes after a failed check, and the keyboard's submit button.
 */
@RunWith(RobolectricTestRunner::class)
internal class AuthFormBehaviorTest {
    @get:Rule
    val compose = createComposeRule()

    private fun field(label: String): SemanticsNodeInteraction =
        compose.onNode(hasSetTextAction() and hasText(label, substring = true))

    @Test
    fun `a field reports edits and never echoes back the text it started with`() {
        val events = mutableListOf<LogInEvent>()
        compose.setContent {
            CarRentalTheme { LogInContent(LogInUiState(email = "nour@example.com"), false, { events += it }, {}) }
        }
        compose.waitForIdle()
        assertEquals(emptyList<LogInEvent>(), events)

        // The field reports from a coroutine, so let it run after each edit.
        field("Email").performTextReplacement("sara@example.com")
        compose.waitForIdle()
        field("Email").performTextReplacement("nour@example.com")
        compose.waitForIdle()

        assertEquals(
            listOf("sara@example.com", "nour@example.com"),
            events.map { (it as LogInEvent.EmailChanged).value },
        )
    }

    @Test
    fun `a field made again starts from the ViewModel's text`() {
        var email by mutableStateOf("")
        var round by mutableIntStateOf(0)
        compose.setContent {
            CarRentalTheme {
                key(round) {
                    LogInContent(LogInUiState(email = email), false, {
                        if (it is LogInEvent.EmailChanged) {
                            email =
                                it.value
                        }
                    }, {})
                }
            }
        }
        field("Email").performTextReplacement("nour@example.com")

        round++
        compose.waitForIdle()

        field("Email").assertTextEquals("Email", "nour@example.com")
    }

    @Test
    fun `a new failed check moves focus to the first field with a problem`() {
        var state by mutableStateOf(RegisterUiState(passwordProblem = FieldProblem.TooShort, failedChecks = 1))
        compose.setContent { CarRentalTheme { RegisterContent(state, {}, {}) } }
        compose.waitForIdle()
        // A failure from before this screen appeared (rotation, coming back) leaves focus alone.
        field("Password").assertIsNotFocused()

        state = state.copy(lastNameProblem = FieldProblem.TooLong, failedChecks = 2)
        compose.waitForIdle()

        field("Password").assertIsFocused()
    }

    @Test
    fun `the last register field's keyboard button submits the form`() {
        val events = mutableListOf<RegisterEvent>()
        compose.setContent { CarRentalTheme { RegisterContent(RegisterUiState(), { events += it }, {}) } }

        field("Last name").performImeAction()

        assertEquals(listOf<RegisterEvent>(RegisterEvent.Submit), events)
    }
}
