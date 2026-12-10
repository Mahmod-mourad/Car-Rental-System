package com.rafqio.carrental.feature.auth.usecase

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.Session
import com.rafqio.carrental.core.common.SessionRepository
import com.rafqio.carrental.core.common.SessionState
import kotlinx.coroutines.flow.MutableStateFlow

internal class FakeSessions(
    var keeps: Boolean = true,
) : SessionRepository {
    override val state = MutableStateFlow<SessionState>(SessionState.SignedOut)

    override suspend fun signIn(session: Session): Result<Unit, AppError> {
        if (!keeps) return Result.Failure(AppError.Unexpected)
        state.value = SessionState.SignedIn(session)
        return Result.Success(Unit)
    }

    override suspend fun signOut() {
        state.value = SessionState.SignedOut
    }

    override fun expire(token: String) = Unit
}
