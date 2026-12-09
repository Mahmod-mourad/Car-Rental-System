package com.rafqio.carrental.feature.health.usecase

import com.rafqio.carrental.core.common.AppError
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.feature.health.domain.HealthRepository
import com.rafqio.carrental.feature.health.domain.ServerStatus
import javax.inject.Inject

/** Asks the server whether it is up. */
internal class CheckServerUseCase
    @Inject
    constructor(
        private val repository: HealthRepository,
    ) {
        suspend operator fun invoke(): Result<ServerStatus, AppError> = repository.check()
    }
