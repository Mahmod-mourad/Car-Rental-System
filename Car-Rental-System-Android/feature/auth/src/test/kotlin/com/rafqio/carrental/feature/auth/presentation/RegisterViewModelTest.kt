package com.rafqio.carrental.feature.auth.presentation

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.feature.auth.R
import com.rafqio.carrental.feature.auth.domain.FieldProblem
import com.rafqio.carrental.feature.auth.domain.NewAccount
import com.rafqio.carrental.feature.auth.usecase.FakeAuthRepository
import com.rafqio.carrental.feature.auth.usecase.FakeSessions
import com.rafqio.carrental.feature.auth.usecase.RegisterUseCase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import kotlinx.coroutines.withTimeoutOrNull
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test

@OptIn(ExperimentalCoroutinesApi::class)
class RegisterViewModelTest {
    private val dispatcher = StandardTestDispatcher()
    private val auth = FakeAuthRepository()
    private val sessions = FakeSessions()
    private val viewModel by lazy { RegisterViewModel(RegisterUseCase(auth, sessions)) }

    @BeforeEach
    fun setUp() = Dispatchers.setMain(dispatcher)

    @AfterEach
    fun tearDown() = Dispatchers.resetMain()

    private fun typeGoodDetails() {
        viewModel.onEvent(RegisterEvent.EmailChanged("nour@example.com"))
        viewModel.onEvent(RegisterEvent.PasswordChanged("Password123!"))
        viewModel.onEvent(RegisterEvent.FirstNameChanged("Nour"))
    }

    @Test
    fun `a short password and a bad email are caught before anything is sent`() =
        runTest(dispatcher) {
            viewModel.onEvent(RegisterEvent.EmailChanged("nour"))
            viewModel.onEvent(RegisterEvent.PasswordChanged("short"))
            viewModel.onEvent(RegisterEvent.LastNameChanged("x".repeat(101)))

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            val state = viewModel.state.value
            assertEquals(FieldProblem.NotAnEmail, state.emailProblem)
            assertEquals(FieldProblem.TooShort, state.passwordProblem)
            assertEquals(FieldProblem.TooLong, state.lastNameProblem)
            assertEquals(emptyList<NewAccount>(), auth.registrations)
        }

    @Test
    fun `good details register once, and the empty last name stays empty`() =
        runTest(dispatcher) {
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(listOf(NewAccount("nour@example.com", "Password123!", "Nour", null)), auth.registrations)
            assertEquals("", viewModel.state.value.password)
        }

    @Test
    fun `a double tap creates one account`() =
        runTest(dispatcher) {
            auth.takesMillis = 1_000
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            runCurrent()
            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(1, auth.registrations.size)
        }

    @Test
    fun `an account made but not kept sends the person to log in`() =
        runTest(dispatcher) {
            sessions.keeps = false
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(RegisterEffect.GoToLogIn(accountCreated = true), viewModel.effects.first())
        }

    @Test
    fun `a taken email says so and points to logging in`() =
        runTest(dispatcher) {
            auth.answer = Result.Failure(AppError.Conflict(reason = null))
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(FormStatus.Failed(R.string.auth_error_email_taken), viewModel.state.value.status)
        }

    @Test
    fun `details the server rejects get one message for the whole form`() =
        runTest(dispatcher) {
            auth.answer = Result.Failure(AppError.Validation(emptyMap()))
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(FormStatus.Failed(R.string.auth_error_check_details), viewModel.state.value.status)
        }

    @Test
    fun `a kept registration sends no effect, because the session moves the app on`() =
        runTest(dispatcher) {
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(null, withTimeoutOrNull(1) { viewModel.effects.first() })
            assertEquals(1, auth.registrations.size)
        }

    @Test
    fun `offline says so and lets the person try again`() =
        runTest(dispatcher) {
            auth.answer = Result.Failure(AppError.Offline)
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            assertEquals(FormStatus.Failed(R.string.auth_error_offline), viewModel.state.value.status)
            assertFalse(viewModel.state.value.status.isBusy)
        }

    @Test
    fun `a slow registration says the server is waking`() =
        runTest(dispatcher) {
            auth.takesMillis = AUTH_WAKE_HINT_AFTER_MILLIS * 2
            typeGoodDetails()

            viewModel.onEvent(RegisterEvent.Submit)
            advanceTimeBy(AUTH_WAKE_HINT_AFTER_MILLIS + 1)

            assertEquals(FormStatus.Waking, viewModel.state.value.status)
        }

    @Test
    fun `an edit clears an old server message, and a failed check counts up`() =
        runTest(dispatcher) {
            auth.answer = Result.Failure(AppError.Conflict(reason = null))
            typeGoodDetails()
            viewModel.onEvent(RegisterEvent.Submit)
            advanceUntilIdle()

            viewModel.onEvent(RegisterEvent.EmailChanged("nour"))
            assertEquals(FormStatus.Editing, viewModel.state.value.status)
            viewModel.onEvent(RegisterEvent.Submit)

            assertEquals(1, viewModel.state.value.failedChecks)
        }

    @Test
    fun `the screen state never prints the password`() {
        assertFalse("Password123!" in RegisterUiState(password = "Password123!").toString())
    }
}
