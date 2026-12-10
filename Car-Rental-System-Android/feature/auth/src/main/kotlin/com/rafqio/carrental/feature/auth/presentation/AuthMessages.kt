package com.rafqio.carrental.feature.auth.presentation

import androidx.annotation.StringRes
import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.feature.auth.R

// No else branches: a new AppError kind does not compile until each form has
// a message for it.

/** A login's 401 means "those details don't match", whatever the server's text said. */
@StringRes
internal fun AppError.logInMessage(): Int =
    when (this) {
        AppError.Unauthorized -> R.string.auth_error_wrong_details
        is AppError.Validation -> R.string.auth_error_check_details
        AppError.Offline -> R.string.auth_error_offline
        AppError.Timeout -> R.string.auth_error_timeout
        AppError.ExternalFailure -> R.string.auth_error_server_down
        AppError.RateLimited -> R.string.auth_error_rate_limited
        AppError.Forbidden,
        AppError.NotFound,
        is AppError.Conflict,
        AppError.Unexpected,
        -> R.string.auth_error_unexpected
    }

/** A 409 here may be this person's own earlier try, cut off before the answer came. */
@StringRes
internal fun AppError.registerMessage(): Int =
    when (this) {
        is AppError.Conflict -> R.string.auth_error_email_taken
        is AppError.Validation -> R.string.auth_error_check_details
        AppError.Offline -> R.string.auth_error_offline
        AppError.Timeout -> R.string.auth_error_timeout
        AppError.ExternalFailure -> R.string.auth_error_server_down
        AppError.RateLimited -> R.string.auth_error_rate_limited
        AppError.Unauthorized,
        AppError.Forbidden,
        AppError.NotFound,
        AppError.Unexpected,
        -> R.string.auth_error_unexpected
    }
