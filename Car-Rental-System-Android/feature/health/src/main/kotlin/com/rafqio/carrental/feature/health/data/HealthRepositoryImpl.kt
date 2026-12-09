package com.rafqio.carrental.feature.health.data

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.core.common.map
import com.rafqio.carrental.core.network.apiCall
import com.rafqio.carrental.feature.health.domain.HealthRepository
import com.rafqio.carrental.feature.health.domain.ServerStatus
import javax.inject.Inject

internal class HealthRepositoryImpl
    @Inject
    constructor(
        private val api: HealthApi,
    ) : HealthRepository {
        override suspend fun check(): Result<ServerStatus, AppError> =
            apiCall { api.check() }.map { if (it.status == "ok") ServerStatus.Up else ServerStatus.Degraded }
    }
