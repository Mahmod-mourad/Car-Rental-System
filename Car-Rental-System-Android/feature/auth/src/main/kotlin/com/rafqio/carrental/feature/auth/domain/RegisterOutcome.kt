package com.rafqio.carrental.feature.auth.domain

/** How a registration the server accepted ended on the phone. */
internal enum class RegisterOutcome {
    /** The account exists and the session is kept: go straight in. */
    SignedIn,

    /**
     * The account exists, but the phone couldn't keep the session (disk or
     * Keystore). Registering again would only say the email is taken, so the
     * screen sends the person to log in instead.
     */
    CreatedLogInNeeded,
}
