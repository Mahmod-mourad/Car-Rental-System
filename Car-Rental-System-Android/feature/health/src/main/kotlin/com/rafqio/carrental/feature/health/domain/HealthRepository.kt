package com.rafqio.carrental.feature.health.domain

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result

internal interface HealthRepository {
    suspend fun check(): Result<ServerStatus, AppError>
}
