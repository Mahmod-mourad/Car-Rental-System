package com.rafqio.carrental.feature.auth.usecase

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.Session
import com.rafqio.carrental.feature.auth.domain.AuthRepository
import com.rafqio.carrental.feature.auth.domain.NewAccount
import kotlinx.coroutines.delay

internal class FakeAuthRepository(
    var answer: Result<Session, AppError> = Result.Success(Session("jwt-1", "user-uuid", "customer")),
) : AuthRepository {
    /** How long each call takes, on the test's clock. */
    var takesMillis = 0L
    val logIns = mutableListOf<Pair<String, String>>()
    val registrations = mutableListOf<NewAccount>()

    override suspend fun logIn(
        email: String,
        password: String,
    ): Result<Session, AppError> {
        logIns += email to password
        delay(takesMillis)
        return answer
    }

    override suspend fun register(account: NewAccount): Result<Session, AppError> {
        registrations += account
        delay(takesMillis)
        return answer
    }
}
