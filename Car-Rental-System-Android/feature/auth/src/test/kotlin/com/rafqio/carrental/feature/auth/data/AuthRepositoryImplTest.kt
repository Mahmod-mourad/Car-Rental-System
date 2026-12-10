package com.rafqio.carrental.feature.auth.data

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.Session
import com.rafqio.carrental.core.network.createOkHttpClient
import com.rafqio.carrental.core.network.createRetrofit
import com.rafqio.carrental.feature.auth.domain.NewAccount
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test

class AuthRepositoryImplTest {
    private val server = MockWebServer()

    @BeforeEach
    fun start() = server.start()

    @AfterEach
    fun stop() = server.close()

    private fun repository() =
        AuthRepositoryImpl(createRetrofit(server.url("/"), createOkHttpClient()).create(AuthApi::class.java))

    private fun reply(
        code: Int,
        body: String = AUTH_RESULT,
    ) = server.enqueue(
        MockResponse
            .Builder()
            .code(code)
            .body(body)
            .build(),
    )

    private fun sentJson(): JsonObject = Json.parseToJsonElement(server.takeRequest().body!!.utf8()).jsonObject

    @Test
    fun `logs in with POST auth-login and keeps what the server returned`() =
        runTest {
            reply(200)

            val result = repository().logIn("nour@example.com", "Password123!")

            assertEquals(Result.Success(Session("jwt-1", "user-uuid", "customer")), result)
            val request = server.takeRequest()
            assertEquals("POST", request.method)
            assertEquals("/auth/login", request.url.encodedPath)
        }

    @Test
    fun `sends the email and password in the server's field names`() =
        runTest {
            reply(200)

            repository().logIn("nour@example.com", "Password123!")

            val sent = sentJson()
            assertEquals("nour@example.com", sent["email"]?.jsonPrimitive?.content)
            assertEquals("Password123!", sent["password"]?.jsonPrimitive?.content)
        }

    @Test
    fun `a wrong password is Unauthorized`() =
        runTest {
            reply(401, """{"statusCode":401,"message":"Invalid email or password"}""")

            assertEquals(Result.Failure(AppError.Unauthorized), repository().logIn("nour@example.com", "nope-nope"))
        }

    @Test
    fun `registers with POST auth-register, signed in by the answer`() =
        runTest {
            reply(201)

            val result = repository().register(NewAccount("nour@example.com", "Password123!", "Nour", "Hassan"))

            assertEquals(Result.Success(Session("jwt-1", "user-uuid", "customer")), result)
            val request = server.takeRequest()
            assertEquals("POST", request.method)
            assertEquals("/auth/register", request.url.encodedPath)
            val sent = Json.parseToJsonElement(request.body!!.utf8()).jsonObject
            assertEquals("Nour", sent["first_name"]?.jsonPrimitive?.content)
            assertEquals("Hassan", sent["last_name"]?.jsonPrimitive?.content)
        }

    @Test
    fun `names left empty are left out of the request, not sent as null`() =
        runTest {
            reply(201)

            repository().register(NewAccount("nour@example.com", "Password123!", firstName = null, lastName = null))

            val sent = sentJson()
            assertFalse("first_name" in sent)
            assertFalse("last_name" in sent)
            assertEquals(setOf("email", "password"), sent.keys)
        }

    @Test
    fun `an email that's already registered is a Conflict`() =
        runTest {
            reply(409, """{"statusCode":409,"message":"An account with that email already exists"}""")

            val result = repository().register(NewAccount("nour@example.com", "Password123!", null, null))

            assertEquals(Result.Failure(AppError.Conflict(reason = null)), result)
        }

    @Test
    fun `details the server's own check rejects are a Validation error`() =
        runTest {
            reply(400, """{"statusCode":400,"message":["email must be an email"],"error":"Bad Request"}""")

            val result = repository().register(NewAccount("nour@example.c", "Password123!", null, null))

            assertEquals(Result.Failure(AppError.Validation(emptyMap())), result)
        }

    @Test
    fun `no connection is Offline`() =
        runTest {
            val repository = repository()
            server.close()

            assertEquals(Result.Failure(AppError.Offline), repository.logIn("nour@example.com", "Password123!"))
        }

    @Test
    fun `an answer without a token is Unexpected, never half a session`() =
        runTest {
            reply(200, """{"user":{"id":"user-uuid","email":"nour@example.com","role":"customer"}}""")

            assertEquals(Result.Failure(AppError.Unexpected), repository().logIn("nour@example.com", "Password123!"))
        }

    @Test
    fun `requests and answers never print the password, the token, or the email`() {
        val printed =
            listOf(
                LogInRequest("nour@example.com", "Password123!"),
                RegisterRequest("nour@example.com", "Password123!", "Nour", null),
                AuthResponse("jwt-secret", AuthUser("user-uuid", "nour@example.com", "customer")),
            ).joinToString()

        assertFalse("Password123!" in printed)
        assertFalse("jwt-secret" in printed)
        assertFalse("nour@example.com" in printed)
    }

    private companion object {
        const val AUTH_RESULT =
            """{"access_token":"jwt-1","user":{"id":"user-uuid","email":"nour@example.com","role":"customer"}}"""
    }
}
