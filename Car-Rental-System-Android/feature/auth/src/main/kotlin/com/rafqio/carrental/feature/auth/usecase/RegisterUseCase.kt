package com.rafqio.carrental.feature.auth.usecase

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.SessionRepository
import com.rafqio.carrental.core.common.andThen
import com.rafqio.carrental.feature.auth.domain.AuthRepository
import com.rafqio.carrental.feature.auth.domain.NewAccount
import com.rafqio.carrental.feature.auth.domain.RegisterOutcome
import javax.inject.Inject

/** Creates the account and keeps the session the server answers with. */
internal class RegisterUseCase
    @Inject
    constructor(
        private val auth: AuthRepository,
        private val sessions: SessionRepository,
    ) {
        suspend operator fun invoke(account: NewAccount): Result<RegisterOutcome, AppError> =
            auth.register(account.tidy()).andThen { session ->
                when (sessions.signIn(session)) {
                    is Result.Success -> Result.Success(RegisterOutcome.SignedIn)
                    is Result.Failure -> Result.Success(RegisterOutcome.CreatedLogInNeeded)
                }
            }

        private fun NewAccount.tidy() =
            copy(
                email = email.trim(),
                firstName = firstName?.trim()?.ifEmpty { null },
                lastName = lastName?.trim()?.ifEmpty { null },
            )
    }
