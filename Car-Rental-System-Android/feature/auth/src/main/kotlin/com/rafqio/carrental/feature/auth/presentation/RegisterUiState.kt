package com.rafqio.carrental.feature.auth.presentation

import com.rafqio.carrental.feature.auth.domain.FieldProblem

/** The register form. ViewModel memory only, like the login form: it holds a password. */
internal data class RegisterUiState(
    val email: String = "",
    val password: String = "",
    val firstName: String = "",
    val lastName: String = "",
    val emailProblem: FieldProblem? = null,
    val passwordProblem: FieldProblem? = null,
    val firstNameProblem: FieldProblem? = null,
    val lastNameProblem: FieldProblem? = null,
    val status: FormStatus = FormStatus.Editing,
    /** Goes up each time Submit finds a problem, so the screen can move focus to it. */
    val failedChecks: Int = 0,
) {
    override fun toString() = "RegisterUiState(status=$status)"
}

internal sealed interface RegisterEvent {
    data class EmailChanged(
        val value: String,
    ) : RegisterEvent {
        override fun toString() = "EmailChanged"
    }

    data class PasswordChanged(
        val value: String,
    ) : RegisterEvent {
        override fun toString() = "PasswordChanged"
    }

    data class FirstNameChanged(
        val value: String,
    ) : RegisterEvent {
        override fun toString() = "FirstNameChanged"
    }

    data class LastNameChanged(
        val value: String,
    ) : RegisterEvent {
        override fun toString() = "LastNameChanged"
    }

    data object Submit : RegisterEvent
}

internal sealed interface RegisterEffect {
    /** The account exists but isn't kept on this phone: log in to it. */
    data class GoToLogIn(
        val accountCreated: Boolean,
    ) : RegisterEffect
}
