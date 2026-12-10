package com.rafqio.carrental.feature.auth.domain

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

/** The server's own limits (RegisterDto, LoginDto), checked early so the form can say what's wrong. */
class CredentialRulesTest {
    @Test
    fun `an email is required and needs an at sign and a dot after it`() {
        assertEquals(FieldProblem.Required, CredentialRules.email("  "))
        assertEquals(FieldProblem.NotAnEmail, CredentialRules.email("nour"))
        assertEquals(FieldProblem.NotAnEmail, CredentialRules.email("nour@example"))
        assertEquals(FieldProblem.NotAnEmail, CredentialRules.email("nour hassan@example.com"))
        assertNull(CredentialRules.email(" nour@example.com "))
    }

    @Test
    fun `logging in only needs some password`() {
        assertEquals(FieldProblem.Required, CredentialRules.loginPassword(""))
        assertNull(CredentialRules.loginPassword("x"))
    }

    @Test
    fun `a new password is 8 to 128 characters`() {
        assertEquals(FieldProblem.Required, CredentialRules.newPassword(""))
        assertEquals(FieldProblem.TooShort, CredentialRules.newPassword("1234567"))
        assertNull(CredentialRules.newPassword("12345678"))
        assertNull(CredentialRules.newPassword("x".repeat(128)))
        assertEquals(FieldProblem.TooLong, CredentialRules.newPassword("x".repeat(129)))
        // Four emoji are eight UTF-16 units but four characters, as the server counts them.
        assertEquals(FieldProblem.TooShort, CredentialRules.newPassword("\uD83D\uDE97".repeat(4)))
    }

    @Test
    fun `a name is optional, up to 100 characters`() {
        assertNull(CredentialRules.name(""))
        assertNull(CredentialRules.name("x".repeat(100)))
        assertNull(CredentialRules.name("  " + "x".repeat(100) + " "))
        assertEquals(FieldProblem.TooLong, CredentialRules.name("x".repeat(101)))
    }
}
