package com.rafqio.carrental.core.common

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ResultTest {
    @Test
    fun `map transforms a success`() {
        val result: Result<Int, AppError> = Result.Success(2)

        assertEquals(Result.Success("2"), result.map { it.toString() })
    }

    @Test
    fun `map passes a failure through without calling the transform`() {
        val result: Result<Int, AppError> = Result.Failure(AppError.NotFound)

        val mapped = result.map<Int, AppError, String> { error("transform must not run") }

        assertEquals(Result.Failure(AppError.NotFound), mapped)
    }
}
