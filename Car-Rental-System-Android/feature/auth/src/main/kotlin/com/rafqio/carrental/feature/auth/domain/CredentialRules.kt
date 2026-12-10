package com.rafqio.carrental.feature.auth.domain

internal enum class FieldProblem { Required, NotAnEmail, TooShort, TooLong }

/**
 * The server's own limits (RegisterDto, LoginDto), checked on the phone so
 * the form can say what's wrong before a round trip. The server checks them
 * again: these are for the person typing, not for security.
 */
internal object CredentialRules {
    const val PASSWORD_MIN = 8
    const val PASSWORD_MAX = 128
    const val NAME_MAX = 100

    // Looser than the server's check on purpose: anything it still rejects
    // comes back as a 400, and a valid address is never blocked here.
    private val emailShape = Regex("""^[^@\s]+@[^@\s]+\.[^@\s]+$""")

    fun email(value: String): FieldProblem? =
        when {
            value.isBlank() -> FieldProblem.Required
            !emailShape.matches(value.trim()) -> FieldProblem.NotAnEmail
            else -> null
        }

    fun loginPassword(value: String): FieldProblem? = if (value.isEmpty()) FieldProblem.Required else null

    fun newPassword(value: String): FieldProblem? =
        when {
            value.isEmpty() -> FieldProblem.Required
            value.characters() < PASSWORD_MIN -> FieldProblem.TooShort
            value.characters() > PASSWORD_MAX -> FieldProblem.TooLong
            else -> null
        }

    fun name(value: String): FieldProblem? = if (value.trim().characters() > NAME_MAX) FieldProblem.TooLong else null

    // Counted the way the server's MinLength/MaxLength count: an emoji is one
    // character, not the two UTF-16 units String.length sees.
    private fun String.characters() = codePointCount(0, length)
}
