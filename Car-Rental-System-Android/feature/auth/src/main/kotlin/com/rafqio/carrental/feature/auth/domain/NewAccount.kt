package com.rafqio.carrental.feature.auth.domain

/**
 * What a person fills in to register. The server sets the role, never the
 * app. The phone number is left for the profile screen, to keep sign-up short.
 */
internal data class NewAccount(
    val email: String,
    val password: String,
    val firstName: String?,
    val lastName: String?,
) {
    // Never the password or the email: this ends up in logs and crash reports.
    override fun toString() = "NewAccount"
}
