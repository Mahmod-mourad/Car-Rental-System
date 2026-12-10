package com.rafqio.carrental.feature.auth.usecase

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.SessionRepository
import com.rafqio.carrental.core.common.andThen
import com.rafqio.carrental.feature.auth.domain.AuthRepository
import javax.inject.Inject

/** Logs in and keeps the session, so the next call carries the token. */
internal class SignInUseCase
    @Inject
    constructor(
        private val auth: AuthRepository,
        private val sessions: SessionRepository,
    ) {
        // The password goes as typed: spaces can be part of it.
        suspend operator fun invoke(
            email: String,
            password: String,
        ): Result<Unit, AppError> = auth.logIn(email.trim(), password).andThen { sessions.signIn(it) }
    }
