package com.rafqio.carrental.feature.auth.domain

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.Session

internal interface AuthRepository {
    /**
     * A wrong email or password, or a deactivated account, is
     * [AppError.Unauthorized]. Here that means "those details don't match",
     * not "your session ended": the login screen says so in its own words.
     */
    suspend fun logIn(
        email: String,
        password: String,
    ): Result<Session, AppError>

    /**
     * Creates the account and signs it in. An email already in use is
     * [AppError.Conflict]; a value the server's own check rejects is
     * [AppError.Validation] with no fields, so the screen shows one message
     * for the whole form.
     */
    suspend fun register(account: NewAccount): Result<Session, AppError>
}
