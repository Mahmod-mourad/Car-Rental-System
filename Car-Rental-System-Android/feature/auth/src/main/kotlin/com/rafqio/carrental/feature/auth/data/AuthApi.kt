package com.rafqio.carrental.feature.auth.data

import com.rafqio.carrental.core.network.Unauthenticated
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.POST

/** Both calls are public on the server, and a 401 from login is a wrong password, not an ended session. */
internal interface AuthApi {
    @Unauthenticated
    @POST("auth/login")
    suspend fun logIn(
        @Body body: LogInRequest,
    ): AuthResponse

    @Unauthenticated
    @POST("auth/register")
    suspend fun register(
        @Body body: RegisterRequest,
    ): AuthResponse
}

@Serializable
internal data class LogInRequest(
    @SerialName("email") val email: String,
    @SerialName("password") val password: String,
) {
    // No password, no email: requests end up in logs and crash reports.
    override fun toString() = "LogInRequest"
}

/** Optional names default to null, which the client's Json leaves out of the body. */
@Serializable
internal data class RegisterRequest(
    @SerialName("email") val email: String,
    @SerialName("password") val password: String,
    @SerialName("first_name") val firstName: String? = null,
    @SerialName("last_name") val lastName: String? = null,
) {
    override fun toString() = "RegisterRequest"
}

@Serializable
internal data class AuthResponse(
    @SerialName("access_token") val accessToken: String,
    @SerialName("user") val user: AuthUser,
) {
    override fun toString() = "AuthResponse(user=$user)"
}

/** [role] stays a string: the server may add roles, and an old app must still read them. */
@Serializable
internal data class AuthUser(
    @SerialName("id") val id: String,
    @SerialName("email") val email: String,
    @SerialName("role") val role: String,
) {
    override fun toString() = "AuthUser(id=$id, role=$role)"
}
