package com.rafqio.carrental.feature.auth.usecase

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.Session
import com.rafqio.carrental.core.common.SessionState
import com.rafqio.carrental.feature.auth.domain.NewAccount
import com.rafqio.carrental.feature.auth.domain.RegisterOutcome
import kotlinx.coroutines.test.runTest
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Test

class RegisterUseCaseTest {
    private val auth = FakeAuthRepository()
    private val sessions = FakeSessions()
    private val register = RegisterUseCase(auth, sessions)

    @Test
    fun `a new account is signed in right away`() =
        runTest {
            val result = register(NewAccount("nour@example.com", "Password123!", "Nour", null))

            assertEquals(Result.Success(RegisterOutcome.SignedIn), result)
            assertEquals(SessionState.SignedIn(Session("jwt-1", "user-uuid", "customer")), sessions.state.value)
        }

    @Test
    fun `the email and names are trimmed, and a blank name is left out`() =
        runTest {
            register(NewAccount(" nour@example.com ", "Password123!", "  Nour ", "   "))

            assertEquals(listOf(NewAccount("nour@example.com", "Password123!", "Nour", null)), auth.registrations)
        }

    @Test
    fun `a taken email keeps nothing`() =
        runTest {
            auth.answer = Result.Failure(AppError.Conflict(reason = null))

            val result = register(NewAccount("nour@example.com", "Password123!", null, null))

            assertEquals(Result.Failure(AppError.Conflict(reason = null)), result)
            assertEquals(SessionState.SignedOut, sessions.state.value)
        }

    @Test
    fun `an account made but not kept on the phone sends the person to log in, not to register again`() =
        runTest {
            sessions.keeps = false

            val result = register(NewAccount("nour@example.com", "Password123!", null, null))

            assertEquals(Result.Success(RegisterOutcome.CreatedLogInNeeded), result)
            assertEquals(SessionState.SignedOut, sessions.state.value)
        }

    @Test
    fun `the password and email never appear when an account is printed`() {
        val printed = NewAccount("nour@example.com", "Password123!", null, null).toString()

        assertFalse("Password123!" in printed)
        assertFalse("nour@example.com" in printed)
    }
}
