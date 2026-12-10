package com.rafqio.carrental.feature.auth.data

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.Session
import com.rafqio.carrental.core.common.map
import com.rafqio.carrental.core.network.apiCall
import com.rafqio.carrental.feature.auth.domain.AuthRepository
import com.rafqio.carrental.feature.auth.domain.NewAccount
import javax.inject.Inject

internal class AuthRepositoryImpl
    @Inject
    constructor(
        private val api: AuthApi,
    ) : AuthRepository {
        override suspend fun logIn(
            email: String,
            password: String,
        ): Result<Session, AppError> = apiCall { api.logIn(LogInRequest(email, password)) }.map { it.toSession() }

        override suspend fun register(account: NewAccount): Result<Session, AppError> =
            apiCall { api.register(account.toRequest()) }.map { it.toSession() }
    }

internal fun AuthResponse.toSession() = Session(token = accessToken, userId = user.id, role = user.role)

internal fun NewAccount.toRequest() = RegisterRequest(email, password, firstName, lastName)
